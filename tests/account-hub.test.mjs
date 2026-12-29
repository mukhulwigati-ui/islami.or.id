import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import { getProfileDisplayConfig, normalizeDisplayName, validProfileRequest, readDisplayName, updateOwnDisplayName, PROFILE_DISPLAY_PATH } from "../lib/profile-display.mjs";
import {classifyRequest} from "../lib/request-policy.ts";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const env={ISLAMI_ACCOUNT_STAGE:"identity-only",NEXT_PUBLIC_SUPABASE_URL:"https://vnneqinjvfxqkukvcyzm.supabase.co",NEXT_PUBLIC_SUPABASE_ANON_KEY:"sb_publishable_fixture"};
const validHeaders={"Origin":"https://www.islami.or.id","Content-Type":"application/json","Sec-Fetch-Site":"same-origin"};
test("display-name permission requires explicit narrow profile stage and exact POST",()=>{
 assert.equal(getProfileDisplayConfig(env),null);
 assert.equal(getProfileDisplayConfig({...env,ISLAMI_PROFILE_DISPLAY_ENABLED:"true",ISLAMI_ACCOUNT_STAGE:""}),null);
 assert.equal(getProfileDisplayConfig({...env,ISLAMI_PROFILE_DISPLAY_ENABLED:"true",NEXT_PUBLIC_SUPABASE_ANON_KEY:"sb_secret_bad"}),null);
 assert.ok(getProfileDisplayConfig({...env,ISLAMI_PROFILE_DISPLAY_ENABLED:"true"}));
 assert.equal(classifyRequest(PROFILE_DISPLAY_PATH,"POST"),"profile-display-update");
 for(const method of ["GET","HEAD","PUT","PATCH","DELETE","OPTIONS"])assert.equal(classifyRequest(PROFILE_DISPLAY_PATH,method),"deny");
 for(const route of ["/api/account/display-name/x","/api/account/phone","/api/account","/akun","/pengaturan","/api/donate"])assert.equal(classifyRequest(route,"POST"),"deny");
 const middleware=read("middleware.ts");assert.match(middleware,/policy === "profile-display-update" && !getProfileDisplayConfig\(\)/);
 const route=read("app/api/account/display-name/route.ts");assert.match(route,/getProfileDisplayConfig\(\)/);assert.match(route,/auth\.getUser\(\)/);assert.match(route,/private, no-store/);assert.doesNotMatch(route,/SERVICE_ROLE|legacy-handler|\.insert\(|\.upsert\(/);
});
test("canonical same-origin JSON body bounded and exact name only",async()=>{
 const h=new Headers(validHeaders);assert.equal(validProfileRequest(h),true);
 for(const changes of [{Origin:"https://islami.or.id"},{Origin:"https://evil.example"},{"Sec-Fetch-Site":"cross-site"},{"Content-Type":"text/plain"},{"Content-Length":"513"}])assert.equal(validProfileRequest(new Headers({...validHeaders,...changes})),false);
 assert.equal(normalizeDisplayName("  Mukhul   Wigati  "),"Mukhul Wigati");
 for(const bad of ["a","a".repeat(81),"a\u0000b","<script>",42,"  "])assert.equal(normalizeDisplayName(bad),null);
 function req(body){return new Request("https://www.islami.or.id"+PROFILE_DISPLAY_PATH,{method:"POST",headers:validHeaders,body});}
 assert.equal(await readDisplayName(req(JSON.stringify({name:"Nama Uji"}))),"Nama Uji");
 for(const body of ["{",JSON.stringify({name:"Nama Uji",phone:"spoof"}),JSON.stringify({name:"Nama Uji",id:"other"}),JSON.stringify({name:"a".repeat(600)}),JSON.stringify(["Nama Uji"])])assert.equal(await readDisplayName(req(body)),null);
});
test("exact own name+timestamp mutation and atomic cooldown, no fake success",async()=>{
 const user={id:"11111111-1111-4111-8111-111111111111",email:"fixture@example.test",email_confirmed_at:"2026-01-01"};
 const calls=[];let result={data:{name:"Nama Uji"},error:null};
 const client={from:(...args)=>{calls.push(["from",...args]);return chain;}};
 const chain={
  update:(...args)=>{calls.push(["update",...args]);return chain;},
  eq:(...args)=>{calls.push(["eq",...args]);return chain;},
  lte:(...args)=>{calls.push(["lte",...args]);return chain;},
  select:(...args)=>{calls.push(["select",...args]);return chain;},
  maybeSingle:async()=>result,
 };
 const now=Date.parse("2026-01-01T00:01:00Z");
 assert.deepEqual(await updateOwnDisplayName(client,user,"Nama Uji",now),{status:200,name:"Nama Uji"});
 assert.deepEqual(calls,[["from","profiles"],["update",{name:"Nama Uji",updated_at:"2026-01-01T00:01:00.000Z"}],["eq","id",user.id],["lte","updated_at","2026-01-01T00:00:30.000Z"],["select","name"]]);
 calls.length=0;assert.deepEqual(await updateOwnDisplayName(client,{...user,email_confirmed_at:null},"Nama Uji",now),{status:401});assert.equal(calls.length,0);
 result={data:null,error:null};assert.deepEqual(await updateOwnDisplayName(client,user,"Nama Uji",now),{status:429});
 result={data:null,error:{message:"fixture"}};assert.deepEqual(await updateOwnDisplayName(client,user,"Nama Uji",now),{status:503});
 result={data:{name:"Other"},error:null};assert.deepEqual(await updateOwnDisplayName(client,user,"Nama Uji",now),{status:429});
});
test("account hub has real safe destinations, explicit unavailable finance and no fake statistics",()=>{
 const hub=read("components/AccountHub.tsx");
 for(const route of ["/program","https://berita.islami.or.id/","/bantuan","/kebijakan-privasi","/kontak"])assert.ok(hub.includes(route));
 for(const route of ["/donasi-saya","/kuitansi","/referral","/pengaturan"])assert.ok(!hub.includes('href:"'+route+'"'));
 assert.match(hub,/Layanan dalam pemeliharaan/);assert.match(hub,/Email terverifikasi/);
 assert.match(read("components/IdentitySignOut.tsx"),/signOut\(\{ scope: "local" \}\)/);
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {safeGoogleAvatar,googleAccountAvatar} from "../lib/account-avatar.mjs";
const url="https://lh3.googleusercontent.com/a/fixture=s96-c";
test("only exact documented Google avatar host/path, no credentials/query/ports",()=>{
 assert.equal(safeGoogleAvatar(url),url);
 for(const bad of [null,"http://lh3.googleusercontent.com/a/fixture","https://lh3.googleusercontent.com.evil.test/a/x","https://lh3.googleusercontent.com:443/a/x","https://u@lh3.googleusercontent.com/a/x","https://lh3.googleusercontent.com/a/x?redirect=x","https://lh3.googleusercontent.com/a/../x","https://lh3.googleusercontent.com/a/%2f","https://evil.test/a/x","javascript:alert(1)"])assert.equal(safeGoogleAvatar(bad),null);
});
test("only verified own Google identity can supply picture",()=>{
 const user={id:"fixture",email_confirmed_at:"2026-01-01",identities:[{provider:"google",user_id:"fixture",identity_data:{picture:url}}]};
 assert.equal(googleAccountAvatar(user),url);
 assert.equal(googleAccountAvatar({...user,email_confirmed_at:null}),null);
 assert.equal(googleAccountAvatar({...user,identities:[{...user.identities[0],user_id:"other"}]}),null);
 assert.equal(googleAccountAvatar({...user,identities:[{...user.identities[0],provider:"email"}]}),null);
 assert.equal(googleAccountAvatar({...user,identities:[],user_metadata:{picture:url}}),null);
 assert.equal(googleAccountAvatar({...user,identities:[{...user.identities[0],identity_data:{avatar_url:url}}]}),url);
});
test("actual account uses own authenticated result, browser-only image and error fallback",()=>{
 const src=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 assert.match(src("app/akun/page.tsx"),/avatarUrl=\{googleAccountAvatar\(user\)\}/);
 const avatar=src("components/AccountAvatar.tsx");
 assert.match(avatar,/referrerPolicy="no-referrer"/);
 assert.match(avatar,/onError=\{\(\)=>setFailed\(safe\)\}/);
 assert.match(avatar,/failed!==safe/);
 assert.match(avatar,/<span>\{initials\}<\/span>/);
 assert.doesNotMatch(avatar,/next\/image|fetch\(/);
});

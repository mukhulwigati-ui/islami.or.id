import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parse, evaluate} from "groq-js";
import * as contract from "../lib/public-donation-summary.mjs";
const read = path => readFileSync(new URL("../"+path,import.meta.url),"utf8");
const baseProgram = {_id:"fixture-program",_type:"program", slug:{current:"fixture-program"}, title:"Fixture", sectionType:"mendesak", active:true, targetAmount:12000,collectedAmount:1000,collectedRaw:1500,donors:[{orderId:"fixture-order"}]};
const transaction = {_id:"fixture-tx",_type:"donationTransaction",status:"success",amount:3000,orderId:"fixture-order",programName:{_ref:"fixture-program"},programId:"fixture-program"};
const summary = {_id:"public-donation-summary-fixture-program",_type:"publicDonationSummary",programSlug:"fixture-program",schemaVersion:1,collectedAmount:3000,donorsCount:1,targetAmount:12000};
const marker = {_id:"public-donation-summary-cutover",_type:"publicDonationSummarySettings",required:true};
const fallback = {collectedAmount:1500,donorsCount:1,targetAmount:12000};
test("strict snapshot validation and required mode never invent aggregates",()=>{
  assert.deepEqual(contract.resolvePublicDonationSummary(summary,"fixture-program",false,fallback),{collectedAmount:3000,donorsCount:1,targetAmount:12000});
  assert.deepEqual(contract.resolvePublicDonationSummary(null,"fixture-program",false,fallback),fallback);
  for (const invalid of [null,{...summary,programSlug:"other"},{...summary,schemaVersion:2},{...summary,collectedAmount:"3000"},{...summary,donorsCount:-1},{...summary,donorsCount:0.1},{...summary,targetAmount:0}]) assert.equal(contract.resolvePublicDonationSummary(invalid,"fixture-program",true,fallback),null);
  assert.deepEqual(contract.validatePublicDonationSummary({...summary,collectedAmount:0,donorsCount:0},"fixture-program"),{collectedAmount:0,donorsCount:0,targetAmount:12000});
});
const queries = [
  ["app/page.tsx", /const HOME_QUERY = `([\s\S]*?)`;/, result=>result.mendesak[0]],
  ["app/api/programs/route.ts", /const query = `([\s\S]*?)`;/, result=>result.programs[0]],
  ["app/program/page.tsx", /serverClient\.fetch\(\s*`([\s\S]*?)`/, result=>result[0]],
  ["app/api/campaign/[slug]/route.ts", /const query = `([\s\S]*?)`;/, result=>result],
];
test("all four real GROQ projections preserve verified snapshots before and after source removal", async()=>{
  for (const [path,pattern,selectProgram] of queries) {
    const source=read(path);
    const query=source.match(pattern)[1].replace(/\$\{([A-Z_]+)\}/g,(_,name)=>contract[name]);
    const tree=parse(query);
    const archived={...transaction,_id:"private.fixture-tx"};
    const wrongSummary={...summary,_id:"another-id",collectedAmount:99999};
    const archivedProgram={...baseProgram,donors:undefined};
    for (const [dataset,required,amount] of [
      [[baseProgram,transaction],false,null],
      [[baseProgram,transaction,wrongSummary,summary],false,3000],
      [[archivedProgram,archived,wrongSummary,summary,marker],true,3000],
      [[archivedProgram,archived,wrongSummary,marker],true,null],
    ]) {
      const result=await (await evaluate(tree,{dataset,params:{slug:"fixture-program"}})).get();
      const program=selectProgram(result);
      assert.equal(program.publicSummaryRequired,required,path);
      assert.equal(program.publicDonationSummary?.collectedAmount??null,amount,path);
      if (required && result.transactions) assert.deepEqual(result.transactions,[],path);
      if (!required && result.transactions) assert.equal(result.transactions.length,1,path);
      if (required && 'donors' in program) assert.deepEqual(program.donors,[],path);
      assert.equal(contract.resolvePublicDonationSummary(program.publicDonationSummary,"fixture-program",required,fallback)?.collectedAmount??null,amount??(required?null:1500),path);
      assert.match(source,/resolvePublicDonationSummary/);
    }
  }
});

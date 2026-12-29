import test from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import * as c from "../lib/payments/donation-checkout-contract.mjs";
import {isServiceAvailable} from "../lib/service-availability.ts";
const user={id:"11111111-1111-4111-8111-111111111111",email_confirmed_at:"2026-01-01"};
const input={programSlug:"fixture-program",amount:1000,idempotencyKey:"22222222-2222-4222-8222-222222222222"};
const program={id:"fixture-program-id",slug:input.programSlug,active:true,collectable:true,published:true,currency:"IDR"};
const request=c.verifyProgram(c.validateCheckoutRequest(input,user),program);
const createdAt="2026-01-01T00:00:00.000Z",expiresAt="2026-01-01T00:15:00.000Z",paidAt="2026-01-01T00:01:00.000Z";
const merchant="0004TEST";
function qr(amount=1001,currency="360",account=merchant,type="12"){
 const tlv=(tag,val)=>tag+String(Buffer.byteLength(val)).padStart(2,"0")+val;
 const s=tlv("00","01")+tlv("01",type)+tlv("26",account)+tlv("53",currency)+tlv("54",String(amount))+tlv("58","ID")+"6304";
 let crc=0xffff;for(const b of Buffer.from(s)){crc^=b<<8;for(let i=0;i<8;i++)crc=((crc&0x8000)?(crc<<1)^0x1021:crc<<1)&0xffff;}
 return s+crc.toString(16).toUpperCase().padStart(4,"0");
}
const pin=c.merchantFingerprint(qr()),order={...request,state:"pending",providerTransactionId:"ISLAMI-fixture",paymentAmount:1001,createdAt,expiresAt};
const payload={transactionId:order.providerTransactionId,amount:1001,status:"paid",packageName:"id.fixture.app",paidAt};
const secret="synthetic_fixture",allowed=["id.fixture.app"];
function signed(x){const raw=Buffer.from(JSON.stringify(x));return [raw,createHmac("sha256",secret).update(raw).digest("hex"),secret,allowed];}
const status={data:{transactionId:order.providerTransactionId,totalAmount:1001,status:"paid",packageName:payload.packageName,paidAt}};
test("contract remains disconnected and flags cannot activate donation or fundraiser",()=>{
 assert.equal(c.DONATION_CHECKOUT_IMPLEMENTED,false);
 for(const service of ["donation","fundraiser"])assert.equal(isServiceAvailable(service,{ISLAMI_DONATION_CHECKOUT_ENABLED:"true"}),false);
});
test("immutable identity, authoritative program, strict amount and idempotency",()=>{
 for(const bad of [{...input,amount:"1000"},{...input,amount:1000.5},{...input,amount:999},{...input,amount:10000001},{...input,programId:"spoof"},{...input,fundraiserPhone:"spoof"}])assert.throws(()=>c.validateCheckoutRequest(bad,user));
 assert.throws(()=>c.validateCheckoutRequest(input,{...user,email_confirmed_at:null}));
 assert.throws(()=>c.verifyProgram(request,{...program,active:false}));
 assert.throws(()=>c.verifyProgram(request,{...program,slug:"wrong"}));
 assert.equal(c.verifySameReservation(request,order),order);
 assert.throws(()=>c.verifySameReservation({...request,amount:2000},order));
 assert.throws(()=>c.verifySameReservation({...request,ownerId:"wrong"},order));
});
test("QR validates merchant, exact amount, IDR currency, dynamic type, CRC, expiry",()=>{
 c.verifyDynamicQris(qr(),1001,pin);
 for(const bad of [qr(1002),qr(1001,"840"),qr(1001,"360","0005OTHER"),qr(1001,"360",merchant,"11"),qr().slice(0,-1)+(qr().endsWith("0")?"1":"0")])assert.throws(()=>c.verifyDynamicQris(bad,1001,pin));
 const gen={data:{transactionId:order.providerTransactionId,totalAmount:1001,qr_string:qr(),expiredAt:expiresAt,status:"pending"}};
 assert.equal(c.verifyGeneratedQris(gen,order,pin,Date.parse(createdAt)).paymentAmount,1001);
 for(const fields of [{totalAmount:undefined},{totalAmount:1000},{totalAmount:2000},{expiredAt:"2027-01-01"},{status:"paid"}])assert.throws(()=>c.verifyGeneratedQris({data:{...gen.data,...fields}},order,pin,Date.parse(createdAt)));
});
test("raw signed paid webhook and independent exact provider status; no manual approval or duplicate credit",()=>{
 const hook=c.verifyPaidWebhook(...signed(payload)),[raw,sig]=signed(payload);
 assert.throws(()=>c.verifyPaidWebhook(raw,"00".repeat(32),secret,allowed));
 assert.throws(()=>c.verifyPaidWebhook(Buffer.concat([raw,Buffer.from(" ")]),sig,secret,allowed));
 for(const fields of [{packageName:"manual.approval"},{packageName:"unknown.app"},{amount:"1001"},{status:"pending"}])assert.throws(()=>c.verifyPaidWebhook(...signed({...payload,...fields})));
 const evidence=c.verifyPaidStatus(status,order,hook,allowed);
 for(const fields of [{transactionId:undefined},{totalAmount:1000},{packageName:"manual.approval"},{paidAt:undefined},{currency:"USD"}])assert.throws(()=>c.verifyPaidStatus({data:{...status.data,...fields}},order,hook,allowed));
 assert.deepEqual(c.settlementDecision(order,evidence),{action:"settle",creditAmount:1000,donationRecords:1,programId:order.programId});
 assert.deepEqual(c.settlementDecision({...order,state:"paid",paidAt},evidence),{action:"noop"});
 assert.throws(()=>c.settlementDecision({...order,state:"expired"},evidence));
 assert.throws(()=>c.settlementDecision({...order,state:"paid",paidAt:expiresAt},evidence));
});
test("private new-ledger projection preserves historical baseline and refuses duplicate/legacy credits",()=>{
 const baseline={programId:program.id,collectedAmount:1500,donorsCount:2,targetAmount:20000};
 const credit={programId:program.id,generation:"new-checkout",orderId:"33333333-3333-4333-8333-333333333333",providerTransactionId:"ISLAMI-fixture",creditAmount:1000,donationRecords:1};
 assert.deepEqual(c.projectPublicSummary(baseline,[]),{collectedAmount:1500,donorsCount:2,targetAmount:20000});
 const expected={collectedAmount:2500,donorsCount:3,targetAmount:20000};
 assert.deepEqual(c.projectPublicSummary(baseline,[credit]),expected);
 assert.deepEqual(c.projectPublicSummary(baseline,[credit]),expected);
 for(const bad of [[credit,credit],[credit,{...credit,orderId:"44444444-4444-4444-8444-444444444444"}],[{...credit,generation:"old-archive"}],[{...credit,programId:"wrong"}]]) assert.throws(()=>c.projectPublicSummary(baseline,bad));
});

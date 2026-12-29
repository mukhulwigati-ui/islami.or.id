import test from "node:test";
import assert from "node:assert/strict";
import {createCheckoutAdapter} from "../lib/payments/donation-checkout-adapter.mjs";
const owner={id:"11111111-1111-4111-8111-111111111111",email_confirmed_at:"2026-01-01"};
const request={programSlug:"fixture-program",amount:1000,idempotencyKey:"22222222-2222-4222-8222-222222222222"};
const program={id:"fixture-program-id",slug:request.programSlug,active:true,collectable:true,published:true,currency:"IDR"};
test("ambiguous provider generation does not create a second QR for same reserved order",async()=>{
 let order=null,calls=0,attaches=0;
 const auth={getVerifiedUser:async()=>owner};
 const ledger={
  reserve:async(req)=>order??(order={...req,id:"fixture-order",state:"reserved"}),
  claim:async()=>{if(order.state!=="reserved")return false;order.state="generating";return true;},
  attach:async()=>{attaches++;},
  ownerStatus:async(id,user)=>{assert.equal(user.id,owner.id);assert.equal(id,order.id);return {orderId:id,state:order.state};},
 };
 const adapter=createCheckoutAdapter({auth,programs:{getApprovedPublishedProgram:async()=>program},ledger,provider:{generate:async()=>{calls++;throw new Error("synthetic timeout");}},clock:()=>Date.parse("2026-01-01")});
 assert.equal((await adapter.checkout(request)).state,"review");
 assert.equal((await adapter.checkout(request)).state,"generating");
 assert.equal(calls,1);assert.equal(attaches,0);
 await assert.rejects(()=>adapter.checkout({...request,amount:2000}),/idempotency_conflict/);
});
test("webhook acknowledgement follows durable evidence; unverified webhook causes no write",async()=>{
 const {createHmac}=await import("node:crypto");
 let writes=0,settlements=0;
 const raw=Buffer.from(JSON.stringify({transactionId:"fixture-provider",amount:1001,packageName:"id.fixture.app",status:"paid",paidAt:"2026-01-01T00:00:00Z"}));
 const secret="fixture-secret",signature=createHmac("sha256",secret).update(raw).digest("hex");
 const adapter=createCheckoutAdapter({ledger:{recordEvidence:async()=>{writes++;},getOrderAndEvidence:async()=>null,settle:async()=>{settlements++;}},provider:{},merchantPin:"",allowedPackages:["id.fixture.app"],webhookSecret:secret});
 await assert.rejects(()=>adapter.receivePaidWebhook(raw,"0".repeat(64)),/invalid_signature/);assert.equal(writes,0);
 assert.deepEqual(await adapter.receivePaidWebhook(raw,signature),{accepted:true});assert.equal(writes,1);
 await assert.rejects(()=>adapter.reconcile("fixture-provider"),/unmatched_evidence/);assert.equal(settlements,0);
 const unavailable=createCheckoutAdapter({ledger:{recordEvidence:async()=>{throw new Error("fixture DB unavailable");}},allowedPackages:["id.fixture.app"],webhookSecret:secret});
 await assert.rejects(()=>unavailable.receivePaidWebhook(raw,signature),/fixture DB unavailable/);
});

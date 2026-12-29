// Executable dependency-injected review fixture; no fetch, secret reads, or DB
// client instantiated. Live routes MUST NOT import this adapter until reviewed
// concrete implementations (provider, Supabase, ACL, CSRF and rate limits).
import {createHash} from "node:crypto";
import {validateCheckoutRequest,verifyProgram,verifySameReservation,verifyGeneratedQris,verifyPaidWebhook,verifyPaidStatus} from "./donation-checkout-contract.mjs";

export function createCheckoutAdapter({auth,programs,ledger,provider,merchantPin,allowedPackages,webhookSecret,clock=Date.now}){
  async function checkout(input){
    const user=await auth.getVerifiedUser();
    const request=verifyProgram(validateCheckoutRequest(input,user),await programs.getApprovedPublishedProgram(input.programSlug));
    // Authenticated RPC uses auth.uid, not passed owner identity. The returned
    // reservation metadata below stays private to this server adapter.
    const order=verifySameReservation(request,await ledger.reserve(request,user));
    // A previous ambiguous generate must never issue a second QR.
    if(order.state!=="reserved")return ledger.ownerStatus(order.id,user);
    const claim=await ledger.claim(order.id,user.id);
    if(!claim)return ledger.ownerStatus(order.id,user);
    try{
      const generated=verifyGeneratedQris(await provider.generate({amount:request.amount,currency:"IDR"}),request,merchantPin,clock());
      await ledger.attach(order.id,generated);
    }catch{
      // No retry, no refund/cancel and no fake success. Private ledger retains
      // the generating order for explicit manual provider reconciliation.
      return {orderId:order.id,state:"review",message:"Pembuatan QRIS belum dapat dipastikan. Jangan membuat pembayaran baru untuk pesanan ini."};
    }
    return ledger.ownerStatus(order.id,user);
  }
  async function ownerStatus(orderId){
    const user=await auth.getVerifiedUser();
    if(!user?.id||!user.email_confirmed_at)throw new Error("verified_identity_required");
    return ledger.ownerStatus(orderId,user);
  }
  async function receivePaidWebhook(rawBody,signature){
    const evidence=verifyPaidWebhook(rawBody,signature,webhookSecret,allowedPackages);
    const digest=createHash("sha256").update(rawBody).digest("hex");
    // Store durable verified evidence before acknowledging; unmatched events
    // are kept private and never settle until the exact order exists.
    await ledger.recordEvidence(evidence,digest);
    return {accepted:true};
  }
  async function reconcile(providerTransactionId){
    const found=await ledger.getOrderAndEvidence(providerTransactionId);
    if(!found?.order||!found.evidence)throw new Error("unmatched_evidence");
    const {order,evidence}=found;
    const status=verifyPaidStatus(await provider.checkStatus(providerTransactionId),order,evidence,allowedPackages);
    // Service-only atomic RPC owns unique credit and outbox updates.
    return ledger.settle(status);
  }
  return {checkout,ownerStatus,receivePaidWebhook,reconcile};
}

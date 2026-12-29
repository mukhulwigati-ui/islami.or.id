// Review-only: no network or DB I/O; no public route imports this module.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
export const DONATION_CHECKOUT_IMPLEMENTED = false;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG=/^[a-z0-9][a-z0-9-]{0,150}$/;
const PROVIDER_ID=/^[A-Za-z0-9_-]{1,200}$/;
const int=(v,min,max)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=min&&v<=max;
const obj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
function requireThat(condition,code){if(!condition)throw new Error(code);}
export function validateCheckoutRequest(input,user){
 // Must obtain user via server auth.getUser, not browser input or profile metadata.
 requireThat(obj(user)&&UUID.test(user.id??"")&&user.email_confirmed_at,"verified_identity_required");
 requireThat(obj(input)&&Object.keys(input).sort().join(",")==="amount,idempotencyKey,programSlug","unexpected_fields");
 requireThat(typeof input.programSlug==="string"&&SLUG.test(input.programSlug)&&int(input.amount,1000,10000000)&&typeof input.idempotencyKey==="string"&&UUID.test(input.idempotencyKey),"invalid_checkout");
 return {ownerId:user.id.toLowerCase(),programSlug:input.programSlug,amount:input.amount,currency:"IDR",idempotencyKey:input.idempotencyKey.toLowerCase()};
}
// Program object must originate in audited private baseline + published CMS lookup.
export function verifyProgram(request,program){
 requireThat(obj(program)&&program.slug===request.programSlug&&program.active===true&&program.collectable===true&&program.published===true&&program.currency==="IDR"&&typeof program.id==="string"&&PROVIDER_ID.test(program.id),"unverified_program");
 return {...request,programId:program.id};
}
export function verifySameReservation(request,order){
 requireThat(obj(order)&&["ownerId","idempotencyKey","programId","programSlug","amount","currency"].every(k=>order[k]===request[k]),"idempotency_conflict");
 return order;
}
// Parse EMV length fields in bytes; no duplicate tags or truncated values.
function tlv(qr){
 requireThat(typeof qr==="string"&&qr.length>=16&&qr.length<=10000,"invalid_qris");
 const bytes=Buffer.from(qr,"utf8"),entries=new Map();
 for(let i=0;i<bytes.length;){
  const head=bytes.subarray(i,i+4).toString("ascii");
  requireThat(/^\d{4}$/.test(head),"invalid_qris_tlv");
  const tag=head.slice(0,2),n=Number(head.slice(2));
  requireThat(n>0&&i+4+n<=bytes.length&&!entries.has(tag),"invalid_qris_tlv");
  const raw=bytes.subarray(i+4,i+4+n),value=raw.toString("utf8");
  requireThat(Buffer.from(value,"utf8").equals(raw),"invalid_qris_encoding");
  entries.set(tag,{raw,value,start:i});i+=4+n;
 }
 return {bytes,entries};
}
function crc16(bytes){
 let crc=0xffff;
 for(const byte of bytes){crc^=byte<<8;for(let i=0;i<8;i++)crc=((crc&0x8000)?(crc<<1)^0x1021:crc<<1)&0xffff;}
 return crc.toString(16).toUpperCase().padStart(4,"0");
}
// Pin manually verified merchant account template bytes; do not derive pin from provider response.
export function merchantFingerprint(qr){
 const {entries}=tlv(qr);const accounts=[...entries].filter(([tag])=>Number(tag)>=26&&Number(tag)<=51).sort(([a],[b])=>a.localeCompare(b));
 requireThat(accounts.length>0,"merchant_missing");
 const hash=createHash("sha256");for(const [tag,{raw}] of accounts)hash.update(tag+String(raw.length).padStart(2,"0")).update(raw);
 return hash.digest("hex");
}
export function verifyDynamicQris(qr,total,pin){
 const {bytes,entries}=tlv(qr);const crc=entries.get("63"),amount=entries.get("54")?.value;
 requireThat(crc&&crc.start+8===bytes.length&&/^[A-F0-9]{4}$/.test(crc.value)&&crc16(bytes.subarray(0,crc.start+4))===crc.value,"invalid_crc");
 requireThat(entries.get("00")?.value==="01"&&entries.get("01")?.value==="12"&&entries.get("53")?.value==="360"&&entries.get("58")?.value==="ID"&&/^(?:0|[1-9]\d*)(?:\.00)?$/.test(amount??"")&&Number(amount)===total,"qr_amount_currency_type_mismatch");
 requireThat(typeof pin==="string"&&/^[a-f0-9]{64}$/.test(pin)&&merchantFingerprint(qr)===pin,"merchant_mismatch");
}
export function verifyGeneratedQris(response,order,pin,nowMs){
 const d=response?.data;
 requireThat(obj(d)&&int(order.amount,1000,10000000)&&order.currency==="IDR"&&d.status==="pending"&&typeof d.transactionId==="string"&&PROVIDER_ID.test(d.transactionId)&&int(d.totalAmount,order.amount+1,order.amount+999)&&Number.isFinite(nowMs),"unverified_generate");
 const expires=typeof d.expiredAt==="string"?Date.parse(d.expiredAt):NaN;
 requireThat(Number.isFinite(expires)&&expires>nowMs&&expires<=nowMs+16*60000,"invalid_expiry");
 verifyDynamicQris(d.qr_string,d.totalAmount,pin);
 return {providerTransactionId:d.transactionId,paymentAmount:d.totalAmount,qrString:d.qr_string,expiresAt:new Date(expires).toISOString()};
}
const approved=(name,allowed)=>typeof name==="string"&&/^[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)+$/.test(name)&&name!=="manual.approval"&&Array.isArray(allowed)&&allowed.includes(name);
// Validate exact raw bytes; never log body, signature or secret.
export function verifyPaidWebhook(raw,signature,secret,allowed){
 requireThat(Buffer.isBuffer(raw)&&raw.length>0&&raw.length<=16384&&typeof signature==="string"&&/^[a-fA-F0-9]{64}$/.test(signature)&&typeof secret==="string"&&secret.length>0,"invalid_webhook");
 requireThat(timingSafeEqual(createHmac("sha256",secret).update(raw).digest(),Buffer.from(signature,"hex")),"invalid_signature");
 const d=JSON.parse(raw.toString("utf8"));
 requireThat(obj(d)&&d.status==="paid"&&typeof d.transactionId==="string"&&PROVIDER_ID.test(d.transactionId)&&int(d.amount,1000,10000999)&&approved(d.packageName,allowed)&&typeof d.paidAt==="string"&&Number.isFinite(Date.parse(d.paidAt)),"unverified_webhook");
 return {providerTransactionId:d.transactionId,paymentAmount:d.amount,packageName:d.packageName,paidAt:new Date(d.paidAt).toISOString()};
}
// Caller must independently retrieve status from authenticated fixed Casaku host.
export function verifyPaidStatus(response,order,webhook,allowed){
 const d=response?.data;
 requireThat(obj(d)&&d.status==="paid"&&d.transactionId===order.providerTransactionId&&d.transactionId===webhook.providerTransactionId&&d.totalAmount===order.paymentAmount&&d.totalAmount===webhook.paymentAmount&&approved(d.packageName,allowed)&&d.packageName===webhook.packageName&&typeof d.paidAt==="string"&&Number.isFinite(Date.parse(d.paidAt))&&new Date(d.paidAt).toISOString()===webhook.paidAt&&(d.currency===undefined||d.currency==="IDR"),"unverified_status");
 const created=Date.parse(order.createdAt),expires=Date.parse(order.expiresAt),paid=Date.parse(webhook.paidAt);
 requireThat([created,expires,paid].every(Number.isFinite)&&paid>=created&&paid<=expires,"payment_outside_window");
 return {providerTransactionId:d.transactionId,paymentAmount:d.totalAmount,paidAt:webhook.paidAt,packageName:d.packageName,currency:"IDR"};
}
// Pure settlement decision; future DB must enforce atomically with locked rows.
export function settlementDecision(order,evidence){
 requireThat(obj(evidence)&&order.currency==="IDR"&&evidence.currency==="IDR"&&order.providerTransactionId===evidence.providerTransactionId&&order.paymentAmount===evidence.paymentAmount&&int(order.amount,1000,10000000),"settlement_mismatch");
 if(order.state==="paid"){requireThat(order.paidAt===evidence.paidAt,"settlement_conflict");return {action:"noop"};}
 requireThat(order.state==="pending","manual_reconciliation_required");
 return {action:"settle",creditAmount:order.amount,donationRecords:1,programId:order.programId};
}
// Read-only projection of the immutable historical baseline plus NEW settled
// credit rows from a future private ledger. Unique constraints must also exist
// in the actual database; duplicate rows are an audit failure, not silently
// discarded. No order/provider identifiers are returned by this projection.
export function projectPublicSummary(baseline,credits){
 requireThat(obj(baseline)&&typeof baseline.programId==="string"&&int(baseline.collectedAmount,0,Number.MAX_SAFE_INTEGER)&&int(baseline.donorsCount,0,Number.MAX_SAFE_INTEGER)&&int(baseline.targetAmount,1,Number.MAX_SAFE_INTEGER)&&Array.isArray(credits),"invalid_baseline");
 const orders=new Set(),transactions=new Set();
 let collectedAmount=baseline.collectedAmount,donorsCount=baseline.donorsCount;
 for(const row of credits){
  requireThat(obj(row)&&row.programId===baseline.programId&&row.generation==="new-checkout"&&typeof row.orderId==="string"&&UUID.test(row.orderId)&&typeof row.providerTransactionId==="string"&&PROVIDER_ID.test(row.providerTransactionId)&&int(row.creditAmount,1000,10000000)&&row.donationRecords===1&&!orders.has(row.orderId)&&!transactions.has(row.providerTransactionId),"invalid_or_duplicate_credit");
  orders.add(row.orderId);transactions.add(row.providerTransactionId);
  collectedAmount+=row.creditAmount;donorsCount++;
  requireThat(Number.isSafeInteger(collectedAmount)&&Number.isSafeInteger(donorsCount),"aggregate_overflow");
 }
 return {collectedAmount,donorsCount,targetAmount:baseline.targetAmount};
}

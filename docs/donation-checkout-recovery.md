# ISLAMI donation checkout: independently reviewed contract, not activation

## Status and approval boundary

The identity-only stage is separate. Existing donation, provider status,
webhook, reconciliation, fundraiser, withdrawal, account-history and receipt
routes remain fail-closed. This PR does not implement a live network client,
authorize a live payment, execute a database migration, change any merchant
settings, inspect historical records, change archival data or activate
a checkout. Its disconnected pure validators and synthetic tests define
the minimum evidence even a later implementation must require.
The constant DONATION_CHECKOUT_IMPLEMENTED remains false and existing
service-availability and request-policy gates remain unchanged.
A future code review and exact runtime configuration are necessary.

## Provider contract verified from the official Casaku documentation

https://casaku.id/docs and https://casaku.id/ (reviewed 29 December 2026):
Casaku observes merchant Android notifications rather than moving funds.
Generate dynamic QRIS using POST /api/generate/v2/qris at the fixed HTTPS
api.casaku.id host with x-license-key, QRIS merchant qr_id, integer base amount,
useUniqueCode, packageIds, expiry, dynamic QRIS and fixed prefix. Status is
POST /api/generate/check-status with exact provider transactionId. A paid
webhook signs the original bytes with HMAC-SHA256 in X-Casaku-Signature
and includes transactionId, total amount, packageName, status and paidAt.
The docs also allow manual dashboard approval; provider status alone is
therefore not independent proof that buyer funds reached the merchant account.

The existing integration hard-codes id.dana, 15 minutes and prefix ISLAMI.
Do not assume merchant app/credentials, license ownership, QR destination,
notification listener, webhook setup, IDR amount or provider response shape.
Inspect only merchant/config/health metadata with owner authorization; no
historical transaction list. The owner must verify the receiving merchant,
the registered QRIS belongs to the authorized organization, the settlement
account, IDR, active Android listener package and the exact webhook callback.
Validate response fields in a documented sandbox or owner-authorized controlled
test before enabling. No payment made by the assistant; only owner can perform
a real scan/payment at agreed amount if sandbox unavailable.

Future configuration names (never disclose values):
- CASAKU_LICENSE_KEY, CASAKU_QRIS_ID, CASAKU_WEBHOOK_SECRET
- CASAKU_PACKAGE_IDS (explicit approved merchant listener package allowlist)
- CASAKU_MERCHANT_ACCOUNT_PIN (fingerprint of verified QRIS merchant account
  template fields; actual static/dynamic format must be checked)
- NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY for verified identity;
  SUPABASE_SERVICE_ROLE_KEY server-only for narrowly reviewed backend RPCs
  (prefer a dedicated restricted backend principal where available)
- SANITY_API_TOKEN server-only for the public summary projection, ideally
  restricted to deterministic summary docs; if token cannot be constrained,
  isolate in a server-only sync worker, not browser/checkout path.
- CRON_SECRET (or separate authenticated worker-to-worker binding) for
  reconciliation, never an unauthenticated public task.
- Runtime stage flag may later be ISLAMI_DONATION_CHECKOUT_ENABLED, but current
  service-availability returns false even if it is set. Do not add it yet.

Strict provider evidence: require exact transaction ID, authenticated merchant
transport, original base amount between 1000 and 10,000,000, expected total
from generate with approved unique code, dynamic QRIS merchant fingerprint,
IDR, amount and CRC, expiry, signed webhook and independent check-status agree
on exact total, paid time and approved package. No default/missing fields,
manual.approval, foreign currency, wrong merchant, expired/late payment,
or mismatched provider response may credit. If the real status payload omits
any required field, stop and obtain provider documentation/approved alternative
merchant evidence; do not loosen validation to manufacture a successful status.
No raw response, QR, user contact, secret or payment ID should be logged.

## New private ledger (manual-review SQL, not deployed)

The candidate migration is docs/manual-migrations/2026-12-29-donation-checkout-private-ledger.sql, not an automated migration. It defaults disabled, requires a separately verified allowed-listener package configuration and seeds no historical rows. It was executed only in isolated in-memory PGlite 0.6.4 with synthetic Supabase roles and auth users. Tests cover grants/RLS, auth.uid, idempotency, duplicate provider ID, atomic settlement/replay, two successful credits, failed outbox constraint rollback and stale revision CAS. PGlite uses one connection; true multi-session race testing against ordinary isolated PostgreSQL and production metadata/owner review remain mandatory. Reproduce by installing pinned official @electric-sql/pglite@0.6.4 with --ignore-scripts in a disposable directory, copying tests/isolated/private-checkout-ledger.mjs there, and invoking node with the absolute manual SQL path.

Use an isolated Supabase schema islami_checkout_private, not exposed in
PostgREST; deny schema usage/table privileges to public/anon/authenticated,
enable and force RLS on every table. No direct browser writes, including
existing public.donations. Keep existing hardened profiles/donations policies.
Server-only RPCs in public if PostgREST required: SECURITY DEFINER with
search_path='', fully qualified names, explicit EXECUTE revoke from public,
anon, authenticated and grants only to the identified backend principal;
no generic SQL or dynamic table names. Review actual DB grants/default
privileges and test PostgreSQL transactions with synthetic fixture DB before
any production application.

Proposed tables:
- program_baselines: immutable unique public program ID and slug, published
  approved active/collectable state, currency constrained to IDR, historical
  collected amount and donation record count (nonnegative BIGINT), verified
  target, baseline cutoff reference; seed exactly eight verified current
  summaries, never import archived transaction records into the new ledger.
- checkout_orders: UUID internal PK generated on server; immutable verified
  Supabase owner auth.uid, program ID FK, immutable integer base amount,
  currency IDR, client idempotency UUID unique per owner, provider transaction
  ID unique once assigned, exact expected total, expiry, state with transitions
  reserved/generating/pending/paid/expired/cancelled/review, paid time,
  server timestamps. Keep no donor name/email/phone for first stage. Provider
  QR payload private and short-lived, no raw historical record copied.
- provider_evidence: unique provider ID/order plus signed event digest and
  exact verified paid total/time/package; no full provider body. Store before
  2xx webhook receipt. Pending unmatched signed events stay private/quarantined.
- settlement_credit: immutable order PK and unique provider ID, FK to program
  baseline, credit base amount (not unique-code surcharge), donation count 1.
  One row per settled NEW order. Never credit legacy archived records.
- public_summary_outbox: program ID PK or unique (program ID, revision),
  absolute aggregate values and expected public revision, retry metadata.
  No user/order/provider IDs in projected public summary documents.

Atomic RPC workflows to implement:
1. Reserve before any outbound generate call (unique owner/key, exact
   idempotency terms). Lock row; one worker transitions reserved to generating.
   Since docs do not describe provider idempotency key, cannot blindly retry
   after timeout or process crash during creation. Leave ambiguous request in
   review, do not issue a second payable QR; reconcile against provider
   evidence or manual authorized owner review. Return QR only after strict
   validation and durable atomic attach; unique provider IDs enforced.
2. Caller may poll only own order via server getUser and immutable owner filter;
   response redacts PII and provider credentials, no raw order lookup from guest.
   GET/HEAD public allowlist stays closed; future exact POST only checkout/status,
   enforce canonical origin/CSRF for browser actions, JSON body size cap,
   authenticated email-confirmed user and enforced per-user/IP rate quota.
   Guest donations deferred; future capability must be random, scoped, hashed,
   short-lived, not URL/log/referrer. No fundraiser referral field accepted.
3. Signed webhook: constant time raw-body HMAC, body size cap, signed evidence
   durably stored and deduped before 2xx; verify independently using status
   endpoint with no caller-controlled provider URL. Retry authentic transient
   failure without duplicate credits; acknowledge duplicates after durable
   receipt. Quarantine unmatched/mismatched/late/manual events. No 2xx before
   durable evidence. Use private job for settlement; authenticated owner poll
   may return pending only and never credit based on user-supplied status.
4. Settlement DB transaction locks order and relevant program aggregate row.
   Enforce immutable order, exact provider ID, expected total, currency IDR,
   verified paid time/package. Confirm durable signed + independently verified
   evidence. If identical paid order already exists, no-op; if mismatch, stop.
   Insert unique settlement_credit, mark order paid, update outbox absolute
   baseline-plus-sum of credits, commit atomically. Concurrency/duplicate
   signed events/out-of-order expiration never double count or downgrade paid.
   No negative adjustments/refunds until separately audited and authorized.
5. Sync worker obtains authorized private outbox rows. Read current exact
   deterministic public snapshot revision and verify historical baseline +
   settled credits absolute totals. CAS patch snapshot with ifRevisionId,
   retry only after re-read; serialize per program so stale workers cannot
   overwrite newer totals; monotonic revision recorded privately. Outbox
   completion only after verifying expected public snapshot. On failure,
   leave prior correct snapshot and retry; never set collected/records zero,
   never recreate donors arrays, never publish transaction IDs, never remove
   public cutover marker. If legacy data reappears, keep it out of new ledger.
   No external sync can be atomically committed with Supabase, so use durable
   outbox/absolute snapshot and reconcile discrepancies rather than double increment.

Required verification before implementing/activating: immutable identity real
owner login; merchant ownership/QR and account type/permissions, listener health,
signed callback and exact documented real response shape, package allowlist,
private ledger migrations/RPCs validated in isolated PostgreSQL (including
anonymous and unrelated user access, concurrency, failed writes), mocked
provider timeouts and replay/out-of-order, snapshot exact no double count,
orphan QR handling, owner-authorized sandbox/real payment reconciliation,
rollback and dashboard monitoring. Fundraiser, commission, withdrawal, and
old account-history remain separately closed and require separate design.

The disconnected dependency-injected adapter in lib/payments/donation-checkout-adapter.mjs has executable mock tests: send no second generate on ambiguous result, store evidence before webhook acknowledgement, and do not settle unmatched events. The future real Supabase wrapper must map the reservation result only after successful authenticated RPC comparison, using the server-verified request terms and returned order ID/state; never synthesize a successful reservation if RPC fails.

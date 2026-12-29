-- REVIEW ONLY. Do not execute in production without separate review/approval.
-- New isolated schema, no changes to existing profile/donation/history rows.
-- Default gate OFF. No production baseline seeded here.
begin;
create schema islami_checkout_private;
revoke all on schema islami_checkout_private from public, anon, authenticated, service_role;
create table islami_checkout_private.control (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default false,
  approved_packages text[] not null default array[]::text[],
  check(not ('manual.approval'=any(approved_packages))),
  check(not enabled or cardinality(approved_packages)>0)
);
insert into islami_checkout_private.control(singleton,enabled) values(true,false);
create table islami_checkout_private.program_baselines (
  program_id text primary key check(program_id ~ '^[A-Za-z0-9_-]{1,200}$'),
  slug text not null unique check(slug ~ '^[a-z0-9][a-z0-9-]{0,150}$'),
  collectable boolean not null default false,
  currency text not null default 'IDR' check(currency='IDR'),
  historical_collected bigint not null check(historical_collected between 0 and 9007199254740991),
  historical_records bigint not null check(historical_records between 0 and 9007199254740991),
  target_amount bigint not null check(target_amount between 1 and 9007199254740991),
  baseline_verified_at timestamptz not null
);
create table islami_checkout_private.orders (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  owner_id uuid not null,
  idempotency_key uuid not null,
  program_id text not null references islami_checkout_private.program_baselines(program_id),
  amount bigint not null check(amount between 1000 and 10000000),
  currency text not null default 'IDR' check(currency='IDR'),
  state text not null default 'reserved' check(state in ('reserved','generating','pending','paid','review')),
  created_at timestamptz not null default pg_catalog.clock_timestamp(),
  provider_transaction_id text unique check(provider_transaction_id ~ '^[A-Za-z0-9_-]{1,200}$'),
  payment_amount bigint check(payment_amount between amount+1 and amount+999),
  expires_at timestamptz,
  qr_string text check(pg_catalog.octet_length(qr_string) between 16 and 10000),
  paid_at timestamptz,
  unique(owner_id,idempotency_key),
  check((state not in ('pending','paid')) or (provider_transaction_id is not null and payment_amount is not null and expires_at is not null)),
  check(state <> 'paid' or paid_at is not null)
);
create index checkout_owner_recent on islami_checkout_private.orders(owner_id,created_at);
create table islami_checkout_private.provider_evidence (
  provider_transaction_id text primary key check(provider_transaction_id ~ '^[A-Za-z0-9_-]{1,200}$'),
  event_sha256 text not null unique check(event_sha256 ~ '^[a-f0-9]{64}$'),
  payment_amount bigint not null check(payment_amount between 1001 and 10000999),
  paid_at timestamptz not null,
  package_name text not null check(package_name ~ '^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)+$' and package_name <> 'manual.approval'),
  received_at timestamptz not null default pg_catalog.clock_timestamp()
);
create table islami_checkout_private.settlement_credit (
  order_id uuid primary key references islami_checkout_private.orders(id),
  provider_transaction_id text unique not null references islami_checkout_private.provider_evidence(provider_transaction_id),
  program_id text not null references islami_checkout_private.program_baselines(program_id),
  credit_amount bigint not null check(credit_amount between 1000 and 10000000),
  donation_records bigint not null default 1 check(donation_records=1),
  settled_at timestamptz not null default pg_catalog.clock_timestamp()
);
create index checkout_credit_program on islami_checkout_private.settlement_credit(program_id);
create table islami_checkout_private.summary_outbox (
  program_id text primary key references islami_checkout_private.program_baselines(program_id),
  revision bigint not null default 1 check(revision>0),
  collected_amount bigint not null check(collected_amount between 0 and 9007199254740991),
  donors_count bigint not null check(donors_count between 0 and 9007199254740991),
  target_amount bigint not null check(target_amount between 1 and 9007199254740991),
  published_revision bigint not null default 0 check(published_revision between 0 and revision),
  updated_at timestamptz not null default pg_catalog.clock_timestamp()
);
-- No RLS policies: direct table access intentionally denied. Backend definer RPCs
-- are the only intended access path, owned by the migration's trusted DB owner.
alter table islami_checkout_private.control enable row level security;
alter table islami_checkout_private.control force row level security;
alter table islami_checkout_private.program_baselines enable row level security;
alter table islami_checkout_private.program_baselines force row level security;
alter table islami_checkout_private.orders enable row level security;
alter table islami_checkout_private.orders force row level security;
alter table islami_checkout_private.provider_evidence enable row level security;
alter table islami_checkout_private.provider_evidence force row level security;
alter table islami_checkout_private.settlement_credit enable row level security;
alter table islami_checkout_private.settlement_credit force row level security;
alter table islami_checkout_private.summary_outbox enable row level security;
alter table islami_checkout_private.summary_outbox force row level security;
revoke all on all tables in schema islami_checkout_private from public, anon, authenticated, service_role;

-- Read-only verified identity helper; not exposed through PostgREST.
create function islami_checkout_private.verified_uid() returns uuid
language plpgsql stable security definer set search_path='' as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not exists (
    select 1 from auth.users u where u.id=uid and u.email_confirmed_at is not null
  ) then raise exception 'verified_identity_required' using errcode='42501'; end if;
  return uid;
end $$;
revoke all on function islami_checkout_private.verified_uid() from public, anon, authenticated, service_role;

-- Narrow authenticated RPC (can be called directly; DB quota + stage guard apply).
-- No provider access and no ability to attach, settle, or alter anyone else's order.
create function public.islami_checkout_reserve(p_slug text,p_amount bigint,p_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid := islami_checkout_private.verified_uid();
  b islami_checkout_private.program_baselines%rowtype;
  o islami_checkout_private.orders%rowtype;
begin
  if not exists(select 1 from islami_checkout_private.control where enabled) then raise exception 'checkout_disabled'; end if;
  if p_key is null or p_amount is null or p_amount not between 1000 and 10000000 then raise exception 'invalid_checkout'; end if;
  select * into b from islami_checkout_private.program_baselines where slug=p_slug and collectable;
  if not found then raise exception 'unverified_program'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text,0));
  select * into o from islami_checkout_private.orders where owner_id=uid and idempotency_key=p_key;
  if found then
    if o.program_id<>b.program_id or o.amount<>p_amount then raise exception 'idempotency_conflict'; end if;
  else
    if (select count(*) from islami_checkout_private.orders where owner_id=uid and created_at>=pg_catalog.clock_timestamp()-interval '24 hours')>=10 then raise exception 'checkout_daily_limit'; end if;
    if (select count(*) from islami_checkout_private.orders where owner_id=uid and state in ('reserved','generating','review','pending') and coalesce(expires_at,created_at+interval '20 minutes')>pg_catalog.clock_timestamp())>=3 then raise exception 'checkout_active_limit'; end if;
    insert into islami_checkout_private.orders(owner_id,idempotency_key,program_id,amount)
    values(uid,p_key,b.program_id,p_amount) returning * into o;
  end if;
  return pg_catalog.jsonb_build_object('orderId',o.id,'state',o.state,'amount',o.amount,'currency',o.currency);
end $$;

create function public.islami_checkout_owner_status(p_order uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid := islami_checkout_private.verified_uid();
  o islami_checkout_private.orders%rowtype;
begin
  select * into o from islami_checkout_private.orders where id=p_order and owner_id=uid;
  if not found then raise exception 'order_not_found' using errcode='42501'; end if;
  return pg_catalog.jsonb_build_object('orderId',o.id,'state',o.state,'amount',o.amount,'paymentAmount',o.payment_amount,'currency',o.currency,'expiresAt',o.expires_at,'paidAt',o.paid_at,
    'qrString',case when o.state='pending' and o.expires_at>pg_catalog.clock_timestamp() and exists(select 1 from islami_checkout_private.control where enabled) then o.qr_string else null end);
end $$;

-- Service role only. Caller must authenticate owner with auth.getUser first.
-- Exactly one worker claims a reservation, before making a provider call.
create function public.islami_checkout_claim(p_order uuid,p_owner uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare o islami_checkout_private.orders%rowtype;
begin
  if not exists(select 1 from islami_checkout_private.control where enabled) then raise exception 'checkout_disabled'; end if;
  if not exists(select 1 from auth.users where id=p_owner and email_confirmed_at is not null) then raise exception 'verified_identity_required'; end if;
  update islami_checkout_private.orders set state='generating'
    where id=p_order and owner_id=p_owner and state='reserved' and created_at>pg_catalog.clock_timestamp()-interval '20 minutes'
      and exists(select 1 from islami_checkout_private.program_baselines b where b.program_id=orders.program_id and collectable)
    returning * into o;
  if not found then raise exception 'order_not_claimable'; end if;
  return pg_catalog.jsonb_build_object('orderId',o.id,'programId',o.program_id,'amount',o.amount,'currency',o.currency);
end $$;

-- Service role only: strict generated QR validator must already have checked
-- merchant, IDR, exact amount, expiry and CRC. This RPC never trusts a browser.
create function public.islami_checkout_attach(p_order uuid,p_provider text,p_total bigint,p_expiry timestamptz,p_qr text)
returns void language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from islami_checkout_private.control where enabled) then raise exception 'checkout_disabled'; end if;
  if p_provider is null or p_provider !~ '^[A-Za-z0-9_-]{1,200}$' or p_total is null or p_expiry is null or p_expiry<=pg_catalog.clock_timestamp() or p_expiry>pg_catalog.clock_timestamp()+interval '16 minutes' or p_qr is null then raise exception 'invalid_provider_attachment'; end if;
  update islami_checkout_private.orders set provider_transaction_id=p_provider,payment_amount=p_total,expires_at=p_expiry,qr_string=p_qr,state='pending'
    where id=p_order and state='generating' and p_total between amount+1 and amount+999;
  if not found then raise exception 'order_not_attachable'; end if;
end $$;

-- Service role only after verifying raw HMAC; commit durable evidence before 2xx.
-- Exact duplicate no-op; contradictory replay quarantined by rejected mutation.
create function public.islami_checkout_record_evidence(p_provider text,p_digest text,p_total bigint,p_paid timestamptz,p_package text)
returns void language plpgsql security definer set search_path='' as $$
declare e islami_checkout_private.provider_evidence%rowtype;
begin
  if p_package is null or not exists(select 1 from islami_checkout_private.control where p_package=any(approved_packages)) then raise exception 'unapproved_listener_package'; end if;
  insert into islami_checkout_private.provider_evidence(provider_transaction_id,event_sha256,payment_amount,paid_at,package_name)
    values(p_provider,p_digest,p_total,p_paid,p_package) on conflict(provider_transaction_id) do nothing;
  select * into e from islami_checkout_private.provider_evidence where provider_transaction_id=p_provider for update;
  if e.payment_amount<>p_total or e.paid_at<>p_paid or e.package_name<>p_package then raise exception 'provider_evidence_conflict'; end if;
  -- The first signed raw digest stays immutable; identical facts delivered
  -- with alternate JSON byte ordering need no second credit.
end $$;

-- Service role only after independently authenticated exact provider check-status
-- agrees with stored signed evidence. Database enforces exact match and row locks.
create function public.islami_checkout_settle(p_provider text,p_total bigint,p_paid timestamptz,p_package text,p_currency text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  o islami_checkout_private.orders%rowtype;
  e islami_checkout_private.provider_evidence%rowtype;
  b islami_checkout_private.program_baselines%rowtype;
  aggregate_amount bigint; aggregate_records bigint;
begin
  if p_currency is distinct from 'IDR' or p_total is null or p_paid is null or p_package is null then raise exception 'invalid_paid_status'; end if;
  select * into o from islami_checkout_private.orders where provider_transaction_id=p_provider for update;
  if not found then raise exception 'unmatched_evidence'; end if;
  select * into e from islami_checkout_private.provider_evidence where provider_transaction_id=p_provider;
  if not found or e.payment_amount is distinct from p_total or e.paid_at is distinct from p_paid or e.package_name is distinct from p_package or o.payment_amount is distinct from p_total or p_paid<o.created_at or p_paid>o.expires_at then raise exception 'settlement_mismatch'; end if;
  if o.state='paid' then
    if o.paid_at is distinct from p_paid or not exists(select 1 from islami_checkout_private.settlement_credit where order_id=o.id and provider_transaction_id=p_provider and credit_amount=o.amount) then raise exception 'settlement_conflict'; end if;
    return pg_catalog.jsonb_build_object('action','noop');
  end if;
  if o.state<>'pending' then raise exception 'manual_reconciliation_required'; end if;
  -- Serialize each program independent of order claims. No prior ledger rows
  -- imported from the archive. Never credit the unique code surcharge.
  select * into b from islami_checkout_private.program_baselines where program_id=o.program_id for update;
  insert into islami_checkout_private.settlement_credit(order_id,provider_transaction_id,program_id,credit_amount)
    values(o.id,p_provider,o.program_id,o.amount);
  update islami_checkout_private.orders set state='paid',paid_at=p_paid,qr_string=null where id=o.id;
  select b.historical_collected+coalesce(sum(credit_amount),0),b.historical_records+count(*)
    into aggregate_amount,aggregate_records from islami_checkout_private.settlement_credit where program_id=o.program_id;
  insert into islami_checkout_private.summary_outbox(program_id,collected_amount,donors_count,target_amount)
    values(o.program_id,aggregate_amount,aggregate_records,b.target_amount)
  on conflict(program_id) do update set revision=summary_outbox.revision+1,collected_amount=excluded.collected_amount,donors_count=excluded.donors_count,target_amount=excluded.target_amount,updated_at=pg_catalog.clock_timestamp();
  return pg_catalog.jsonb_build_object('action','settled','programId',o.program_id);
end $$;

-- Service-only absolute public projection; sync worker must serialize per program,
-- perform public Sanity revision CAS, confirm exact values, then acknowledge.
create function public.islami_checkout_outbox(p_program text)
returns jsonb language sql stable security definer set search_path='' as $$
  select pg_catalog.jsonb_build_object('programSlug',b.slug,'revision',o.revision,'publishedRevision',o.published_revision,
    'collectedAmount',o.collected_amount,'donorsCount',o.donors_count,'targetAmount',o.target_amount)
  from islami_checkout_private.summary_outbox o join islami_checkout_private.program_baselines b using(program_id)
  where o.program_id=p_program
$$;
create function public.islami_checkout_ack_outbox(p_program text,p_revision bigint)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  update islami_checkout_private.summary_outbox set published_revision=p_revision where program_id=p_program and revision=p_revision and p_revision>published_revision;
  return found;
end $$;

revoke all on function public.islami_checkout_reserve(text,bigint,uuid),public.islami_checkout_owner_status(uuid),
public.islami_checkout_claim(uuid,uuid), public.islami_checkout_attach(uuid,text,bigint,timestamptz,text),
public.islami_checkout_record_evidence(text,text,bigint,timestamptz,text),public.islami_checkout_settle(text,bigint,timestamptz,text,text),
public.islami_checkout_outbox(text),public.islami_checkout_ack_outbox(text,bigint)
from public, anon, authenticated, service_role;
grant execute on function public.islami_checkout_reserve(text,bigint,uuid),public.islami_checkout_owner_status(uuid) to authenticated;
grant execute on function public.islami_checkout_claim(uuid,uuid),public.islami_checkout_attach(uuid,text,bigint,timestamptz,text),
public.islami_checkout_record_evidence(text,text,bigint,timestamptz,text),public.islami_checkout_settle(text,bigint,timestamptz,text,text),
public.islami_checkout_outbox(text),public.islami_checkout_ack_outbox(text,bigint) to service_role;
commit;

-- Manual security hardening record: production ISLAMI project
-- vnneqinjvfxqkukvcyzm, applied and metadata-verified by the operator
-- 2026-12-29. All relevant tables already had RLS enabled.
-- Repeated execution is idempotent on the audited schema and named policies.
-- This file is deliberately not under a runner's automatic migrations path.
-- Do not run against another project or automatically deploy to production.
-- No historical data was read/changed. Verify exact policy/function names
-- and service-role privileges on the target before any manually approved run.

begin;

revoke all privileges on table public.profiles from anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;
alter policy "Enable read access for all users" on public.profiles to authenticated using ((select auth.uid()) = id);
alter policy "Enable insert for authenticated users only" on public.profiles to authenticated with check ((select auth.uid()) = id);
alter policy "Enable update for users based on id" on public.profiles to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

revoke all privileges on table public.donations from anon, authenticated;
grant select on table public.donations to authenticated;
alter policy "User bisa melihat donasi mereka sendiri" on public.donations to authenticated using ((select auth.uid()) = user_id);
alter policy "User bisa memasukkan data donasi" on public.donations to authenticated with check (false);

alter function public.handle_new_user() set search_path = '';
revoke execute on function public.handle_new_user(), public.rls_auto_enable() from public, anon, authenticated;

commit;

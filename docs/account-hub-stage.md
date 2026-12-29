# Verified account hub and narrow display-name stage

The existing identity-only stage remains the sole account entitlement. The
account hub now presents verified auth email, safe public links, honest unavailable
donation/receipts/fundraiser state and local-device sign-out. No donation
history is asserted: historical Sanity records are private, Supabase mirrors
are incomplete and financial routes remain independently closed.

Optional owner-only display name is separate from identity and disabled unless
server runtime ISLAMI_PROFILE_DISPLAY_ENABLED=true plus valid identity stage.
The verified production metadata had profiles.id UUID primary key, own
authenticated SELECT/UPDATE via auth.uid()=id; name nullable text and updated_at
non-null timestamptz, no relevant trigger. No service-role or profile metadata
authorization. Only select name filtered to exact auth.getUser() id; no
profile insert/upsert, no phone/email/avatar reads or writes.
Exact POST /api/account/display-name is the sole new method exception, and
middleware plus route independently require the stage. Browser Origin must be canonical HTTPS www.islami.or.id (the Next/OpenNext
adapter may normalize the internal request URL), same-origin Fetch Metadata if present,
JSON and bounded 512-byte body with exactly name. The verified user must have
confirmed email; mutation updates name and server updated_at on exact row only,
with atomic 30-second updated_at conditional cooldown. This cooldown is an
endpoint abuse/accidental-update mitigation only: authenticated users already
have owner-only direct REST grants and can modify their own fields. Never trust
name or timestamp for access rights. RLS remains the security boundary.

Release existing identity-only build with the profile flag absent initially.
Verify account page with owner session and public guard/SEO behavior. To enable
the carefully scoped editor after review, add ISLAMI_PROFILE_DISPLAY_ENABLED
to runtime with identity stage and existing browser-safe Supabase credentials.
No secret, schema, historical records, payment or provider mutation.
Disable the runtime profile flag to remove read/edit immediately;
all other financial/account-data gates remain disabled.

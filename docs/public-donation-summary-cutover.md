# Public aggregate continuity before private archival

Do not move or remove historical records before the reviewed code is deployed,
all individual published snapshots are independently reconciled, and the
cutover marker is verified. No automated writes or data migration are included.

## Public-only document contract

For every program/campaign, create a distinct **published** document (not an
existing program draft). ID exactly `public-donation-summary-<canonical slug>`.
Type `publicDonationSummary`, fields:
- `programSlug`: exact canonical public program slug.
- `schemaVersion`: integer 1.
- `collectedAmount`: verified public collected total, nonnegative safe integer.
- `donorsCount`: verified count of records, not unique people, nonnegative safe integer.
- `targetAmount`: verified public target, positive safe integer.

Use the authoritative published /api/programs numeric value from before archival,
cross-checked against its original authoritative aggregate. Never use any donor,
transaction, order, payment, private document identifiers, names, contacts,
individual amounts, or dates. These are deliberately public numeric snapshots
while financial operations remain closed. Do not infer totals from counts.
The old listing and legacy detail APIs may show inconsistent legacy values;
the authoritative verified aggregate becomes consistent across routes once a
valid snapshot exists; do not change active/status/category/daysLeft fields.

## Stages

1. Deploy reviewed code with financial services still disabled and verify
   that, without snapshots, the pre-cutover source aggregates remain unchanged.
2. Publish each verified independent snapshot; verify all expected program
   slugs exactly once, compare total and count per slug and combined totals,
   and check homepage, program listing, individual program detail, APIs, and
   homepage statistics. Do not publish any unrelated draft.
3. After complete verification, publish control doc with ID
   `public-donation-summary-cutover`, type `publicDonationSummarySettings`,
   field `required: true`. Verify the same totals in all public paths again.
4. Only after this verification may authorized private archival/removal begin.
   Required mode skips old transaction and donor queries. Invalid or absent
   summary means explicit unavailable card and 503/no-store aggregate API,
   never a fabricated zero. Public metadata and editorial routes are unchanged.
5. After removal, repeat exact per-slug and combined comparison, verify public
   API payloads contain no private identities or historical identifiers and
   check the independently approved private archive without exposing records.

Do not unset/remove the cutover marker after source archival. Fix invalid or
missing snapshots with verified authoritative aggregates instead. Future
financial activation requires a separate audited private authoritative ledger
and automatic verified aggregate sync; editing these snapshots must not be
used to enable payments, change financial history, or override ledger values.

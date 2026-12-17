# Admin cockpit at admin.tradio.gr

17 December 2026 · Draft for owner approval · No deployment authorized

## Boundary and identity

Deploy a separate Cloudflare Worker with its own build, secrets and releases. Protect every route with Cloudflare Access, an operator allowlist and MFA. Disable unprotected preview and workers.dev routes. Validate the Access assertion (issuer, audience, signature and expiry) in the Worker. Keep admin sessions in secure, host-only, HttpOnly cookies, check origins and CSRF tokens on writes and return private, no-store responses. Never share sessions with the collector site.

Require a separate Supabase sign-in. Bind the Access subject to the Supabase user in a private, owner-managed membership table with an active admin role. Check both identities on every request. Revocation must work before token expiry. Ignore client metadata and never ship a service key.

Use a server-only database connection from the Worker with a restricted executor role. Verify the Supabase token, then pass the verified identity and Access subject in transaction-local context. Keep the dedicated `admin` RPC schema outside the public Data API so direct API calls cannot bypass Access. Grant only schema usage and specific execute rights to the executor. Revoke defaults from PUBLIC, anon and authenticated. Every security-definer RPC rechecks membership in Postgres, uses an empty search path and qualified objects, and runs as a dedicated non-login role with narrow grants and RLS policies. Separate reporting and moderation owners.

## Counts and privacy

Return fixed, closed UTC days. Display the cutoff and mark gaps as unavailable. Record minimal activity in the same transaction as successful operations. Deduplicate retries by operation or event ID. Start coverage at rollout where history is incomplete.

- DAU, WAU and MAU count distinct collectors with an inventory edit, trade action or sent text in the trailing 1, 7 and 30 days. Exclude automated actions. Keep a private user-day set for 30 days.
- Count registrations by original registration day, inventory edits by changed commit, and proposed, accepted and completed trades by first transition per trade into each state. Include automatic completions.
- Count user text sends at insertion, excluding system events. Keep daily totals independent of message expiry.

Suppress cells with fewer than ten distinct contributors, including complementary totals that reveal them. Use fixed windows without arbitrary filters, drill-down or exports. Review differencing risks before adding dimensions. No names, emails, addresses, IPs, message bodies or individual activity histories in metrics or logs. Propose 90 days for daily aggregates, subject to privacy review.

Use Cloudflare Web Analytics for public traffic separately from authenticated activity. Limit collection to clean public paths, exclude Auth callbacks and admin pages, and never join visits to accounts. Review the beacon, CSP and notice before enabling it. Keep traffic disabled if sensitive URLs cannot be excluded.

## Moderation and audit

Only report moderation permits case-level access. Require an additional moderator grant. Show a queue of opaque case IDs, age and reason. Opening one case reveals pseudonymous parties and the minimum redacted evidence for that report. No profile browser or unrestricted chat. Lock the case, check it is still open and use existing settlement rules for any trade outcome. Require a reason code and idempotency key.

Audit reads, decisions and role changes with timestamp, pseudonymous operator, action, case reference where applicable, outcome and request ID. Append the audit row in the same transaction and fail closed on audit failure. Log denied attempts separately after rollback. Restrict review to the owner, deny operators update and delete, and expire after 90 days pending review.

## Rollout and rollback

1. Obtain owner and privacy review. Test two operators, a collector, mismatched identities, revoked roles, direct calls, small groups, concurrent decisions and audit failure on disposable data.
2. With separate approval, stage additive migrations, deploy behind Access and reconcile counts against fixtures. Verify origin bypass is blocked. Approve production migrations before enabling read-only metrics for one operator. Gate moderation separately.
3. On failure deny Access, revoke executor rights and sessions, disable collection and revert the admin Worker. Preserve audits and case outcomes. Reconcile any disputed actions manually. Retire unused schema objects only after review. The public app must remain usable throughout.

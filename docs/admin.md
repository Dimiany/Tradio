# Tradio admin · phase B

Owner runbook. Obtain separate approval for staging and production. Finish both database rollouts before merging. Leave the existing tradio Worker intact.

## Security boundary

Cloudflare Access protects the site. The browser independently signs in to Supabase with email and password. It keeps the access token in memory, discards the refresh token and clears the view on sign-out or session expiry. Reloading requires sign-in.

**An owner JWT can call the public Supabase RPCs directly, outside Access.** Postgres verifies the signed-in subject, active profile and current owner grant on each call. Phase B has no Access assertion binding, server session, per-read audit log or moderation UI. If MFA through Access must also gate direct API reads, leave membership empty until a server-side gateway is in place.

Totals count active profiles with usernames, live albums, positive stock rows, proposed plus accepted trades, completed trades and open trade plus message reports. Whole-site counts can be small. There are no individual records or filters by collector, city or album. The chart uses the existing 00:20 UTC close. DAU, WAU and MAU cover trailing 1, 7 and 30 days. Missing dates leave gaps. Period sums cover available days only. Current totals are independent of the selected period.

## 1. Prepare the separate site

1. In Cloudflare Zero Trust, open Access applications and add a self-hosted application for `admin.tradio.gr` covering all paths. Create one Allow policy with **Emails** set to the owner's exact email. Remove bypass and broad allow policies. Require [independent MFA](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/mfa-requirements/) on every login and enroll the owner.
2. Connect `Dimiany/sticker-exchange` to a separate Workers Builds project named `tradio-admin`. Use the repository root, Node 24, branch `main` and build command `npm ci && npm run build:admin`. Disable branch previews and automatic deployment until rollout approval. For pre-merge verification use a reviewed checkout of this PR in an owner-controlled build.
3. Set build variables `ADMIN_SUPABASE_URL` (exact origin without trailing slash) and `ADMIN_SUPABASE_PUBLISHABLE_KEY` (matching `sb_publishable_` key). Start with staging `https://bdbvleiixcpfplpuyepx.supabase.co`. Production is `https://zztwmvjrddrvnxcpnvba.supabase.co`. Both values are public.
4. Configure the deploy command `npx wrangler deploy --config admin/wrangler.jsonc`. [Wrangler](https://developers.cloudflare.com/workers/wrangler/configuration/) serves only `admin/dist/`. Keep workers.dev and Preview URLs disabled. Attach `admin.tradio.gr` as the sole custom domain behind Access. Disable analytics injection and caching. Verify both the sign-in page and `/main.js` require Access before granting any role. A non-allowlisted identity must be denied. The owner must complete MFA.

## 2. Roll out one Supabase project at a time

1. Review pending migrations with the owner. Apply through `20261217540000_admin_cockpit.sql` in order using the existing release process. Check earlier migration prerequisites separately. The new table starts empty.
2. In a clean scratch directory outside the repository create just `supabase/config.jsonc`. Copy the project's **entire existing** redirect list and append the admin pattern. The example assumes only the production site exists. Preserve staging's own entries. Password login itself uses no redirect.

```json
{
  "auth": {
    "additional_redirect_urls": [
      "https://tradio.gr/**",
      "https://admin.tradio.gr/**"
    ]
  }
}
```

3. Use the [Supabase CLI config workflow](https://supabase.com/docs/guides/local-development/config-as-code) from the repo with the scratch directory as workdir. Replace PROJECT_REF and SCRATCH_DIR. Stop if the diff removes any URL or changes unrelated settings. Only after owner approval run the second command with `--yes`, then repeat the diff.

```sh
npx supabase config diff --remote=PROJECT_REF --workdir SCRATCH_DIR
npx supabase config push --remote=PROJECT_REF --workdir SCRATCH_DIR --yes
```

4. Verify the confirmed account UUID privately in that project's Auth dashboard. After explicit owner approval, replace OWNER_UUID and run once in SQL Editor. The initial owner records themselves as grantor. Expect one inserted row.

```sql
insert into private.admin_roles (user_id, role, granted_by)
select user_id, 'owner', user_id from private.profiles
where user_id = 'OWNER_UUID'::uuid and active;
```

## 3. Verify and release

- After Access MFA sign in with a normal Supabase account. Both RPCs must return SQLSTATE `42501` in the network response. Keep credentials, headers and identity data out of screenshots and logs.
- Sign in as owner. Check the six totals against approved aggregate counts, change ranges and inspect daily rows. Verify English and Greek, sign-out, CSP and the empty state if no day has closed. Test revocation in staging by deleting the grant and refreshing the existing session. Expect `42501`.
- After staging verification get production approval. Repeat database and Auth steps, rebuild with the production pair, verify Access again and grant the production role only after the perimeter checks. Verify before merge. Disable temporary staging grants.
- Local check with a synthetic publishable placeholder and the staging URL set in the environment uses `npm run build:admin` then `node tests/admin-browser.mjs`. Playwright intercepts every request. CI separately exercises PostgREST against disposable Supabase.

## Rollback

Immediately revoke membership with `delete from private.admin_roles where user_id = 'OWNER_UUID'::uuid;`. For a full shutdown revoke execute on both functions from authenticated, deny Access and disable the admin Worker. Previously displayed data cannot be recalled. Restore the previous redirect list via the reviewed diff and approved push. Leave phase 0 and collector data intact.

If removal is approved, drop `public.admin_metrics(uuid,date,date)`, `public.admin_totals(uuid)` and `private.require_cockpit_owner(uuid)` first. Remove the cockpit policies and grants listed in the migration, then the membership table and dedicated role. No collector RPC depends on them.

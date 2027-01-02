# Tradio admin · phase B

Owner-only runbook. The owner confirmed that `20261217540000_admin_cockpit.sql` is recorded on staging and production with no owner rows at verification. Keep the migration unchanged. No database push, role grant or Cloudflare deployment is part of merge review.

## Security boundary

Cloudflare Access protects the site. The browser independently signs in to Supabase with email and password. It keeps the access token and its original deadline (at most one hour after sign-in) in tab-scoped `sessionStorage` and discards the refresh token. Reloading within that deadline restores the session and requests fresh data through the owner RPCs. Sign-out, expiry or denied access clears the stored session and the view.

Closing the tab does not invoke Supabase sign-out. See the [admin session decision](decisions/2026-12-22-admin-session-reload.md) for tab duplication and browser session recovery.

**An owner JWT can call the public Supabase RPCs directly, outside Access.** Postgres verifies the signed-in subject, active profile and current owner grant on each call. Phase B has no Access assertion binding, server session, or per-read audit log. If MFA through Access must also gate direct API reads, leave membership empty until a server-side gateway is in place.

Totals count active profiles with usernames, live albums, positive stock rows, proposed plus accepted trades, completed trades and open trade plus message reports. Whole-site counts can be small. The overview contains site-wide totals. The separate directory below exposes limited profile data to the owner. The chart uses the existing 00:20 UTC close. DAU, WAU and MAU cover trailing 1, 7 and 30 days. Missing dates leave gaps. Period sums cover available days only. Current totals are independent of the selected period.

## Stock and activity extension

Before deploying this client, apply `20261222180000_admin_stock.sql` with separate owner approval on staging and then production. On each, verify `supabase/checks/rollout_status.sql` and test `admin_stock` as owner and non-owner. The existing two RPCs still support earlier clients. Roll back the client first, then follow the migration header.

The new RPC counts active profiles’ registered stock across albums. Each full collection entry contributes one base copy and quantity minus one extras. Singles are the subset with quantity one. Duplicates-only lists omit the implicit base. Missing-only lists contribute nothing. Reserved and free extras partition all extras. Free means unreserved, regardless of matching visibility. Holders count distinct collectors. Raw inventory rows in additional totals include preserved rows and are independent of these rules.

Today counts distinct collectors with an activity row since midnight UTC at refresh. The existing activity triggers track inventory changes, trade actions and text messages. Login alone does not count. The chart selector also shows each daily event series. Changing the period leaves current figures unchanged. No new tracking or retention is introduced.

## Owner directory

The directory is closed by default. Opening it requests up to 20 active profiles with usernames plus one lookahead row. The next page starts after the last displayed name. Matching uses a literal case-insensitive substring. Activity filters cover today or the trailing 7 or 30 UTC days including today. A blank activity date means no action in the 30-day window. Registration and activity are dates only. Stock follows the rules above. Closing the directory, refreshing, signing out or expiring clears names and filters from the view. No export or persistent browser storage is used.

The same direct owner JWT access described above applies to these individual records. Before rollout, review the bilingual privacy notice and publish it before enabling this RPC. Apply `20261222210000_admin_collectors.sql` after the stock migration, with separate approval for staging and production. Verify rollout checks and owner/non-owner access on each before deploying the admin client. To disable directory access immediately revoke execute on `public.admin_collectors(uuid,text,text,integer)` from authenticated. Restore the earlier client and follow the migration header for removal.

Pressing a username opens one collector: account email and whether it is confirmed, open and completed trades, and the stock of each album, which adds up to the row above. Nobody's email is in the list itself. Publish the privacy notice, then apply `20270102130000_admin_collector.sql`, with separate approval for staging and production ([decision](decisions/2027-01-02-admin-collector-details.md)).

## Reports

The overview lists up to 50 open trade and message reports, oldest first, with usernames, the reason and the copy of a reported message. Each decision needs a second click. It runs `admin_resolve_report`, which checks the owner and calls the same rules as the SQL console. Apply `20261225100000_moderation.sql` before deploying this client: without `admin_reports` the overview does not load. Direct owner JWT access applies here too, now with writes ([decision](decisions/2026-12-25-moderation.md)).

## 1. Check Access before deploying

1. In **Zero Trust → Access controls → Applications → Tradio Admin → Edit**, confirm that the public hostname is `admin.tradio.gr` with an empty path covering all paths. Keep only the **Tradio Admin - Owner Only** Allow policy with **Include → Emails** set to the exact owner email. Check for bypass policies and public path overrides.
2. In **Authentication → MFA**, verify **Customize MFA settings** and **Prompt for MFA on every log in**. Check that the owner enrolled a permitted method and that the policy does not disable [independent MFA](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/mfa-requirements/).

## 2. Create the separate Worker in the Cloudflare dashboard

**Wait for owner approval and for the selected branch to contain the cockpit.** If the wizard offers no branch selector it uses the repository default branch. Wait until the reviewed change lands on `main` before clicking **Deploy**. Do not change the repository default branch.

1. Open **Compute → Workers & Pages → Create application → Continue with GitHub**. Select **Dimiany/sticker-exchange → Next**. For an existing `tradio-admin` Worker use **Settings → Build** to check its Git connection and settings instead of creating a duplicate. Leave the existing `tradio` Worker untouched.
2. In **Set up your application**, expand **Advanced settings**. Enter these [Workers Builds settings](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/).

   | Field | Setting |
   | --- | --- |
   | Project name | `tradio-admin` |
   | Path (root directory) | `admin` |
   | Build command | `npm --prefix .. ci && npm --prefix .. run build:admin` |
   | Deploy command | `npx wrangler deploy --config wrangler.jsonc` |
   | Preview command | `echo "Admin previews disabled"` (no upload or deployment) |
   | API token | Use a separate owner-approved build token for this Worker. Review its account permissions before creation. |

   The [Worker name must match the configuration in the build root](https://developers.cloudflare.com/workers/ci-cd/builds/). The repository root targets `tradio`. The `admin` directory targets `tradio-admin`. The build uses the parent package and lockfile, then Wrangler serves only `admin/dist/`.

3. Under **Advanced settings → Variable name / Variable value**, add one build variable per row. For an existing Worker use **Settings → Build → Build variables and secrets**. Use the approved project's matching public pair. The static HTML embeds both values. Keep all privileged credentials out of these fields.

   - `ADMIN_SUPABASE_URL`
   - `ADMIN_SUPABASE_PUBLISHABLE_KEY`

4. Verify the project name, path and commands again. Once approved, select **Deploy**. In **Settings → Build → [Branch control](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/)** confirm the production branch is `main`, clear **Enable Preview Builds** and save. Check the build log for the intended commit and Worker name. A successful build of `tradio` does not verify this Worker.

## 3. Attach and test the custom domain

1. Select **Workers & Pages → tradio-admin → Settings → Domains & Routes**. Confirm that **workers.dev** and **Preview URLs** are disabled. Keep caching and script injection off for this hostname.
2. Choose **Add → Custom Domain**, enter `admin.tradio.gr` without a scheme or path, then select **Add Custom Domain**. [Cloudflare provisions DNS and TLS](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/). Stop on a conflicting record or an existing binding to another Worker and review it with the owner.
3. In a private browser, check both `https://admin.tradio.gr/` and `https://admin.tradio.gr/main.js` require Access. Verify an unlisted identity is denied and the allowlisted owner must complete MFA. Before granting membership, even a successful Supabase login must yield `42501` on all deployed reporting RPCs.

## 4. Optional Auth redirect change, separately approved

Password login uses no redirect. Only follow this section if the owner approves adding the redirect for a specific project.

1. In a clean scratch directory outside the repository create just `supabase/config.jsonc`. Copy the project's **entire existing** redirect list and append the admin pattern. The example assumes only the production site exists. Preserve staging's own entries.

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

2. Use the [Supabase CLI config workflow](https://supabase.com/docs/guides/local-development/config-as-code) from the repo with the scratch directory as workdir. Replace PROJECT_REF and SCRATCH_DIR. Stop if the diff removes any URL or changes unrelated settings. Only after owner approval run the second command with `--yes`, then repeat the diff.

```sh
npx supabase config diff --remote=PROJECT_REF --workdir SCRATCH_DIR
npx supabase config push --remote=PROJECT_REF --workdir SCRATCH_DIR --yes
```

## 5. Grant the first owner manually after separate approval

**Leave membership empty until explicitly approved.** After the checks above, open the approved Supabase project and verify the intended confirmed user's UUID privately under **Authentication → Users**. In **SQL Editor → New query**, replace `OWNER_UUID` with that project's UUID and run this single statement once. The initial owner records themselves as grantor. Expect one inserted row. If no row is inserted, check the project and active profile before proceeding.

```sql
insert into private.admin_roles (user_id, role, granted_by)
select user_id, 'owner', user_id from private.profiles
where user_id = 'OWNER_UUID'::uuid and active;
```

## 6. Verify the approved grant

- After Access MFA sign in with a normal Supabase account. All deployed reporting RPCs must return SQLSTATE `42501` in the network response. Keep credentials, headers and identity data out of screenshots and logs.
- Sign in as owner. Check the totals and stock breakdown against approved aggregate counts, change ranges and inspect daily rows. Verify English and Greek, sign-out, CSP and the empty state if no day has closed. Test revocation in staging by deleting the grant and refreshing the existing session. Expect `42501`.
- Repeat only with separate approval for each environment. Disable temporary staging grants.
- Local check with a synthetic publishable placeholder and the staging URL set in the environment uses `npm run build:admin` then `node tests/admin-browser.mjs`. Playwright intercepts every request. CI separately exercises PostgREST against disposable Supabase.

## Rollback

Immediately revoke membership with `delete from private.admin_roles where user_id = 'OWNER_UUID'::uuid;`. For a full shutdown revoke execute on all deployed reporting functions from authenticated, deny Access and disable the admin Worker. Previously displayed data cannot be recalled. If changed, restore the previous redirect list via the reviewed diff and approved push. Leave phase 0 and collector data intact.

Keep the recorded migration intact. Use a new reviewed migration for any future schema removal.

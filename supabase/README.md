# Account setup

## Scope

The app always offers guest mode. With an account backend configured, Profile also supports password sign-up, email confirmation, sign-in, recovery and local-session sign-out. The pilot requires self-attestation of age 18+. This is not proof of age. Use test identities while safety and legal reviews are pending.

The server keeps email in Auth. The profile functions `collector_profile` and `save_collector_profile` run with the caller’s limited permissions. Identity comes from the authenticated session. Aliases are unique ignoring case. Saving Athens or Piraeus requires explicit consent, and saving **No area** deletes that location. Consent history retains the decision and time without the former area. Discovery starts off for every album. There is no GPS collection.

App sessions live in memory on both mobile and web. Reload or restart to return to guest mode. Select **Sign out** to request session revocation. No access or refresh tokens are written to AsyncStorage. On account changes the app discards editing state, drafts, undo and activity. Guest and legacy inventory data remain unencrypted on the device. Account deletion, encrypted native persistence and shared-device cleanup are future work.

## Inventory sync

- Apply the migrations in order. The second seeds codes for the two demo editions. Keep these aligned with the app until a catalogue importer replaces the fixtures.
- `inventory_snapshot` reads only the caller's quantities. `commit_inventory` applies a bounded batch of absolute counts under a profile lock. The private function checks the session against the expected user and verifies the revision before changing any rows. Zero deletes an unreserved entry. A stale write returns HTTP 409. Refresh and review quantities before reapplying an edit.
- The [Realtime publication](https://supabase.com/docs/guides/realtime/postgres-changes) exposes only owner-filtered version hints. Clients fetch the authenticated snapshot after changes, subscription, resume and every minute while active. Newer snapshots invalidate undo. A failed or uncertain save requires reconciliation. There is no offline queue.
- One revision covers all albums in the account. This keeps import atomic and can cause a conflict if two devices edit different albums simultaneously. Measure snapshot traffic and conflict rates during the pilot before expanding to per-album versions.

## Collector matching

- Save an alias and swap area in Profile, then enable matching in Trades for the chosen edition. The default is the same area. Both collectors must explicitly choose the wider band to match across Athens and Piraeus. Changing or removing an area clears all enrollments.
- Inventory edits and explicit stock confirmation keep an opted-in edition eligible for 30 days. Matches exclude blocked accounts, outgoing holds and incoming claims in either direction. A match response exposes an opaque discovery ID, alias, band and relevant codes. Opening details rechecks availability. Lists refresh when entering Trades or selecting **Refresh matches**. Automatic discovery refresh belongs to the later sync sprint.
- The matching RPCs use a dedicated database role. Apply this migration before distributing the matching client. Older clients can continue using their existing inventory and profile RPCs. To roll back the feature, roll back the client and revoke authenticated execution on the three matching RPCs while retaining opt-ins and blocks for a forward fix.

## Trades

- `propose_trade`, `accept_trade`, `cancel_trade`, `my_trades` and `trade_slots` run as the dedicated `sticker_trader` role. Every command takes the session owner and a client request ID. Repeating a request returns the stored response. Reusing an ID for different content fails. Commands that change state also take the trade version and return HTTP 409 if it is stale.
- A proposal names an opaque discovery ID, 1–30 distinct codes each way in equal numbers and an upcoming public slot within 72 hours. Lines must belong to the current reciprocal match. Proposals reserve nothing and expire after 24 hours or at slot start. Limits: 20 proposals a day and five open trades per pair.
- Acceptance locks the trade, both accounts in user ID order, the slot and the inventory rows. It then rechecks blocks, stock, claims and capacity. It reserves each giver's copy, claims each receiver's gap and books the slot in one transaction. A losing acceptance reports the codes that are no longer available. Accepted trades expire 12 hours after the slot ends.
- Rejection, withdrawal, cancellation, expiry and a block release holds and slot capacity exactly once. `private.expire_trades()` is meant for a scheduled job, which is not configured yet. Commands refuse expired trades even if the job runs late. Handover confirmation and settlement are not implemented.
- Venues and slots are added by an administrator. Profiles referenced by trades cannot be deleted until account deletion resolves them. `npm run test:db` checks the protocol sequentially in PGlite. True concurrent acceptance still needs testing against a local Postgres or Supabase stack.

## Disposable local development

1. Install Docker and [Supabase CLI](https://supabase.com/docs/guides/local-development) 3.6.0. Run `supabase start` from the repository root. It applies the migrations to a fresh local stack. Avoid running two stacks on the same ports.
2. Copy `.env.example` to the ignored `.env.local`. Set the URL to `http://127.0.0.1:54321` on the local web client or `http://10.0.2.2:54321` on the Android emulator. Copy only the publishable value from local CLI status. Never paste status output into chat, logs or source control. The local stack must not be exposed publicly.
3. Restart Expo with `npm run web`. Choose **Profile → Create account**, enter a test email and a password of at least 12 characters, then attest age. Use the eight-digit code in the local Mailpit inbox at `http://127.0.0.1:54324`. Messages stay in that disposable stack. If Mailpit shows a link instead of a code, restart its Auth container after the template gateway is healthy. See [local templates](https://supabase.com/docs/guides/local-development/customizing-email-templates).
4. Set an alias, language and optional swap area. Save, sign out and sign back in to verify. To recover access select **Forgot password?**, verify the recovery code, then set **New password** on the profile screen.
5. For an empty signed-in inventory choose **Copy guest collection** only if it belongs to you. Confirm the upload. If the device has an older collection for this account, you may upload that instead. The app never merges these sources automatically or deletes the originals.

## Hosted staging with default email links

Use the staging URL and publishable client key from the dashboard in the ignored `.env.local` file. Set `EXPO_PUBLIC_AUTH_EMAIL_MODE=link` and restart Expo. Keep the local Docker configuration separate. Never push the entire local Auth configuration to staging.

Set the staging Site URL to `http://localhost:8081`. Run `npm run web` on port 8081 and open [Profile](http://localhost:8081/#profile). Create a separate collector account with a Supabase team member email and a unique password of at least 12 characters. The [default sender](https://supabase.com/docs/guides/auth/auth-smtp) restricts recipients and delivery volume. Configure custom SMTP before inviting external testers.

Open confirmation and recovery links in the same browser profile on the same computer. The web client stores a PKCE verifier in local storage to complete the redirect. Sessions remain in memory. Continue in the tab that opens. In link mode, use the website for registration and recovery. Confirmed users can sign in on mobile.

## Verification and release

- `npm run test:db` runs the migration with PGlite and simulated Auth roles entirely in memory. It checks grants, inactive users, cross-user access, duplicate aliases, invalid location rollback and withdrawal.
- [Account integration](../.github/workflows/accounts.yml) starts a separate Supabase stack on a disposable Linux runner. It exercises Supabase Auth, PostgREST and local email on loopback with two synthetic identities. The browser test requires `LOCAL_ACCOUNTS_TEST=1` and its own build against that stack. Guest CI uses a separate build.
- Start with a dedicated empty project. The Auth insert trigger requires boolean adult attestation. Review migrations and plan a backfill before using an existing deployment. Expose only the public schema through the Data API. Require email confirmation and 12-character passwords. For code mode, configure eight-digit codes with a ten-minute lifetime and include the token in both email templates. Review the sender, rate limits and allowed redirects before release.
- Only a public project URL and publishable client key belong in Expo configuration. These values are visible in bundles. Database passwords, secret keys, service-role credentials and SMTP configuration belong outside the client. A client-side validation check cannot protect secrets inlined during a build.
- To disable account access in a test release, remove the public configuration and rebuild. This leaves backend records intact. For a server shutdown, disable signups and revoke RPC access as well. Preserve data before any rollback and use reviewed forward migrations.

# Account setup

## Scope

Guest mode exists only in builds with `EXPO_PUBLIC_GUEST_MODE=1`. With an account backend configured, the `#signup` and `#login` pages support password sign-up, email confirmation, sign-in, recovery and local-session sign-out. There is no age limit and no age declaration (decision of 17 December 2026, migration `001400_no_age_limit`). Profiles record `created_at`, shown as the join date on collector cards. Use test identities while safety and legal reviews are pending.

The server keeps email in Auth. The profile functions `collector_profile` and `save_collector_profile` run with the caller’s limited permissions. Identity comes from the authenticated session. Aliases are unique ignoring case. Saving an area (a country or a city from the fixed list) requires explicit consent, and saving **No area** deletes that location. Consent history retains the decision and time without the former area. Discovery starts off for every album. There is no GPS collection.

Sessions persist on the device (localStorage on the web, AsyncStorage on phones), so collectors stay signed in across reloads and restarts. **Sign out** removes the stored session. See [the decision record](../docs/decisions/2026-12-16-persistent-sessions.md). On account changes the app discards editing state, drafts, undo and activity. Guest and legacy inventory data remain unencrypted on the device. Encrypted native persistence and shared-device cleanup are future work.

## Google sign-in

The web app shows **Continue with Google** when it is built with `EXPO_PUBLIC_AUTH_GOOGLE=1`. Native apps do not offer it yet. The button starts a PKCE authorization and returns to the site root, so the return address (`https://tradio.gr/`) must match the allowed redirects. A cancelled or failed return shows a message and removes the error parameters from the address.

- Google sends no terms acceptance, so a new Google account opens the first-sign-in wizard with the terms step. Search, trades and chat stay closed until the terms are accepted and a username is chosen.
- Enable the provider in Auth with the OAuth client ID and secret. The secret stays outside Git: pass it as `env(...)` in the configuration used for `config push`. Each project needs its own OAuth client, with the redirect URI `https://<project ref>.supabase.co/auth/v1/callback`.
- In Google Cloud, the consent screen links to `https://tradio.gr/#privacy` and `https://tradio.gr/#terms`, and lists `tradio.gr` and the Supabase project domain as authorized domains.
- Supabase Auth stores what Google returns: email, Google account ID, name and picture link. The app does not show the name or the picture.

## Inventory sync

- Apply the migrations in order. Historical migrations retain demo catalogue keys for compatibility. Migration `20261217520000_retire_demo_albums` marks both editions retired and blocks writes, matching and trades. Guest fixtures remain local.
- Before applying that migration, the owner runs `npx supabase db query --remote=<project-ref> --read-only -f supabase/checks/retire_demo_albums.sql` separately on staging and production. Stop if either row has any nonzero count. Investigate with the owner without deleting user data. Holds are reserved inventory and traders include both participants. The migration rechecks under write locks. Apply as one transaction on staging first, verify live operations and demo rejection, then obtain production approval before merging the client.
- For an approved rollback, in one transaction drop the `reject_demo` trigger on each of `private.inventory`, `private.trades`, `private.trade_items`, `private.match_settings` and `private.incoming_claims`, drop `private.reject_demo_edition()` and policy `exclude_demo_codes` on `private.sticker_codes`, and restore status `demo` for `hoops-demo` and `special-demo`. This reopens writes from older clients. No key restoration or grant changes are needed.
- `inventory_snapshot` reads only the caller's quantities. `commit_inventory` applies a bounded batch of absolute counts under a profile lock. The private function checks the session against the expected user and verifies the revision before changing any rows. Zero deletes an unreserved entry. A stale write returns HTTP 409. Refresh and review quantities before reapplying an edit.
- The [Realtime publication](https://supabase.com/docs/guides/realtime/postgres-changes) exposes only owner-filtered version hints. Clients fetch the authenticated snapshot after changes, subscription, resume and every minute while active. Newer snapshots invalidate undo. A failed or uncertain save requires reconciliation. There is no offline queue.
- One revision covers all albums in the account. This keeps import atomic and can cause a conflict if two devices edit different albums simultaneously. Measure snapshot traffic and conflict rates during the pilot before expanding to per-album versions.

## Collector matching

- Save an alias and swap area in Profile, then enable matching in Trades for the chosen edition. The default is the same area. Both collectors must explicitly choose the wider band to match beyond their own area. Changing or removing an area clears all enrollments.
- Inventory edits and explicit stock confirmation keep an opted-in edition eligible for 30 days. Matches exclude blocked accounts, outgoing holds and incoming claims in either direction. A match response exposes an opaque discovery ID, alias, band and relevant codes. Opening details rechecks availability. Lists refresh when entering Trades or selecting **Refresh matches**. Automatic discovery refresh belongs to the later sync sprint.
- The matching RPCs use a dedicated database role. Apply this migration before distributing the matching client. Older clients can continue using their existing inventory and profile RPCs. To roll back the feature, roll back the client and revoke authenticated execution on the three matching RPCs while retaining opt-ins and blocks for a forward fix.

## Community and trades

Product decisions of 16 December 2026 are recorded in [the decision record](../docs/decisions/2026-12-16-community-trades.md).

- **Eligibility.** Search, cards and trade proposals require an alias and acceptance of the current terms (`accept_terms`). Sign-up records terms when the metadata carries `terms: <current version>`. The alias can no longer be cleared. `save_avatar` stores one of twelve preset avatars (`a01`–`a12`).
- **Verification.** Auth owns email confirmation. A trigger copies the confirmation time to the profile. Cards show `verified` once the email is confirmed. There is no phone or SMS verification.
- **Discovery.** `search_collectors` returns ten results per page with `hasMore`. It ranks by reciprocal count, then how many of the viewer's gaps the candidate fills, then rating, then distance band. One-sided candidates follow. `collector_card` shows alias, avatar, optional area, reputation, available spares and missing codes. Both are visible to signed-in eligible collectors only, never across a block, and share the 30 requests/minute limit. The older opt-in `collector_matches` remains for the current client.
- **Proposals.** `propose_trade` takes 1–30 lines each way of `{code, units}`, with 1–99 copies per line and unequal totals allowed. The giver must hold enough spare copies beyond the retained one and existing holds. A slot is optional. Proposals reserve nothing and expire after 24 hours. Limits: three proposals per day and ten pending trades per collector (sent proposals plus accepted trades).
- **Acceptance.** `accept_trade` rechecks blocks, limits and spares under ordered locks, reserves every line, claims missing codes and starts a ten-day window.
- **Cancellation.** Before acceptance the proposer withdraws or the recipient rejects. After acceptance `cancel_trade` records a request, and holds are released only when both parties have asked. A block cancels open proposals only.
- **Completion.** `confirm_trade` records each party's confirmation and the second settles the trade. Settlement moves copies, releases holds, clears claims and bumps both inventory revisions. After ten days `private.expire_trades()` completes accepted trades automatically with automatic five-star ratings, unless a report is open. Migration `000900_schedules` runs it every five minutes with pg_cron.
- **Reports and ratings.** `report_trade` is available to either party at any time and pauses automatic completion. Moderators use `private.resolve_report(report, 'dismissed'|'completed'|'cancelled')` from SQL until an admin interface exists. `rate_trade` accepts 1–5 stars and up to four preset tags within 30 days of completion. Ratings stay hidden until both sides rate or seven days pass. One rating per rater per 30 days counts.
- **Account deletion.** See [Account deletion](#account-deletion).
- **Testing.** `npm run test:db` checks these rules sequentially in PGlite. Simultaneous requests and Realtime still need a local Supabase stack.

## Chat and friends

Product decisions are recorded in [the chat decision record](../docs/decisions/2026-12-16-chat.md). Migration `000600_chat` adds a `sticker_messenger` definer role.

- **Access.** `send_message`, `chat_messages`, `chat_conversations` and `mark_chat_read` work between collectors who have a trade, past or present, or are friends. A block in either direction closes the chat. Collectors identify each other by the opaque discovery ID, never a user ID.
- **Messages.** Text of 1–1,000 characters. A retry with the same `client_id` returns the stored message. Limits: 20 a minute and 300 a day (`PT429`). Trade events and trade reports are posted as system messages by triggers.
- **Friends.** `request_friend` sends or accepts a request, `remove_friend` declines, withdraws or ends one, `my_friends` lists friends and requests, and `block_collector` blocks from any screen.
- **Realtime.** `public.chat_versions` holds one counter per user, readable only by its owner. Clients subscribe to it and refetch.
- **Moderation and retention.** `report_message` keeps a copy of the text. Moderators run `private.resolve_message_report(report, 'dismissed'|'hidden')`. `private.purge_messages()` deletes messages older than 90 days unless the pair has an open trade or report. Migration `000900_schedules` runs it daily at 03:15 UTC.
- **Account deletion.** Open message reports also block deletion. Deletion removes every conversation of the deleted collector.

## Account deletion

Decision record: [account deletion](../docs/decisions/2026-12-16-account-deletion.md). Migration `000800_account_erasure`.

- `delete_account(p_owner)` deletes the caller's Auth user. Deleting the user from the dashboard or the admin API has the same effect.
- A trigger runs first. It refuses with `PT409` while a trade is proposed or accepted, or a trade or message report is open. Otherwise it erases the area, consent history, collection, claims, friends, blocks, conversations with all their messages, and the text of resolved reports about the collector.
- Collectors without trades, ratings or reports are removed entirely. Otherwise the profile stays as an inactive, empty record (`deleted_at`, no alias, no avatar, new discovery ID). Partners see past trades with `alias: null`. Clients show **Deleted collector**.
- Issued access tokens stay valid until they expire. Every RPC rejects the inactive or missing profile.
- Rollback: drop the trigger and the function. Do not restore the old `auth.users` foreign key while anonymized profiles exist.

## Usernames

Migration `001000_alias_policy`. Collectors sign in with email only and choose a username at first sign-in, together with the current terms. A trigger rejects profanity and reserved names in Greek, Greeklish and English with `PT422`. Matching ignores case, accents, separators, repeated letters and common digit or symbol substitutions. Short words match only the whole name, to avoid rejecting innocent names. Moderators edit `private.blocked_aliases` from SQL. Existing aliases are checked only when they change. The list is a first filter: reports remain the backstop.

## Catalogue

Migration `000700_catalogue_427` reduces the basketball album to 427 codes. It stops without changing anything if a collector holds, trades or awaits one of codes 428–508. In that case, move that data first. Clients built for 508 stickers get `Invalid sticker` for those codes.

## Disposable local development

1. Install Docker and [Supabase CLI](https://supabase.com/docs/guides/local-development) 3.6.0. Run `supabase start` from the repository root. It applies the migrations to a fresh local stack. Avoid running two stacks on the same ports.
2. Copy `.env.example` to the ignored `.env.local`. Set the URL to `http://127.0.0.1:54321` on the local web client or `http://10.0.2.2:54321` on the Android emulator. Copy only the publishable value from local CLI status. Never paste status output into chat, logs or source control. The local stack must not be exposed publicly.
3. Restart Expo with `npm run web`. Open `#signup`, enter a test email and a password of at least 8 characters with upper and lower case letters, a digit and a symbol (the local stack also requires both cases), then accept the terms. Use the eight-digit code in the local Mailpit inbox at `http://127.0.0.1:54324`. Messages stay in that disposable stack. If Mailpit shows a link instead of a code, restart its Auth container after the template gateway is healthy. See [local templates](https://supabase.com/docs/guides/local-development/customizing-email-templates).
4. Set an alias, language and optional swap area. Save, sign out and sign back in to verify. To recover access select **Forgot password?**, verify the recovery code, then set **New password** on the profile screen.
5. For an empty signed-in inventory choose **Copy guest collection** only if it belongs to you. Confirm the upload. If the device has an older collection for this account, you may upload that instead. The app never merges these sources automatically or deletes the originals.

## Hosted staging with default email links

Use the staging URL and publishable client key from the dashboard in the ignored `.env.local` file. Set `EXPO_PUBLIC_AUTH_EMAIL_MODE=link` and restart Expo. Keep the local Docker configuration separate. Never push the entire local Auth configuration to staging.

Set the staging Site URL to `http://localhost:8081`. Run `npm run web` on port 8081 and open [Profile](http://localhost:8081/#profile). Create a separate collector account with a Supabase team member email and a unique password that meets the rules (8+ characters with a letter, a digit and a symbol). The [default sender](https://supabase.com/docs/guides/auth/auth-smtp) restricts recipients and delivery volume. Configure custom SMTP before inviting external testers.

Open confirmation and recovery links in the same browser profile on the same computer. The web client stores a PKCE verifier in local storage to complete the redirect. Continue in the tab that opens. In link mode, use the website for registration and recovery. Confirmed users can sign in on mobile.

## Applying migrations to a hosted project

Do staging first and production only after the staging smoke test passes. Apply migrations before deploying a web build that uses them: the current client calls the chat RPCs from `000600`.

1. **Backup.** Check that the project has a recent backup (Database → Backups). If it has none, take a `pg_dump` from a machine where the connection string stays outside this repository.
2. **Check.** Paste [`checks/rollout_status.sql`](checks/rollout_status.sql) into the SQL editor and run it. It only reads. Before you start:
   - _migration log_: if it lists versions, the project was set up with the Supabase CLI. Use `supabase db push` for the rest, or in the editor add `insert into supabase_migrations.schema_migrations(version, name) values ('<version>', '<name>');` before each `commit;` so that a later `db push` does not run the file again.
   - _codes 428–508 unused_ must be `true`. Otherwise `000700` stops. Move that data first.
   - _pg_cron available_ must be `true`. Otherwise enable pg_cron under Database → Extensions.
   - The rows for migrations that are already applied say `true`. Start with the first one that says `false`.
3. **Apply.** For each remaining file in `migrations/`, in order, paste the whole file into a new query between `begin;` and `commit;` and run it. One file per run. If a run fails, the transaction rolls back and nothing from that file remains. Stop and investigate. Do not edit the file to make it pass. `001200` is safe to run on a database that ran older copies of `000300`–`000600`. It reapplies their grants.
4. **Check again.** Run `rollout_status.sql` again. Every row must say `true`. The definer and anon rows list the functions involved if not.
5. **Smoke test.** Use a build that points at this project and two test accounts. Sign in, set a username, propose and accept a trade, send a chat message in both directions, then delete a third, unused test account in Settings.

On a new, empty project apply every migration from `000100` in the same way, then run the check.

## Verification and release

- `npm run test:db` runs the migration with PGlite and simulated Auth roles entirely in memory. It checks grants, inactive users, cross-user access, duplicate aliases, invalid location rollback and withdrawal.
- [Account integration](../.github/workflows/accounts.yml) starts a separate Supabase stack on a disposable Linux runner. It exercises Supabase Auth, PostgREST and local email on loopback with two synthetic identities. The browser test requires `LOCAL_ACCOUNTS_TEST=1` and its own build against that stack. Guest CI uses a separate build.
- Start with a dedicated empty project. Review migrations and plan a backfill before using an existing deployment. Expose only the public schema through the Data API. Require email confirmation and passwords of at least 8 characters with letters and digits (`password_requirements: letters_digits`, as on staging and production; the app also requires a symbol, see `src/password.ts`). For code mode, configure eight-digit codes with a ten-minute lifetime and include the token in both email templates. Review the sender, rate limits and allowed redirects before release.
- Only a public project URL and publishable client key belong in Expo configuration. These values are visible in bundles. Database passwords, secret keys, service-role credentials and SMTP configuration belong outside the client. A client-side validation check cannot protect secrets inlined during a build.
- To disable account access in a test release, remove the public configuration and rebuild. This leaves backend records intact. For a server shutdown, disable signups and revoke RPC access as well. Preserve data before any rollback and use reviewed forward migrations.

## Backups

[Database backup](../.github/workflows/backup.yml) runs every day at 03:00 UTC and on demand (Actions → Database backup → Run workflow). For each project it dumps roles, schema and data with the Supabase CLI, data including `auth`. It encrypts the archive with AES-256 before upload and keeps it as a workflow artifact for 30 days. The repository is private, but the archive still holds account emails and profiles, so it is never stored unencrypted.

Repository secrets, set with `gh secret set <name>` so the value never passes through a chat or a file:

- `STAGING_DB_URL`: the project's Session pooler URI (port 5432) with the database password. GitHub runners have no IPv6, so the direct connection does not work there. Use a password of letters and digits, or URL-encode it.
- `BACKUP_PASSPHRASE`: a long random phrase. Keep a copy in a password manager: without it no backup can be opened.

Production (`tradio-production`, eu-central-1) uses the `PRODUCTION_DB_URL` secret: the Session pooler URI on `aws-0-eu-central-1.pooler.supabase.com:5432`.

Restore into a new, empty project, never over a shared database:

```sh
gh run download <run id> -n tradio-staging-YYYY-MM-DD
gpg -d tradio-staging-YYYY-MM-DD.tar.gz.gpg | tar -xzf -
psql --single-transaction --variable ON_ERROR_STOP=1 \
  --file roles.sql --file schema.sql \
  --command 'SET session_replication_role = replica' --file data.sql \
  --dbname "<new project's Session pooler URI>"
```

Then record the applied migrations with `supabase migration repair --status applied <version>` and run [`checks/rollout_status.sql`](checks/rollout_status.sql) on the new project. Test a restore once a month: a backup that was never restored is untested. The privacy notice must state that backups exist and how long they are kept.

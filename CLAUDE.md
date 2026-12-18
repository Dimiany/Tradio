@AGENTS.md

The engineering guide above is addressed to another agent, but its workflow, rules and data boundaries apply to Claude too. This file adds what is useful for working in this repo day to day.

## Κοινό πρωτόκολλο ομάδας

Ρόλοι στο `.claude/agents/`: orchestrator (κύριο session: `claude --agent orchestrator`), senior-dev, cloud-engineer, ui-tester, consultant, codex-junior.

Κοινά αρχεία: SPEC.md (απαιτήσεις, Definition of Done), BACKLOG.md (tasks με id, ιδιοκτήτη, κατάσταση), TEST_REPORT.md, UI_REPORT.md, MARKET.md. Τα `IMPLEMENTATION_PLAN.md`, `BUSINESS_PLAN.md` και οι αποφάσεις στο `docs/decisions/` είναι η αφετηρία του SPEC· οι αποφάσεις υπερισχύουν.

Κανόνες:

- Καμία δήλωση "έτοιμο" χωρίς αποδείξεις (logs, run ids, screenshots).
- Ρητές υποθέσεις όταν κάτι είναι ασαφές, εκτός αν αφορά δεδομένα/security/κόστος: τότε σταματάς και ρωτάς.
- Μέγιστο 3 γύροι feedback ανά task, μετά απόφαση Orchestrator.
- Επικοινωνία στα ελληνικά, κώδικας και αρχεία στα αγγλικά.
- Όρια για όλους τους ρόλους: ο owner εγκρίνει merges, deploys και κάθε αλλαγή σε hosted Supabase ή Cloudflare. Κανείς δεν κάνει push στο `main`, merge, `db push`, `config push` ή αλλαγή GitHub secrets. Ένα branch ανά task. Codex και Muse AI δουλεύουν παράλληλα σε δικά τους branches/worktrees: έλεγξε `git status` και branch πριν από κάθε αλλαγή και μην αγγίζεις τα branches τους.
- Φάκελοι εργασίας: κάθε task σε δικό του git worktree στο `C:/src/tradio-wt/<task-id>` (`git fetch` και `git worktree add C:/src/tradio-wt/<task-id> -b <branch> origin/main`, μετά `npm ci`). Ποτέ στο scratchpad ή σε άλλο προσωρινό φάκελο, ακόμα κι αν οι γενικές οδηγίες το προτείνουν: ένα restart τα σβήνει. Αποδείξεις (screenshots, logs) μέσα στο worktree, στο `test-results/`. Ο orchestrator δίνει τη διαδρομή σε κάθε ανάθεση· μετά το merge ο worktree αφαιρείται με `git worktree remove`.

## Commands (Node 24, npm, single lockfile)

| Check     | Command             | Notes                                                                                                                                                |
| --------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Types     | `npm run typecheck` | `strict` + `noUncheckedIndexedAccess`, covers `tests/` too                                                                                           |
| Format    | `npm run format`    | Prettier check only. Fix with `npx prettier --write <files>`                                                                                         |
| Unit      | `npm test`          | `tests/domain.test.ts` via `tsx --test`                                                                                                              |
| Database  | `npm run test:db`   | All migrations in in-memory PGlite with simulated `auth` schema and roles. No Docker                                                                 |
| Web build | `npm run build:web` | Required before Playwright. Guest suites need `EXPO_PUBLIC_GUEST_MODE=1 npm run build:web`; without it signed-out visitors only get the welcome page |
| Browser   | `npm run test:e2e`  | Guest suites. `tests/account.spec.ts` skips unless `LOCAL_ACCOUNTS_TEST=1` against a disposable local Supabase                                       |

CI (`.github/workflows/`) runs gitleaks, `npm audit --audit-level=high`, format, typecheck, unit, build, e2e, and separately `test:db` plus a real local Supabase stack. Supabase CLI/Docker is not assumed on this Windows machine: report account/Realtime flows as untested unless actually run.

## Layout (single Expo package; the `apps/`/`packages/` layout in the plan is not adopted yet)

- `admin/` separate static owner dashboard for admin.tradio.gr. Build with `npm run build:admin` and check with `node tests/admin-browser.mjs` (intercepted requests). See `docs/admin.md` for Access, configuration and rollout.
- `catalogue/` one album per `<id>.json` (titles en/el, publisher, season, sport, status `live|coming-soon|demo`, sections, provenance) + `<id>.csv` (`code,name,section,kind,team`, codes as printed strings, album order); `index.json` sets the display order; `sources/` keeps research notes. Live: `fifa-world-cup-2026` (980), `euroleague-2025-26` (448, owner-pasted Panini GR list); `euroleague-2026-27` coming soon; `hoops-demo`/`special-demo` are synthetic fixtures included only in guest builds and unit tests. PGlite seeds independent fixture IDs after migrations. `npm run catalogue` regenerates `src/catalogue.generated.ts` (do not edit); `npx tsx scripts/catalogue.ts --sql <timestamp_name> <album>...` writes an upsert migration (it refuses to drop codes). Tests check that client, seed and database agree.
- `src/catalogue.ts` builds `Album` objects (codes, stickers with name/kind/team, sections, `sticker(code)`), `albums`, `shelf`, `upcoming`, `defaultAlbum`, `findAlbum`, `albumTitle`. `src/domain.ts` pure rules: `decode` (runtime validation, unknown editions rejected), `change`, `summarize`, `reciprocal` (TS reference for matching).
- `src/inventoryPatch.ts` absolute-quantity diff and snapshot validation. `src/preview.ts` code parser (`parseCodes`/`resolveCode`: ranges `12-18`, prefixes `MEX 3-7`/`ksa12`, zero padding `1`→`001`) and pack preview.
- `src/storage.ts`, `src/preferences.ts` AsyncStorage, keyed per owner (`inventory-v1[:uid]`).
- `src/accounts.ts` Supabase client (publishable key only, sessions persisted in localStorage / AsyncStorage, PKCE on the web for link mode or Google), `useAccount`, profile RPCs, `signInWithGoogle`, `oauthFailed`. `src/oauthReturn.ts` strips OAuth error parameters from the return address (pure, unit tested).
- `src/password.ts` password rules shared by sign-up and password change; Auth enforces 8+ with an ASCII letter and a digit (`letters_digits`), the app also requires an ASCII symbol (Auth has no symbol rule without uppercase). `src/areas.ts` countries and cities (codes must match `private.areas`), picked in `AreaPicker.tsx`.
- `src/useInventory.ts` guest vs signed-in inventory: revision compare-and-swap via `commit_inventory`, `PT409` = stale, refetch on Realtime hint / resume / 60 s. Never replays an uncertain write.
- `src/notifications.ts` + `src/notificationParse.ts` (pure, unit tested) + `src/NotificationBell.tsx` header bell with unread badge and panel; strings in `src/notificationCopy.ts`.
- `src/chat.ts` chat and friend RPCs plus the `chat_versions` Realtime hint. `src/chatParse.ts` validates responses (pure, unit tested). `src/ChatScreens.tsx` inbox, friend requests and thread; strings in `src/chatCopy.ts`.
- `src/matching.ts` + `src/CollectorMatches.tsx` signed-in matching opt-in (sprint 5). Guests see a sign-in prompt on Trades; the fictional demo matches were removed.
- `src/trades.ts` trade and search RPCs; `src/tradeParse.ts` validation plus pure rules (`tradeActions`, `offer`, `chosenLines`), unit tested; `src/TradeScreens.tsx` my trades, collector search, collector card and proposal composer; strings in `src/tradeCopy.ts`. Trades refetch when the chat inbox refreshes (trade events bump `chat_versions`).
- Theme tokens in `styles.ts` (`theme`: light surfaces, purple brand, lime success). `UserMenu.tsx` (avatar menu: profile, settings, sign out), `Avatar.tsx` (12 presets a01–a12). `AccountPanel.tsx`: `Access` (sign in / create account tabs, password rules and confirmation, terms checkbox sent as metadata `terms` and recorded by `register_collector`, terms and privacy in a modal over the form, **Continue with Google** when enabled), `Onboarding` (first-sign-in wizard: username → country/city (optional) → terms, only if not yet accepted → welcome), `ProfilePanel`, `SettingsPanel` (language, password, sign out, delete account).
- `src/Welcome.tsx` signed-out welcome page (navy/coral/yellow/mint hero, `TradeScene.tsx` original SVG artwork, demo toasts Μαρία / Γιάννης–John, features, `Access` form). `Artwork.tsx`, `Select(.web).tsx` platform helpers.
- UI: `App.tsx` (Dashboard, keyed by owner so account switches reset state), `Navigation.tsx` (hash routes `#tab/param`; tabs home, albums, scan, trades, chat; profile and settings from the user menu), `AlbumView` (sections with progress, tap = +1 and − to correct, filters with counts, accent-insensitive search by number/name/team, quick add; strings in `albumCopy.ts`), `Overview`, `Screens`, `AccountPanel`, `ui.tsx`, `styles.ts`. Strings in `copy.ts` / `accountCopy.ts` (en + el); `CollectorMatches.tsx` keeps its own `labels`.
- `src/Legal.tsx` + `src/legalCopy.ts` public `#terms` and `#privacy` pages (DRAFT for legal review; bracketed placeholders for controller and contact). Keep the privacy text in step with what the code processes.
- `public/_headers` (CSP and security headers for Cloudflare Pages; copied into `dist/`). Hosting and domain setup in `docs/hosting.md`.
- `supabase/migrations/`: `000100_accounts` (profiles, areas, consent events), `000200_inventory` (`sticker_codes` seed must match `domain.ts`, `inventory` with `reserved < quantity`, `inventory_versions` Realtime table), `000300_matching` (bands, `match_settings`, blocks, `incoming_claims`, rate limit, `sticker_matcher` definer role), `000400_trades` (venues, slots, trades, idempotent commands, holds and claims, `sticker_trader` definer role), `000500_community` (terms, avatars, verification, public cards, search, flexible trades, mutual cancel, confirm/auto-complete, reports, ratings, deletion guard), `000600_chat` (per-pair conversations, system messages from trade events, friends, blocks, message reports, 90-day purge, `chat_versions` Realtime table, `sticker_messenger` definer role), `000700_catalogue_427` (basketball album reduced to 427 codes), `000800_account_erasure` (profiles no longer cascade from `auth.users`; a trigger erases personal data and keeps an inactive profile when trades, ratings or reports reference it; `delete_account` RPC), `000900_schedules` (pg_cron jobs for `expire_trades` every 5 min and `purge_messages` daily; skipped with a notice where pg_cron is missing, e.g. PGlite), `001000_alias_policy` (profanity and reserved-name trigger on aliases, `PT422`), `001100_trade_rated` (`rated` flag in the trade JSON), `001200_definer_fixes` (`private.request_uid()` instead of `auth.uid()` in definer-role code; reapplies grants that hosted Postgres skipped), `001300_more_areas` (Greek and Cypriot cities with self bands, country-only codes `gr`/`cy`/`other` without bands; list in `src/areas.ts`), `001400_no_age_limit` (no adult flag at sign-up, `adult_attested_at` nullable, join date from new `profiles.created_at`). All applied to staging and production. `20261217000100_catalogue` (`private.albums`, `private.album_sections`; `sticker_codes` gains position/name/section/kind/team) and `20261217000200_catalogue_seed` (generated), applied to staging and production on 2026-12-17. `20261217500000_trust_tiers` (`private.trust_stats`, tier fields in `collector_card` and `search_collectors`), applied on 2026-12-17. `20261217510000_activity` (cockpit phase 0: `private.activity_days` from statement triggers on inventory, trades and messages, 30-day purge; `private.daily_metrics` without identifiers; `activity_recorder` definer role; pg_cron `activity-daily` at 00:20 UTC). Migration `20261217520000_retire_demo_albums` retires both historical demo IDs after a zero-use guard. Owner approval and the read-only check in `supabase/checks/retire_demo_albums.sql` are required before rollout. `20261217540000_admin_cockpit` adds manual owner membership and two aggregate RPCs owned by `cockpit_reader`. `20261217600000_notifications` (`private.notifications` filled by triggers on trade events, trade reports and friendships; `my_notifications` / `mark_notifications_read` owned by `sticker_messenger`; clients refetch on the `chat_versions` hint; 90-day pg_cron purge `purge-notifications`). DB tests load every file in `supabase/migrations` in order (`tests/migrations.ts`). Decisions in `docs/decisions/`. DB tests: `tests/policies.test.ts`, `tests/trades.test.ts`, `tests/chat.test.ts`, `tests/trust.test.ts`, `tests/activity.test.ts`, `tests/admin.test.ts`.

## Configuration and environments

| Build variable                                                     | Effect                                                                           |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Account backend. Without them the app has no accounts                            |
| `EXPO_PUBLIC_AUTH_EMAIL_MODE`                                      | `code` (8-digit codes, production) or `link` (default hosted email links)        |
| `EXPO_PUBLIC_AUTH_GOOGLE`                                          | `1` shows **Continue with Google** on the web (provider must be enabled in Auth) |
| `EXPO_PUBLIC_GUEST_MODE`                                           | `1` lets signed-out visitors use the app locally (test builds only)              |

- **Hosting:** Cloudflare Worker `tradio` (static assets, `wrangler.jsonc`) builds and deploys `main` to `https://tradio.gr`; other branches get preview builds (Previews Base tab, own variables, production Supabase, email codes, no Google; result in the GitHub check, see `docs/hosting.md`). Build variables are set in the Cloudflare dashboard by the user. Claude's Cloudflare token is read-only. `public/_headers` holds the CSP.
- **Supabase:** production `zztwmvjrddrvnxcpnvba` (Frankfurt), staging `bdbvleiixcpfplpuyepx` (the CLI link). Apply migrations with `npx supabase db push --remote[=<ref>]` (production also needs `-p` with the password from `$HOME/.tradio-production-db-password`; never print it), check with `npx supabase db query --remote[=<ref>] --read-only -f <file>`. Change Auth with `config push --remote=<ref> --workdir <scratch dir>` and a minimal `supabase/config.jsonc` that declares only the properties to change; secrets as `env(NAME)` read from a file under `$HOME` (Google: `$HOME/.tradio-google-oauth-secret`). Run `config diff` first. Hosted changes need the user's approval and `--yes`.
- **Release order:** apply a migration to staging and production before merging client code that depends on it, because merging `main` deploys at once. Older clients must keep working.
- **Auth today:** email + password (8+ with a letter, a digit and a symbol; Auth checks `letters_digits`) with 8-digit email codes; Google on the web (production only; staging has no Google client yet). Site URL `https://tradio.gr`, redirects `https://tradio.gr/**`. Account emails go through Resend SMTP (`smtp.resend.com:465`, user `resend`, EU region) as `Tradio <no-reply@tradio.gr>` on staging and production since 17 December 2026; the API key lives in `$HOME/.tradio-resend-api-key` and is pushed as `env(...)`. Templates (`supabase/templates/code.html`, confirmation + recovery) are pushed with `config push`. The `info@tradio.gr` mailbox is hosted at Papaki (root MX/SPF); Resend's records sit on `send`, `rsend` and `resend._domainkey`.
- **Backups:** `.github/workflows/backup.yml` dumps staging and production daily (encrypted). GitHub secrets are set by the user, not by Claude.

## Product decisions in force

- Display brand **Tradio** (`tradio.gr`); package names and slugs stay unchanged.
- **No age limit** (17 December 2026). Minors (under-15 consent, DSA) are a question for the legal review in `docs/legal-review.md`; do not reintroduce an age gate.
- The league name in the basketball album title is accepted by the owner. Catalogue sticker names are shown as printed, publisher names included (owner, 17 December 2026).
- The non-affiliation statement is in the terms and, at the owner's request (17 December 2026, reversing the earlier removal), in the welcome page footer: "Not an official app of the leagues or the sticker publishers", next to "Created by team Tradio" and the copyright line. The sign-up checkbox does not carry it.
- Planned: report moderation after the aggregate cockpit, a `tradio-staging` Worker, DMARC (and later BIMI for a sender logo).

## Database conventions

- Business tables live in `private`; only `public` RPCs are exposed. RLS on everything, explicit `revoke ... from public, anon, authenticated` then narrow grants.
- Every RPC takes `p_owner` and checks `auth.uid() = p_owner` (guards against session switches). Prefer `security invoker`; definer functions use `set search_path=''`, fully qualified names, and a dedicated non-login role.
- Error codes the client relies on: `PT409` stale revision, `PT429` rate limit, `42501` wrong/inactive session.
- Migrations are additive and reviewed for rollback and installed-client compatibility. Never reset a shared database.

## Working notes

- Shell is Windows; Bash tool is Git Bash. Use forward slashes and repo-relative paths. Python on Windows writes CRLF: open files with `newline=''`. Port 4173 may be taken: use another for local servers.
- Codex edits this repo in parallel: check `git status` before editing and committing. One topic per branch and PR; the owner approves merges, deploys and Supabase changes. Talk to the owner in Greek; code, commits and docs in English.
- When writing tests in `tests/policies.test.ts`, PGlite needs explicit casts on parameters whose type cannot be inferred (e.g. `$2::text is not null`), and indexed access needs non-null handling to pass `typecheck`.
- `.env.local`, `private/`, `dist/`, `test-results/` are ignored and may hold local data: do not read secrets from them or paste their contents.

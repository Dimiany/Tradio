@AGENTS.md

The engineering guide above is addressed to another agent, but its workflow, rules and data boundaries apply to Claude too. This file adds what is useful for working in this repo day to day.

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

- `src/domain.ts` pure rules: synthetic album catalogue (`hoops-demo` 1–427, `special-demo` with `001`/`1`/`A1`…), `decode` (runtime validation), `change`, `summarize`, `reciprocal` (TS reference for matching).
- `src/inventoryPatch.ts` absolute-quantity diff and snapshot validation. `src/preview.ts` pack parser and fictional guest suggestions.
- `src/storage.ts`, `src/preferences.ts` AsyncStorage, keyed per owner (`inventory-v1[:uid]`).
- `src/accounts.ts` Supabase client (publishable key only, sessions persisted in localStorage / AsyncStorage, PKCE for web link mode), `useAccount`, profile RPCs.
- `src/useInventory.ts` guest vs signed-in inventory: revision compare-and-swap via `commit_inventory`, `PT409` = stale, refetch on Realtime hint / resume / 60 s. Never replays an uncertain write.
- `src/chat.ts` chat and friend RPCs plus the `chat_versions` Realtime hint. `src/chatParse.ts` validates responses (pure, unit tested). `src/ChatScreens.tsx` inbox, friend requests and thread; strings in `src/chatCopy.ts`.
- `src/paging.ts` album page links. `src/Overlay.web.tsx` portals the album page-turn arrows to `document.body`.
- `src/matching.ts` + `src/CollectorMatches.tsx` signed-in matching opt-in (sprint 5). Guests see a sign-in prompt on Trades; the fictional demo matches were removed.
- `src/trades.ts` trade and search RPCs; `src/tradeParse.ts` validation plus pure rules (`tradeActions`, `offer`, `chosenLines`), unit tested; `src/TradeScreens.tsx` my trades, collector search, collector card and proposal composer; strings in `src/tradeCopy.ts`. Trades refetch when the chat inbox refreshes (trade events bump `chat_versions`).
- Theme tokens in `styles.ts` (`theme`: light surfaces, purple brand, lime success). `UserMenu.tsx` (avatar menu: profile, settings, sign out), `Avatar.tsx` (12 presets a01–a12). `AccountPanel.tsx`: `Access` (sign in), `Onboarding` (username + terms at first sign-in), `ProfilePanel`, `SettingsPanel` (language, password, sign out, delete account).
- UI: `App.tsx` (Dashboard, keyed by owner so account switches reset state), `Navigation.tsx` (hash routes `#tab/param`; tabs home, albums, scan, trades, chat; profile and settings from the user menu), `AlbumGrid`, `Overview`, `Screens`, `AccountPanel`, `ui.tsx`, `styles.ts`. Strings in `copy.ts` / `accountCopy.ts` (en + el); `CollectorMatches.tsx` keeps its own `labels`.
- `src/Legal.tsx` + `src/legalCopy.ts` public `#terms` and `#privacy` pages (DRAFT for legal review; bracketed placeholders for controller and contact). Keep the privacy text in step with what the code processes.
- `public/_headers` (CSP and security headers for Cloudflare Pages; copied into `dist/`). Hosting and domain setup in `docs/hosting.md`.
- `supabase/migrations/`: `000100_accounts` (profiles, areas, consent events), `000200_inventory` (`sticker_codes` seed must match `domain.ts`, `inventory` with `reserved < quantity`, `inventory_versions` Realtime table), `000300_matching` (bands, `match_settings`, blocks, `incoming_claims`, rate limit, `sticker_matcher` definer role), `000400_trades` (venues, slots, trades, idempotent commands, holds and claims, `sticker_trader` definer role), `000500_community` (terms, avatars, verification, public cards, search, flexible trades, mutual cancel, confirm/auto-complete, reports, ratings, deletion guard), `000600_chat` (per-pair conversations, system messages from trade events, friends, blocks, message reports, 90-day purge, `chat_versions` Realtime table, `sticker_messenger` definer role), `000700_catalogue_427` (basketball album reduced to 427 codes), `000800_account_erasure` (profiles no longer cascade from `auth.users`; a trigger erases personal data and keeps an inactive profile when trades, ratings or reports reference it; `delete_account` RPC), `000900_schedules` (pg_cron jobs for `expire_trades` every 5 min and `purge_messages` daily; skipped with a notice where pg_cron is missing, e.g. PGlite), `001000_alias_policy` (profanity and reserved-name trigger on aliases, `PT422`), `001100_trade_rated` (`rated` flag in the trade JSON), `001200_definer_fixes` (`private.request_uid()` instead of `auth.uid()` in definer-role code; reapplies grants that hosted Postgres skipped), `001300_more_areas` (Greek and Cypriot cities with self bands, country-only codes `gr`/`cy`/`other` without bands; list in `src/areas.ts`), `001400_no_age_limit` (no adult flag at sign-up, `adult_attested_at` nullable, join date from new `profiles.created_at`). Decisions in `docs/decisions/`. DB tests: `tests/policies.test.ts`, `tests/trades.test.ts`, `tests/chat.test.ts`.

## Database conventions

- Business tables live in `private`; only `public` RPCs are exposed. RLS on everything, explicit `revoke ... from public, anon, authenticated` then narrow grants.
- Every RPC takes `p_owner` and checks `auth.uid() = p_owner` (guards against session switches). Prefer `security invoker`; definer functions use `set search_path=''`, fully qualified names, and a dedicated non-login role.
- Error codes the client relies on: `PT409` stale revision, `PT429` rate limit, `42501` wrong/inactive session.
- Migrations are additive and reviewed for rollback and installed-client compatibility. Never reset a shared database.

## Working notes

- Shell is Windows; Bash tool is Git Bash. Use forward slashes and repo-relative paths.
- When writing tests in `tests/policies.test.ts`, PGlite needs explicit casts on parameters whose type cannot be inferred (e.g. `$2::text is not null`), and indexed access needs non-null handling to pass `typecheck`.
- `.env.local`, `private/`, `dist/`, `test-results/` are ignored and may hold local data: do not read secrets from them or paste their contents.

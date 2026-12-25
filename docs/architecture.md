# Architecture

The map. Rules are in [AGENTS.md](../AGENTS.md), product rules in [behaviour.md](behaviour.md). Update this page when the structure changes, not for every new file: names follow the patterns below.

```
 Browser / phone (Expo, React Native for web)            Supabase (Frankfurt)
 ┌─────────────────────────────────────────────┐        ┌───────────────────────────────┐
 │ screens ─ hooks ─ RPC modules ─ parsers     │  RPC   │ public: RPCs + 2 hint tables  │
 │    │                    │          │        │ ─────► │ private: tables, RLS, roles   │
 │  copy (en/el)        storage    pure rules  │ ◄───── │ auth, pg_cron, Realtime       │
 └─────────────────────────────────────────────┘  hint  └───────────────────────────────┘
 Site: Cloudflare Worker `tradio` (dist/ + SEO pages)    Admin: Worker `tradio-admin`
```

## Client (`src/`)

One feature is a set of files with the same stem: `trades.ts` (RPC), `tradeParse.ts` (parser), `tradeCopy.ts` (text), `TradeScreens.tsx` (screens).

| Layer | Pattern | Start here |
| --- | --- | --- |
| Pure rules | lower-case `.ts` | `domain.ts` (stock, modes, search folding), `preview.ts` (typed codes such as `12-18`, `MEX 3-7`), `catalogue.ts` |
| Parsers | `*Parse.ts` | `tradeParse.ts` also holds the pure trade rules |
| RPC modules | lower-case `.ts` that call `accounts.rpc` | `accounts.ts` (client, sessions, `rpc`, `errorCode`, `watchVersions`) |
| Storage | | `storage.ts` (collection per owner), `preferences.ts` |
| Hooks | `use*.ts` | `useInventory.ts` |
| Screens | upper-case `.tsx` | `App.tsx` (dashboard, keyed by owner), `Navigation.tsx` (routes), `Welcome.tsx` (signed-out page, parts in `Welcome*.tsx`), `Access.tsx`, `Onboarding.tsx`, `ProfilePanel.tsx`, `SettingsPanel.tsx` |
| Components, styles | | `ui.tsx`, `paper.tsx`, `styles.ts` (tokens, owned by Codex) |
| Text | `*Copy.ts` | `copy.ts` |

Routes are hashes (`#tab/param`). The path carries the language: `/` Greek, `/en/` English. Guest use exists only in builds with `EXPO_PUBLIC_GUEST_MODE=1`.

### Flows that are easy to break

- **Collection.** `useInventory` keeps one write in flight. Taps made meanwhile queue, go out in the next write, and are dropped after `PT409` or an uncertain result. Whole-list writes (bulk entry, simple lists, undo) are refused while a write is pending. It refetches on the `inventory_versions` hint, on resume and every 60 s.
- **Followed albums.** `albumFollows.ts` syncs deltas under its own revision and retries up to three times on `PT409`.
- **Chat, trades, bell.** All three refetch on the single `chat_versions` hint.
- **Web Push.** `push.ts` opts a device in; the minute job `push-deliveries` calls the Edge Function of the same name. The build embeds `pushCopy.ts` and the shared parser in the service worker.
- **Sticker watch.** Inventory triggers queue spare increases; a job checks stock, needs, claims, blocks and country, then writes `spare_available`. Both bell RPCs return these only with `p_watches=true`, so older clients do not see them.
- **Collector assistant.** `CollectorAgentPanel.tsx` and `useCollectorAgent.ts` call the Edge Function `collector-agent`, which returns steps and never writes. `collectorAgentEdit.ts` saves a confirmed proposal through `commit_collection`. Model calls are reserved by the Worker `workers/collector-agent-budget`. See [its README](../supabase/functions/collector-agent/README.md).

## Database (`supabase/`)

Each area of functions is owned by one non-login role:

| Role | Owns |
| --- | --- |
| `owner_access` | Profile reads and saves, inventory snapshots |
| `collection_writer`, `album_follower` | `commit_collection`; `album_follows` |
| `sticker_matcher` | Opt-in matching for clients before 26 December 2026, match blocks |
| `sticker_trader` | Trades, search, cards, reports, ratings, expiry |
| `sticker_messenger` | Chat, follows, blocks, message reports, notifications, purges |
| `sticker_watcher`, `push_agent` | Sticker watches; push subscriptions and deliveries |
| `album_spares_reader` | `album_spares` (anon) |
| `request_agent` | Support requests and files, contact form |
| `activity_recorder`, `cockpit_reader` | Daily activity (30 days); `admin_*` RPCs |
| `collector_agent_reader` | `collector_agent_catalogue` |

Exceptions: functions that touch `auth.users` (`register_collector`, `sync_verification`, `erase_collector`, `delete_account`, the deletion guard, `check_alias`) stay with the migration role, and `private.apply_inventory` predates the pattern.

Scheduled jobs (pg_cron, absent in PGlite): `push-deliveries` every minute; `expire-trades` and `sticker-watch` every 5 minutes; `activity-daily` 00:20, `purge-messages` 03:15, `purge-notifications` 03:45 UTC.

## Catalogue

`catalogue/<id>.json` holds titles, sections, status and provenance; `<id>.csv` holds `code,name,section,kind,team` in album order, codes as printed strings; `index.json` sets the order. `scripts/catalogue.ts` validates them, generates `src/catalogue.generated.ts` and writes upsert migrations. Live: `fifa-world-cup-2026` (980), `euroleague-2025-26` (448), `euroleague-2026-27` (468 + 40 Extra). `hoops-demo` and `special-demo` are guest and test fixtures.

## Build

`npm run build:web` exports to `dist/`; `scripts/seo.mjs` adds about 4,100 static pages and the sitemap, and `scripts/pwa.mjs` the manifest, service worker registration and beacon.

## Tests

| Where | What |
| --- | --- |
| `tests/*.test.ts` in `npm test` | Pure rules and parsers |
| `tests/*.test.ts` in `npm run test:db` | Every migration in in-memory PGlite. `database(t)` in `tests/database.ts` migrates once per file and gives each test a copy. Fixture albums: `fixture-hoops`, `fixture-special` |
| `tests/*.spec.ts` | Playwright against `dist/`, without `_headers`, so the CSP is not exercised. Account specs skip unless `LOCAL_ACCOUNTS_TEST=1` |
| `tests/admin-browser.mjs` | Admin site with every request intercepted |

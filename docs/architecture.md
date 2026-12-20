# Architecture

How Tradio is built, as of 20 December 2026. The rules are in [AGENTS.md](../AGENTS.md); this page is the map. Update it in the pull request that changes the structure.

```
 Browser / phone (Expo, React Native for web)            Supabase (Frankfurt)
 ┌─────────────────────────────────────────────┐        ┌───────────────────────────────┐
 │ screens ─ hooks ─ RPC modules ─ parsers     │  RPC   │ public: RPCs + 2 hint tables  │
 │    │                    │          │        │ ─────► │ private: tables, RLS, roles   │
 │  copy (en/el)        storage    pure rules  │ ◄───── │ auth, pg_cron, Realtime        │
 └─────────────────────────────────────────────┘  hint  └───────────────────────────────┘
 Static site: Cloudflare Worker `tradio` (dist/ + SEO pages)   Admin: Worker `tradio-admin`
```

## Client (`src/`)

One Expo package. Web navigation uses hash routes (`#tab/param`). The language lives in the path: `/` is Greek, `/en/` is English.

| Layer                 | Files                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pure rules            | `domain.ts` (stock, collection modes, matching reference, search folding), `catalogue.ts` (albums from `catalogue.generated.ts`), `preview.ts` (code parser: ranges `12-18`, prefixes `MEX 3-7`, padding), `stickerSearch.ts`, `inventoryPatch.ts`, `followed.ts`, `albumPages.ts`, `quickMatches.ts`, `password.ts`, `areas.ts`, `shareList.ts`, `oauthReturn.ts`, `notificationLayout.ts`, `homeMetadata.ts`, `covers.ts`         |
| Response parsers      | `chatParse.ts`, `tradeParse.ts` (also the pure trade rules `tradeActions`, `offer`, `chosenLines`), `trustParse.ts`, `notificationParse.ts`, `requestParse.ts`                                                                                                                                                                                                                                                                      |
| RPC modules           | `accounts.ts` (Supabase client, sessions, Google, profile RPCs, `watchVersions`, `errorCode`), `chat.ts`, `trades.ts`, `matching.ts`, `notifications.ts`, `requests.ts`, `albumFollows.ts`, `publicStats.ts`, `googleIdentity.ts`                                                                                                                                                                                                   |
| Storage               | `storage.ts` (collection per owner key), `preferences.ts` (language and view state, synced across tabs)                                                                                                                                                                                                                                                                                                                             |
| Hooks                 | `useInventory.ts` (guest or signed-in collection), `useAlbumSwipe.ts`                                                                                                                                                                                                                                                                                                                                                               |
| Screens               | `App.tsx` (dashboard, keyed by owner so an account switch resets state), `Navigation.tsx`, `Welcome.tsx`, `Overview.tsx`, `AlbumView.tsx`, `SearchScreen.tsx`, `SimpleListScreen.tsx`, `CollectorMatches.tsx`, `TradeScreens.tsx`, `ChatScreens.tsx`, `NotificationBell.tsx`, `AccountPanel.tsx` (access, onboarding, profile, settings), `RequestScreens.tsx` (contact, support), `Legal.tsx`, `UserMenu.tsx`, `CookieOptions.tsx` |
| Components and styles | `ui.tsx`, `paper.tsx`, `PackScene.tsx`, `Avatar.tsx`, `AreaPicker.tsx`, `Select(.web).tsx`, `ShareListButton.tsx`, `styles.ts` (theme tokens; owned by Codex)                                                                                                                                                                                                                                                                       |
| Copy                  | `copy.ts`, `accountCopy.ts`, `albumCopy.ts`, `chatCopy.ts`, `legalCopy.ts`, `notificationCopy.ts`, `requestCopy.ts`, `searchCopy.ts`, `simpleCopy.ts`, `tradeCopy.ts`, each with `en` and `el`                                                                                                                                                                                                                                      |
| Platform side effects | `languageAddress.ts`, `iphoneViewport.ts`, `viewportReset.ts`, `pullToRefresh.ts`                                                                                                                                                                                                                                                                                                                                                   |

Routes (`Navigation.tsx`): tabs `home`, `albums`, `search`, `trades`, `chat`; pages `login`, `signup`, `profile`, `settings`, `support`, `contact`, `terms`, `privacy`. Old `#scan` links open `#search`.

### Data flows

- **Collection.** `useInventory` keeps a guest collection in AsyncStorage, or a signed-in one on the server. A stock edit calls `commit_inventory`. A change of collection mode (full, duplicates only, missing only) or of the missing list calls `commit_collection`. Both are a revision compare-and-swap; `PT409` means stale, and the client refetches. Refetch triggers: the `inventory_versions` hint, app resume, and every 60 s.
- **Shelf** (followed albums). `albumFollows.ts` syncs add/remove deltas under its own revision. It retries up to three times on `PT409`.
- **Web Push.** [Owner decision pending](decisions/2026-12-20-web-push.md). Settings calls `push.ts` to opt in on this device. The `push_agent` role owns subscription and delivery RPCs. The minute job `push-deliveries` calls the Edge sender. The build embeds `pushCopy.ts` translations and the shared parser into the worker. Database tests live in `chat.test.ts` with a two-session check in `supabase-local.mjs`.
- **Chat, trades, notifications.** `chat_versions` is the single hint for all three. Trade and friendship events bump it, and the inbox, trades and the bell refetch.
- **Public pages.** Signed-out visitors see `Welcome`, whose spares list comes from `album_spares` (anonymous counts). Guest use of the app exists only in builds with `EXPO_PUBLIC_GUEST_MODE=1`.

## Database (`supabase/`)

- **Schemas.** `private` holds every business table, with RLS. `public` holds RPCs and two Realtime tables, `inventory_versions` and `chat_versions` (one counter per user, readable by its owner). The API exposes `public` only.
- **Definer roles.** All are non-login roles, each owning the functions of one area:

  | Role                  | Owns                                                                                                         |
  | --------------------- | ------------------------------------------------------------------------------------------------------------ |
  | `sticker_matcher`     | opt-in matching, match blocks                                                                                |
  | `sticker_trader`      | trades, collector search and cards, reports, ratings, expiry                                                 |
  | `sticker_messenger`   | chat, friends, blocks, message reports, notifications, purges                                                |
  | `collection_writer`   | `commit_collection`                                                                                          |
  | `album_follower`      | `album_follows`                                                                                              |
  | `album_spares_reader` | `album_spares` (anon)                                                                                        |
  | `request_agent`       | support requests and attached files (`private.support_files`), contact form, request handling in the cockpit |
  | `activity_recorder`   | daily activity rows (30-day retention)                                                                       |
  | `cockpit_reader`      | `admin_metrics`, `admin_totals` (owner rows in `private.admin_roles`)                                        |

  Functions that must touch `auth.users` stay owned by the migration role: `register_collector`, `sync_verification`, `erase_collector`, `delete_account`, the deletion guard and `check_alias`. `private.apply_inventory` predates the role pattern.

- **Scheduled jobs** (pg_cron; skipped with a notice where it is missing, as in PGlite):
  - `expire-trades`, every 5 min;
  - `purge-messages`, 03:15 UTC;
  - `purge-notifications`, 03:45 UTC;
  - `activity-daily`, 00:20 UTC.
- **Migrations by area.** The folder is the authoritative list.
  - Accounts and profiles: `000100`, `000500`, `000800` (deletion by anonymisation), `001000` (alias policy, `PT422`), `001400` (no age limit).
  - Areas: `001300`, `…550000_greek_cities`, `…570000_european_areas`.
  - Inventory and modes: `000200`, `…19180000_simple_collection_modes`, `…19210000_album_follows` (+ grants fix).
  - Matching, trades, trust: `000300`, `000400`, `000500`, `001100`, `001200` (definer fixes, `request_uid`), `…500000_trust_tiers`.
  - Chat and notifications: `000600`, `…600000_notifications`.
  - Catalogue: `…17000100_catalogue`, then generated upserts per album change.
  - Operations: `000900` (schedules), `…510000_activity`, `…540000_admin_cockpit`, `…580000_requests` (+ hardening, `…20120000_support_files`), `…590000_public_spares` (+ `_any`), `…520000_retire_demo_albums`.
- **Checks.** Read-only SQL in `supabase/checks/`. Run the matching file before or after applying a migration.
- **Tests.** `tests/migrations.ts` loads every migration in order, adds a Storage stub and seeds the demo albums as live fixtures (`fixture-hoops`, `fixture-special`).

  | File               | Covers                                                                     |
  | ------------------ | -------------------------------------------------------------------------- |
  | `policies.test.ts` | isolation, areas, matching, alias policy, catalogue parity, modes, follows |
  | `trades.test.ts`   | trades, search, cards                                                      |
  | `chat.test.ts`     | chat, friends, notifications                                               |
  | `trust.test.ts`    | trust tiers                                                                |
  | `activity.test.ts` | activity metrics                                                           |
  | `admin.test.ts`    | admin cockpit                                                              |
  | `requests.test.ts` | support requests and contact                                               |

## Catalogue

`catalogue/<id>.json` holds titles (en, el), publisher, season, sport, status, sections and provenance. `catalogue/<id>.csv` holds `code,name,section,kind,team` in album order, with codes kept as printed strings. `index.json` sets the display order.

`scripts/catalogue.ts` validates the files and generates `src/catalogue.generated.ts`, which loads demo albums only in guest builds. With `--sql` it writes an upsert migration that refuses to drop codes and refuses to overwrite an existing file. Tests check that client, seed and database agree.

| Album                 | Status | Codes                            |
| --------------------- | ------ | -------------------------------- |
| `fifa-world-cup-2026` | live   | 980                              |
| `euroleague-2025-26`  | live   | 448                              |
| `euroleague-2026-27`  | live   | 508 (468 + 40 Extra, S/SR codes) |
| `hoops-demo`          | demo   | guest and test fixture only      |
| `special-demo`        | demo   | guest and test fixture only      |

## Build and deploy

- `npm run build:web` runs `expo export` to `dist/` and copies `public/` (`_headers` with the CSP, fonts, service worker).
  - `scripts/seo.mjs` then writes the static pages: el and en home, legal, albums, sections, stickers, guides, `sitemap.xml` and `404.html`. It fails above 12,000 files.
  - `scripts/pwa.mjs` adds the manifest, icons, service worker registration, the language redirect and the Cloudflare beacon. The last two are skipped in guest builds.
- Cloudflare Workers Builds deploys `main` to `tradio` and builds previews for other branches. The admin site (`admin/`) builds with `npm run build:admin` into its own Worker, behind Cloudflare Access.
- `tests/serve.mjs` serves `dist/` for Playwright without `_headers`, so e2e runs do not exercise the CSP.

## Known deviations

These break the rules in AGENTS.md today. Fix one when you touch the code around it. Do not copy the pattern.

- **Three early RPCs take no `p_owner`:** `collector_profile`, `save_collector_profile` and `inventory_snapshot` (invoker, scoped by RLS; the snapshot returns `owner`, which the client compares). New RPCs always take `p_owner`.
- **`useInventory.ts` calls RPCs inline.** It has no `inventory.ts` module.
- **Screens read storage directly:** `AccountPanel.tsx` (`readLibrary`).
- **Validation outside a parse module:** `matching.ts`, `accounts.ts` (`remoteProfile`), `albumFollows.ts`. `publicStats.ts` mixes pure helpers with a network call.
- **The RPC timeout wrapper is copied four times** (`chat.ts`, `trades.ts`, `notifications.ts`, `matching.ts`). `requests.ts`, `accounts.ts` and `publicStats.ts` have no timeout.
- **Error codes are read inline** instead of with `errorCode()`: `CollectorMatches.tsx`, `useInventory.ts`.
- **Strings outside `*Copy.ts`:** `CollectorMatches.tsx` (`labels`), `CookieOptions.tsx`, `ShareListButton.tsx`, `ChatScreens.tsx` (one line), `AccountPanel.tsx` (legal link phrases).
- **Dead code:** `src/Artwork.tsx`, `src/react-dom.d.ts`, `saveLibrary` (`storage.ts`) and `ExtraCodeBadge` (`paper.tsx`) are imported nowhere.
- **SQL leftovers from before `request_uid`:**
  - policy `chat_block` uses `auth.uid()`;
  - `000300`, `000400` and `000600` still grant their roles `usage` on schema `auth`.
- **`supabase/checks/rollout_status.sql` is out of date:**
  - it has rows only up to `001200`;
  - it checks only the `sticker_*` roles;
  - its "no function for anon" row now fails by design (`album_spares`, `submit_contact`).
- **`accounts.yml` path list misses RPC callers:** `albumFollows.ts`, `quickMatches.ts`, `SearchScreen.tsx`, `CookieOptions.tsx`, `googleIdentity.ts`, `admin/**` and `public/_headers`.
- **`Permissions-Policy` still allows `camera=(self)`,** although the app has no camera code.

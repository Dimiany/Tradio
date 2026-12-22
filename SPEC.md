# Tradio | Product specification

22 December 2026 · Owner: project owner · Sources: [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md), [BUSINESS_PLAN.md](BUSINESS_PLAN.md), [docs/decisions/](docs/decisions/) (decisions override the plans), [AGENTS.md](AGENTS.md) (engineering rules). Tasks live in [BACKLOG.md](BACKLOG.md).

## 1. Vision

Tradio is the fastest way for a sticker collector to go from a pile of duplicates to a completed album through **nearby, reciprocal, reserved swaps**. It wins on three things competitors (LastSticker, Stickers/stckrs, group chats) do not combine: live local matching ranked by what both sides can actually give, reservations that make stock trustworthy, and a handover flow that ends with both collections updated by themselves.

North star: **completed trades per 100 weekly active collectors**.

## 2. Users

| Segment                                 | Job to be done                                              | What makes them return                               |
| --------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------- |
| Weekly traders near a shop or fan group | Keep one up-to-date have/need list instead of several chats | Reserved copies disappear from available stock       |
| Parents managing a family album         | Sort packs quickly, arrange safe exchanges                  | Fast entry, staffed venues, clear safety guidance    |
| Collectors down to their last gaps      | Find the few people who hold the missing numbers            | Specific reciprocal offers with an approximate band  |
| Shop owners and organizers              | Predictable swap days and introductions                     | Aggregate turnout and completion counts (later plan) |
| Operator (owner) and moderator          | Run the pilot safely, see if it works                       | Aggregate cockpit, report moderation                 |

There is no age limit (decision 2026-12-17). Many collectors are minors. Their safety duties are open in [docs/legal-review.md](docs/legal-review.md) and gate the invitation of external testers.

## 3. Core use cases

Implementation is assessed against [main at b1bc9f5](https://github.com/Dimiany/Tradio/commit/b1bc9f5). Device and hosted checks are tracked in the [pilot backlog](BACKLOG.md).

| ID    | Use case                                                                                                     | Status on main, 22 Dec 2026                            |
| ----- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| UC-1  | Sign up with email + password (8-digit code) or Google on the web, pick a username, accept terms             | Shipped                                       |
| UC-2 | Choose a full album, duplicates-only or missing-only list. Enter codes directly from Home or My Albums and search separately. | Implemented. Manual entry, no camera. [List semantics](docs/decisions/2026-12-19-simple-collection-modes.md) |
| UC-3 | Paste codes, ranges and quantities. Check the preview, save and undo. Share missing stickers or duplicates as text. | Implemented in [list entry](src/SimpleListScreen.tsx), [pack entry](src/SearchScreen.tsx) and [sharing](src/ShareListButton.tsx). Cross-mode tests remain in M-05 |
| UC-4 | Opt in to matching with an optional country or city. Rank mutual matches first and allow one-way offers. | Implemented. Unlisted codes in simple lists are unknown |
| UC-5  | Open a collector card, compose a proposal with several copies and unequal totals                             | Shipped                                       |
| UC-6  | Accept (reserves stock), mutual cancel, confirm, auto-complete after ten days, report any time               | Shipped                                       |
| UC-7  | Chat per pair, friends, blocks, message reports, 90-day retention                                            | Shipped                                       |
| UC-8 | Receive in-app notices and opt in to generic trade notifications per device | In-app notices implemented. [Web Push](docs/decisions/2026-12-20-web-push.md) needs delivery verification. Email notifications remain in draft PR #91 |
| UC-9 | View activity tier, ratings and completed trades | Displayed in [search results and collector cards](src/TradeScreens.tsx). Review wording and accessibility in S-08 |
| UC-10 | Delete account (anonymized when history exists)                                                              | Shipped                                       |
| UC-11 | Monitor aggregate activity and open report counts | [Phase B](docs/admin.md) implemented. Pilot metrics and moderation remain open |
| UC-12 | Moderator resolves trade and message reports                                                                 | Not built (operator uses the database) (M-02) |
| UC-13 | Export my data                                                                                               | Not built (M-06)                              |
| UC-14 | Scan a sticker with the phone camera | Deferred (W-05). The central tab opens Search. Legacy scan links open Search too |
| UC-15 | Return from a signed-in page to its previous screen, including a direct-link fallback | Implemented in [navigation](src/Navigation.tsx) and [dashboard](src/App.tsx). Home is the root |
| UC-16 | Contact support, report a problem or request an album and check request status | [Forms and request history](src/RequestScreens.tsx) implemented. See M-15 for remaining support work |

## 4. Measurable criteria

### Pilot outcomes (business plan go/no-go, mature cohorts of ≥ 50 eligible users, two consecutive passing weeks)

| Metric                                                                 | Target                                                   |
| ---------------------------------------------------------------------- | -------------------------------------------------------- |
| Newly activated discoverable users with a reciprocal match within 48 h | ≥ 60%                                                    |
| Activated users completing a trade within 7 days                       | ≥ 30%                                                    |
| Return in days 22–28                                                   | ≥ 25%                                                    |
| Week-4 totals                                                          | 120 sign-ups, 60 activations, 15 unique completed trades |
| Median time from opening a list to an agreed swap, vs. current method  | Halved, corrections not increased                        |
| No-shows or stale stock among accepted trades                          | < 20%                                                    |
| Unresolved serious safety reports                                      | 0 (else pause)                                           |

Activation = at least 20 distinct owned codes and one spare. Every metric must be computable from the cockpit as aggregates (M-03).

### Product quality

| Area          | Target                                                                                                                            |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Sync latency  | p95 < 2 s own inventory and trade status; < 8 s new partner suggestions (healthy network)                                         |
| Matching      | p95 < 500 ms at 250 owned rows per user with a dense hotspot, measured with `EXPLAIN (ANALYZE, BUFFERS)` on staging               |
| Web           | Lighthouse mobile ≥ 90 performance, ≥ 95 accessibility on welcome, album and trades; LCP < 2.5 s on 4G                            |
| Correctness   | Copies per code conserved across every trade; racing accepts never consume one spare twice (DB tests)                             |
| Access        | Third-account and anonymous negative tests for every RPC and Realtime topic                                                       |
| Accessibility | Greek and English, 320 px phones to desktop, keyboard and visible focus, screen-reader labels, text + colour for state, 200% text |
| Operations    | Nightly encrypted backups and a documented restore rehearsal with ≤ 24 h data loss, ≤ 4 h restore                                      |
| Cost          | ≤ $30/month infrastructure up to 1k MAU                                                                                           |

## 5. Constraints in force (from decisions and owner)

- Postgres is the authority: business tables in `private`, only `public` RPCs, RLS everywhere, each signed-in client RPC checks `p_owner` against the session (details in [AGENTS.md](AGENTS.md#database-rules)).
- **Visitors and search engines see no collector, inventory or alias** (community decision). Public pages may show catalogue facts and anonymous spare counts. Public contact accepts messages.
- No age gate. Area is a country or a city from a fixed list, with consent; no GPS.
- Trades: several copies per code, unequal totals, 24 h proposals, 10-day accepted window, mutual cancel, report any time pauses auto-completion, 3 proposals/day, 10 pending.
- Chat text only; Realtime carries only counters; clients refetch.
- Account deletion anonymizes when history exists.
- Brand Tradio; slugs unchanged; non-affiliation in terms and welcome footer; sticker names as printed.
- Visual design by Codex with owner approval ([docs/design-guide.md](docs/design-guide.md)); original artwork only.
- Third-party scripts limited to Google Identity (after cookie consent) and the Cloudflare Web Analytics beacon; strict CSP in `public/_headers`; secrets never in Git or bundles.
- Release order: migration on staging and production before merging client code that needs it; older clients keep working.
- Owner approves every merge, deploy and hosted Supabase/Cloudflare change.

## 6. Definition of Done (per task)

1. Acceptance test stated in the task and demonstrated (logs, run ids, screenshots).
2. One branch per task from current `origin/main`; PR open with a summary of the diff.
3. The checks for the kind of change pass (table in [AGENTS.md](AGENTS.md#change-workflow)): CI on the PR, or the same commands run locally when Actions has no minutes, plus the Cloudflare preview build.
4. New logic has tests: pure rules in `tests/domain.test.ts`, database behaviour in PGlite tests including a third account and anon, journeys in Playwright.
5. Strings in English and Greek; no hardcoded user-facing text.
6. If screens changed: screenshots at 390 px and 1280 px in Greek and English, with focus and contrast checked against the accessibility rules in AGENTS.md.
7. If the database changed: additive migration, grants reviewed, rollback note, older-client compatibility, applied to staging and production by the owner **before** merge.
8. Privacy notice, [docs/architecture.md](docs/architecture.md) and decisions updated when behaviour, structure or data processing changes.
9. Untested platforms stated (native, hosted Realtime, real email).

A **milestone** is accepted only with passing checks and the owner's approval of the screenshots.

## 7. Non-goals (this season)

- Payments, valuations, marketplace, shipping, sponsored ranking.
- Exposing collectors or inventories to visitors or search engines.
- GPS, maps, exact addresses.
- Sticker images, logos or publisher artwork; training on art.
- Cloud OCR or image retrieval; camera scanning before a physical-device test passes.
- SMS verification, Firebase, an application server, an external search engine.
- Chat attachments, typing indicators, read receipts for the other side.
- An age gate (decided against); youth-specific features before the legal review.
- Native store releases before the web pilot passes its go/no-go.

## 8. Open questions (owner)

- Legal review outcomes (controller, minors, DSA, retention, automatic ratings). External testers stay blocked until done.
- Pilot catalogue verification for Euroleague 2026-27 remains open under [M-07](BACKLOG.md#must-pilot-cannot-run-without-it).
- Venues and swap-day slots: the `venues`/`slots` tables exist but meetings are arranged in chat. Revive slots only if handovers fail.

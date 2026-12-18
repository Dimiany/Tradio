# Tradio | Product specification

18 December 2026 · Owner: Orchestrator · Sources: [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md), [BUSINESS_PLAN.md](BUSINESS_PLAN.md), [docs/decisions/](docs/decisions/) (decisions override the plans), [CLAUDE.md](CLAUDE.md). Tasks live in [BACKLOG.md](BACKLOG.md).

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

| ID    | Use case                                                                                                     | Status 18 Dec 2026                            |
| ----- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| UC-1  | Sign up with email + password (8-digit code) or Google on the web, pick a username, accept terms             | Shipped                                       |
| UC-2  | Choose albums and record a collection: tap +1/−, quick add, ranges and prefixes (`MEX 3-7`), search          | Shipped (manual entry, no camera)             |
| UC-3  | Paste or import a have/need list from another tool or a chat                                                 | Not built (BACKLOG M-05)                      |
| UC-4  | Opt in to matching with an optional country/city; see ranked partners (reciprocal count, gaps, rating, band) | Shipped                                       |
| UC-5  | Open a collector card, compose a proposal with several copies and unequal totals                             | Shipped                                       |
| UC-6  | Accept (reserves stock), mutual cancel, confirm, auto-complete after ten days, report any time               | Shipped                                       |
| UC-7  | Chat per pair, friends, blocks, message reports, 90-day retention                                            | Shipped                                       |
| UC-8  | In-app notifications for trade events and friendships                                                        | Shipped (no push, no email)                   |
| UC-9  | Trust tier and ratings on collector cards                                                                    | Server shipped; UI to verify (BACKLOG S-08)   |
| UC-10 | Delete account (anonymized when history exists)                                                              | Shipped                                       |
| UC-11 | Owner sees aggregate cockpit at admin.tradio.gr                                                              | Phase 0 built; funnel and moderation pending  |
| UC-12 | Moderator resolves trade and message reports                                                                 | Not built (operator uses the database) (M-02) |
| UC-13 | Export my data                                                                                               | Not built (M-06)                              |
| UC-14 | Scan a sticker with the phone camera                                                                         | Deferred (W-05); manual entry is the scan tab |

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
| Accessibility | Greek and English, 360 px phones to desktop, keyboard and visible focus, screen-reader labels, text + colour for state, 200% text |
| Operations    | Nightly encrypted backups (in place); restore rehearsed with ≤ 24 h data loss, ≤ 4 h restore                                      |
| Cost          | ≤ $30/month infrastructure up to 1k MAU                                                                                           |

## 5. Constraints in force (from decisions and owner)

- Postgres is the authority. Business tables in `private`, only `public` RPCs, RLS everywhere, `p_owner` = `auth.uid()`, definer code with `search_path=''` and a dedicated role.
- **Visitors and search engines see no collector, inventory or alias** (community decision). Public pages: welcome, legal, catalogue facts only.
- No age gate. Area is a country or a city from a fixed list, with consent; no GPS.
- Trades: several copies per code, unequal totals, 24 h proposals, 10-day accepted window, mutual cancel, report any time pauses auto-completion, 3 proposals/day, 10 pending.
- Chat text only; Realtime carries only counters; clients refetch.
- Account deletion anonymizes when history exists.
- Brand Tradio; slugs unchanged; non-affiliation in terms and welcome footer; sticker names as printed.
- Visual: light theme, navy chrome, purple brand, **no yellow anywhere**, elegant Greek-capable typography.
- No third-party scripts; strict CSP in `public/_headers`; secrets never in Git or bundles.
- Release order: migration on staging and production before merging client code that needs it; older clients keep working.
- Owner approves every merge, deploy and hosted Supabase/Cloudflare change.

## 6. Definition of Done (per task)

1. Acceptance test stated in the task and demonstrated (logs, run ids, screenshots).
2. One branch per task from current `origin/main`; PR open with a summary of the diff.
3. CI green on the PR: gitleaks, `npm audit --audit-level=high`, format, typecheck, unit, web build, e2e, `test:db` and the local Supabase stack, plus the Cloudflare preview build.
4. New logic has tests: pure rules in `tests/domain.test.ts`, database behaviour in PGlite tests including a third account and anon, journeys in Playwright.
5. Strings in English and Greek; no hardcoded user-facing text.
6. If screens changed: `UI_REPORT.md` approved by ui-tester (360 px and desktop, el/en, focus, contrast, no yellow).
7. If the database changed: additive migration, grants reviewed, rollback note, older-client compatibility, applied to staging and production by the owner **before** merge.
8. Privacy notice, `CLAUDE.md` and decisions updated when behaviour or data processing changes.
9. Untested platforms stated (native, hosted Realtime, real email).

A **milestone** is accepted only with green CI on the PR and an approved `UI_REPORT.md`.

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
- First pilot album: Euroleague 2026-27 (live with 508 codes since PR #78; player names still pending, see BACKLOG R1-05).
- Venues and swap-day slots: the `venues`/`slots` tables exist but meetings are arranged in chat. Revive slots only if handovers fail.

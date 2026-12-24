# Tradio backlog

Open work only. Delete a row when it ships; the pull request is the record. The real state of work in progress is `gh pr list`. Finished tasks and the old decision log are in the [archive](docs/archive/backlog-until-2026-12-24.md). Roles follow [AGENTS.md](AGENTS.md#who-decides).

**Path to the pilot:** finish the Must rows → owner approval → invite Euroleague collectors in Athens and Piraeus → review against the [SPEC targets](SPEC.md#4-measurable-criteria) for two weeks. Pause on an unresolved serious safety report.

## Must, before the pilot

| ID | Task | Who | Status | Done when |
| --- | --- | --- | --- | --- |
| M-01 | Legal review of terms and privacy in both languages ([brief](docs/legal-review.md)) | Owner, counsel | Blocked | Sign-off recorded for both versions |
| M-14 | Youth access, consent and reporting duties for chat and meetings | Owner, counsel | With M-01 | Decision in the legal review |
| M-02 | Moderation queue in the admin cockpit: resolve, dismiss or hide with a reason | Claude | Todo | Moderator role only; tested with a third account and `anon`; resolving unpauses auto-completion |
| M-03 | Pilot funnel in the cockpit: sign-ups, activations, match in 48 h, trade in 7 d, D22–28 return, trades per 100 WAU | Claude | Todo | Aggregates only, groups under 10 suppressed; matches a PGlite fixture |
| M-04 | Source codes for shop QR and invite links (`?src=`) | Claude | Todo | Activations per source in the cockpit; privacy text updated |
| M-05 | Pasted codes across the three collection modes | Claude | Built, verify | Ranges, quantities, invalid input, undo and stale revisions tested |
| M-06 | Personal data export (JSON) in Settings | Claude | Todo | Own data only; RPC tests; privacy text updated |
| M-07 | Check the 508 Euroleague 2026-27 rows against the printed album (240 say Player, 20 say Coach) | Owner, Claude | Needs owner's source | Provenance recorded, catalogue regenerated |
| M-08 | Matching benchmark at 250 rows per user with a hotspot | Claude | Todo | p95 < 500 ms on staging or an index plan |
| M-09 | Restore a backup into an isolated project | Owner, Claude | Todo | ≤ 24 h data loss, ≤ 4 h restore, documented |
| M-13 | Density plan per city: who, where, how many collectors per album | Owner | Todo | Minimum density per city written down |
| M-15 | Support [attachments and replies](docs/community-pilot-2026-12-20.md) | Owner, Claude | Partial | Size, retries, retention, restricted download and the reply path verified |
| M-16 | One full exchange with two accounts and an observer on an isolated stack | Claude | In progress | Every step recorded, plus stale stock, racing accepts, cancel, block, reconnect; Greek and English at 320, 390, 1280 px |
| M-18 | Stock figures and device notifications on real Android and iOS | Claude, owner | Partial | Delivery with the app closed and after sign-out |

## Should

| ID | Task | Who | Status |
| --- | --- | --- | --- |
| S-03 | Install, update and reconnect of the web app on real devices | Owner | Verify |
| S-04 | Completion history, team and section breakdowns | Claude | Todo |
| S-05 | Automatic-rating count on cards | Claude | Blocked on legal Q4 |
| S-06 | "Forgot username" and recovery copy | Claude | Todo |
| S-07 | `tradio-staging` Worker on staging Supabase, so previews stop using production | Owner, Claude | Todo |
| S-08 | Trust tiers and ratings: wording and screen readers in both languages | Claude | Verify |
| S-09 | DMARC, then BIMI, for tradio.gr | Owner | Todo |
| S-10 | Error monitoring without personal data or third-party scripts | Claude | Todo |
| S-11 | Lighthouse budgets for welcome and album | Codex | Todo |
| S-12 | Census of Greek swap groups and prices at two kiosks | Owner | Todo |
| S-16 | SEO section pages: fallback label for stickers without a printed name | Codex | Todo |
| S-18 | Proposal email (max one a day) and weekly digest ([task](docs/tasks/2026-12-22-notifications-codex.md), PRs 3–4). Replaces draft #91 | Codex | Todo, live after M-01 |

## Later

W-01 three-way swaps · W-02 QR handshake at the meeting · W-03 swap-day mode for organisers · W-04 completion forecast · W-05 camera scanning in native builds · W-06 swaps across albums · W-07 opt-in leaderboards

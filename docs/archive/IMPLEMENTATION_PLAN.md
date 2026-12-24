# Collectors | Technical implementation plan

16 December 2026 · [Business plan and cost model](BUSINESS_PLAN.md)

## 1. Architecture decision

Build one TypeScript repository with **Expo React Native for Android and iOS, Expo Router for responsive web, and Supabase in an EU region**. Use PostgreSQL as the authority for quantities, reservations and trade state. Ship web entry and device-to-device sync early. Test the camera on real stickers in week one because number legibility could change the onboarding design.

Assume one full-time developer using GPT 6.3 Astra, adults in Attica, a bilingual UI, one selected edition per trade, public venues, no payments and an online connection to commit changes. Users can join several albums. The web app has full manual entry, matching and trading. Phone scanning is native for MVP. Keep the public landing page and privacy notices readable without login.

| Viable stack | Early cost and operations | Fit for this product |
|---|---|---|
| **Expo + Supabase Postgres, Auth and Realtime + Cloudflare static hosting** | [Free for testing, Pro from $25/month](https://supabase.com/pricing) for one Micro database. SQL migrations, policy and query tuning required | Best fit. Reciprocal set intersections, foreign keys and transactions across two inventories stay in one place. Shared TypeScript reduces context switching |
| Expo + Firebase Auth, Firestore, Functions and Hosting | [No-cost quotas, usage billing on Blaze](https://firebase.google.com/pricing). Model [listener reads and reconnects](https://firebase.google.com/docs/firestore/pricing) at event peaks | Good mobile listeners and offline cache. Requires denormalized search indexes or server-side candidate generation for reciprocal matches. More write paths to reconcile on reservation and cancellation |
| Expo + Firebase Auth and SQL Connect | [Cloud SQL pricing and trial](https://firebase.google.com/docs/sql-connect/pricing). The Spark trial lasts 90 days. Continued use requires a paid plan | PostgreSQL also fits our joins and constraints here. Consider it for a team already operating Google Cloud infrastructure |

For example, a collector with ten extra copies of #17 can fill only one gap for a given partner. If that partner can offer five useful numbers in return, this is still a one-for-one exchange. The database needs to count distinct reciprocal gaps and exclude reserved stock before ranking local collectors. SQL lets us compute this from indexed inventory rows without maintaining a separate list of every possible pairing.

Firestore supports [atomic transactions](https://firebase.google.com/docs/firestore/manage-data/transactions) and [offline persistence](https://firebase.google.com/docs/firestore/manage-data/enable-offline). An offline-first tracker would give that option more weight. A trade acceptance still needs an online stock check. Compare actual reads, writes, bandwidth and concurrent listeners from the pilot before assuming a price advantage for either platform.

Use a static client, TanStack Query for cached server state, Zod for input shape, generated database types and narrow SQL functions callable through the Supabase API. Reserve Edge Functions for privileged operations such as account deletion. Avoid a permanent application server, external search engine, map service and cloud OCR bill. Revisit only after measuring latency or cost.

| Request | Path and boundary |
|---|---|
| Sign up and profile | Client → Supabase Auth → verified session → profile and album enrollment functions |
| Manual entry or scan | Local parser → confirmation → one inventory mutation → database transaction |
| Nearby offers | Client → authenticated match function → coarse areas and indexed inventory → limited partner cards |
| Trade command | Client → transaction function → stock, reservations, audit events and revision updates together |
| Sync | Database → private change notification → authorized refetch on each connected client |

## 2. Schema and catalogue

Use UUIDs for accounts, trades and commands, compact integer IDs for catalogue rows, UTC timestamps and explicit foreign keys. Keep business tables in a private schema. Expose a small API schema with authenticated functions and only necessary reads. Every row tied to an edition must reference the correct edition.

| Relation | Important columns and constraints |
|---|---|
| `auth.users`, `profiles` | Managed authentication ID = profile PK, unique normalized alias, language, adult attestation time, status, created time. Email remains in Auth |
| `areas`, `profile_locations` | Area ID, city, broad public centroid. One optional area per user, consent version and timestamp. Store travel limit as an allowed band. Keep withdrawal records separately without the old area |
| `albums` | ID, unique edition slug, publisher, competition, season, market, language, revision, status, recognition template, provenance reference |
| `stickers` | ID, album ID, printed code as text, normalized code, section, display order, optional variant. Unique (album, normalized code) using a variant suffix when necessary. Also unique (album, ID) for composite FKs |
| `user_albums` | PK (user, album), active, discoverable, last stock confirmation, inventory revision. This row also serializes changes within an account and album |
| `inventory` | PK (user, album, sticker), integer quantity > 0, reserved_out ≥ 0, updated_at. FK to membership and (album, sticker). Enforce reserved_out ≤ quantity − 1 |
| `venues`, `slots` | Approved public venue, area, time window, capacity and active flag. Only organizers can change the schedule |
| `trades` | ID, album, proposer, recipient, slot, state, version, expiry, two confirmation timestamps. Different parties, both members of this album |
| `trade_items` | Trade, album, giver, sticker, units = 1. Unique (trade, sticker). Composite FKs to trade and sticker. Validate giver is a party in the function and a constraint trigger |
| `incoming_claims` | Unique (receiver, album, sticker), trade ID. Prevent reserving the same missing number twice. Outgoing holds are the accepted lines mirrored in reserved_out |
| `trade_events`, `commands` | Append-only transition history with actor and time. Unique (actor, request ID) plus request digest and response for retry safety |
| `blocks`, `reports` | Directed user pair, time, optional trade reference, reason and restricted case status. Check blocks both ways |
| `match_revisions` | PK (album, area), monotone version. Bump once per affected area per committed batch. Supports discovery of new partners |
| `friendships`, `threads`, `thread_members`, `messages` (later) | Canonical user pair and request state. Thread membership PK (thread, user). Message ID, thread, sender, client nonce, body, sent/deleted times. Composite membership FK, unique (sender, nonce), index (thread, sent_at, ID) |

**Quantity rules.** A missing row means zero. Mark owned sets zero to one and preserves any higher count. “+” adds one. “Missing” explicitly sets zero after confirming any loss of multiple copies. At quantity 4 and one reservation the owner has three duplicates and two available. Compute completion as distinct owned codes divided by active checklist size. Derive missing codes with a left join or anti-join. Never maintain editable owned/missing flags in parallel.

`adjust_inventory(album, changes[], expected_revision, request_id)` accepts at most 100 validated changes. Fold repeated scans into deltas per code. Lock membership, check revision, reject negative results, incoming conflicts and any reduction that consumes a hold or its retained copy. Delete zero rows. Increment revision once and return changed counts. On stale revision show the latest counts before resubmitting a replacement. Retry an uncertain network response with the same request ID before checking revision. Reject key reuse with a different digest.

### Adding an album without an app release

1. Prepare an independently verified UTF-8 manifest with slug, market, season, revision, expected count, code grammar, crop hints and a CSV of printed code, normalized code, section and order. Keep leading zeros and prefixes. Use a neutral edition key such as `basketball-2026-27-gr-01` independent of the localized title. Never infer codes from the total.
2. Validate uniqueness after normalization, missing fields, ambiguous variants and count. Compare the physical edition against the [508-entry secondary listing](https://stckrs.app/albums/2026/euroleague-basketball-2026-27/). Record discrepancies and rights review. No scraping or image files in Git.
3. Dry-run an idempotent importer against staging. Review the diff, test first/last and special codes, then publish in a transaction. Clients fetch the active manifest by revision. Preserve IDs on corrections, retire obsolete entries and require an explicit migration for splits. Use a new edition for incompatible numbering.
4. Prove extensibility with a synthetic second album containing `001`, `1` and `A1`. Confirm a trade cannot reference its codes from the first edition. A new visual layout can use manual entry until its scanner template passes.

## 3. Finding useful exchanges

For each user U define `D(U)` as codes where quantity − 1 − reserved_out > 0. Define `M(U)` as valid codes with quantity zero and no incoming claim. One copy of a given number fills one gap regardless of how many spares the giver owns.

1. Authenticate A, check active membership and discovery consent. Consider B in the same edition, active in the last 30 days, discoverable, with current stock confirmation and no block in either direction. Filter mutually acceptable travel bands using a small precomputed table of distances between area centroids. Same area is the closest band. Explain that these are approximate and unrelated to street addresses.
2. Compute `receive = D(B) ∩ M(A)` and `give = D(A) ∩ M(B)`. Reject candidates with either set empty. Score by `k = min(size(receive), size(give))`, the number each side can actually receive.
3. Sort by k descending, distance band ascending (same area, ≤5, ≤15, ≤30 km), most recent stock confirmation, then stable user ID. Return at most 20 cards with alias, band, k and a preview. Recompute authorized choices on opening a card. Let the proposer pick k or fewer equal lines per side and a public slot.
4. If empty, offer stock refresh or an explicit wider band. Never silently widen discovery. Recompute all checks at proposal and acceptance.

| Candidate | Can give A | Needs from A | k | Approximate band | Rank |
|---|---:|---:|---:|---|---:|
| Bea | 7 | 3 | 3 | ≤15 km | 2 |
| Chris | 3 | 3 | 3 | Same area | 1 |
| Dana | 9 | 1 | 1 | Same area | 3 |

**Query plan.** Filter memberships first using (album, discoverable, last_confirmed_at, user_id) plus an area membership index. Join candidate spares through a partial index on (album, sticker, user) where quantity > reserved_out + 1. Anti-join owned rows and claims by primary key. Aggregate the two directions separately before joining by candidate to avoid multiplying counts. Return counts first and fetch details only for the top results. Cache only per viewer and revision.

Benchmark 250 owned rows per MAU with a dense hotspot and common duplicates. Inspect `EXPLAIN (ANALYZE, BUFFERS)` on staging. If p95 exceeds 500 ms after indexing, maintain per-membership owned, available and claimed bitsets keyed by immutable edition ordinals. Compare popcounts against the SQL reference before switching. Avoid storing all user pairs.

## 4. Trade protocol and physical handover

Use a single RPC per transition with actor from the verified session, request ID and expected trade version. No client updates to state columns. Proposed terms are immutable. Changes require a fresh offer.

| Transition | Authorized action | Atomic effects |
|---|---|---|
| New → proposed | Proposer selects 1–30 distinct lines each way and a public slot within 72 hours | Validate mutual need, stock and venue. Reserve nothing. Expire after 24 hours or at slot start, whichever comes first |
| Proposed → rejected / cancelled / expired | Recipient rejects, proposer withdraws, or scheduled job times out | Record reason and notify both. No quantity change |
| Proposed → accepted | Recipient accepts before expiry | Recheck both accounts, limits, slot capacity, stock and claims. Reserve outgoing copies and insert incoming claims. Set expiry to slot end plus 12 hours |
| Accepted → cancelled / expired | Either party before first confirmation, or timeout without confirmation | Release all holds and slot capacity exactly once |
| Accepted → accepted with one confirmation | Each party confirms after inspecting and exchanging stickers | Record own confirmation once. Freeze cancellation. Keep holds pending the other party |
| Accepted → completed | Second distinct confirmation | Decrement each giver and its reservation together, increment receivers, clear claims, bump both revisions and record completion once |
| One confirmation → disputed | Timeout, block or report after one confirmation | Keep stock frozen, hide contact, route to moderator. Resolve with recorded evidence and reason via the same settle or release routines |

Lock the trade, then both membership rows in sorted user-ID order, then slot and affected inventory in deterministic order. Use the same membership locks for manual edits, reservations and releases. Recheck predicates after locking. Roll back the entire operation on a conflict and return the stale codes. Enforce expiry on commands even if the minute-based cleanup job is late. Audit totals against accepted and disputed lines daily.

**Race test.** A has two copies of 17 and proposes that spare to B and C. Simultaneous acceptances must produce exactly one reservation. The loser sees “17 is no longer available.” After both winners confirm, A retains one and the receiver gains one. Repeating either request changes nothing. Across a completed trade, total copies of every code are conserved.

Show slot, venue, alias and a shared short handover reference only to the parties. The reference helps identify the meeting and cannot authorize completion. Provide report, block and no-show actions without chat. Before first confirmation a block cancels pending arrangements and releases holds. After one confirmation route to review. Handle discovery withdrawal by removing the area and new matches immediately, with explicit controls for existing trades.

## 5. Real-time synchronization

- Subscribe after authentication to a private `user:<uid>` channel. Disable public channels. Apply [Realtime authorization](https://supabase.com/docs/guides/realtime/authorization) so users can listen only on their own topic and clients cannot publish. Use [database Broadcast](https://supabase.com/docs/guides/realtime/broadcast) for compact revision hints. Never include a partner’s inventory or location.
- Commit inventory, trade state and durable revisions together. A trigger sends one hint per affected user per batch. Each signed-in device invalidates the relevant cache and refetches only changed records. Update the initiating device from the command response. Ignore duplicate or older versions.
- A new stranger can create a match without changing either of the viewer’s rows. While the match screen is visible, check the permitted nearby area revision vector every five seconds with jitter. Only requery rankings on a change. Check immediately after own edits and screen focus. Changes to consent, area, holds, blocks and eligibility must invalidate affected scopes. Hide area-level activity by returning one opaque viewer-specific fingerprint. Schedule time-based expiry invalidations.
- Subscribe before fetching snapshots. On reconnect, app resume, version gaps or channel failure, reconcile from the database. During outages display cached data as stale, keep unsent scan batches as drafts and disable acceptance and completion. Clear local account state on logout.
- Targets on a healthy network are p95 under two seconds for own inventory and trade status and under eight seconds for new partner suggestions. Measure peak sockets, messages, polling and egress separately. At 2,000 simultaneous match screens five-second polling is 400 checks/second. Load-test that case. If necessary use a coalescing worker to notify only active affected viewers, retaining reconnect reconciliation.

## 6. Phone recognition

| Approach | Benefits | Failure modes and cost | Decision |
|---|---|---|---|
| On-device number OCR | No image upload, works across albums with a manifest and crop template, no per-scan API request | Glare, jersey numbers, years, curved backs and similar characters can produce valid wrong codes | MVP, after checking the physical printing |
| Front-image retrieval using visual embeddings | Useful where users cannot see the code | Needs a licensed reference library, variant labels, evaluation on similar designs and an index per edition. Cloud inference also adds usage and privacy costs | Consider only if many scans lack legible codes and rights are cleared |
| Manual number and batch entry | Fast for sorted lists, works on web and with denied camera access | Typing mistakes and extra taps | Always available, with preview and undo |

Use an [Expo development build](https://docs.expo.dev/workflow/customizing/) and a small native adapter for [ML Kit Text Recognition v2](https://developers.google.com/ml-kit/vision/text-recognition/v2). Spike both platforms before choosing a wrapper. Request camera access only on scan. Aim at the printed number, preferably on the back if verified. Crop in memory, correct rotation and sample a few frames per second. Parse only the template region and require two agreeing frames and one valid catalogue result. Never silently map O to 0 or strip leading zeros.

Show the proposed code, existing quantity and resulting quantity. A tap adds one to the batch. Latch until the sticker leaves the frame or the user explicitly adds another copy. Show ambiguous candidates for selection and permit manual correction. Save the batch through the inventory function. Undo uses a new validated compensating change. Discard frames and temporary files, exclude camera views from analytics and crash capture.

**Release test.** Use at least 300 held-out physical presentations over two Android models and one iPhone, with low light, glare, foil, repeated copies and misleading numbers. Record code outcomes without images. Target ≥99% correct among single-code suggestions, ≥85% of all presentations producing a suggestion within two seconds, and zero unattended increments in 50 prolonged holds. Report per-device results and counts. Keep confirmation mandatory. If a template fails, restrict it to assisted entry and retest before declaring scanning complete.

## 7. Authentication, authorization and privacy

Use verified email and password with reset links restricted to approved app and web destinations. Configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) before inviting the public. Require adult attestation before registration. Keep discovery off until the user selects an area and opts in. Require MFA for administrative accounts. Use OS secure storage for mobile refresh tokens and a restrictive web content security policy with no third-party scripts. Keep web sessions in memory for the pilot, accepting a fresh login on reload.

Apply [PostgreSQL row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security) and least-privilege grants together. Deny by default, including new tables and functions. Use invoker functions where policies suffice. For cross-user operations use narrowly scoped definer functions owned by a dedicated non-login role with explicit grants and policies, an empty search path and fully qualified objects. Revoke default execution from PUBLIC and anonymous roles. Verify `auth.uid()` inside each command.

| Resource | Allowed access | Negative test |
|---|---|---|
| Catalogue and schedule | Published entries readable, writes through approved import/admin path | Anonymous request cannot read drafts |
| Profiles, area, membership and inventory | Own data only. Discovery function returns a filtered projection | A third party cannot enumerate users, retrieve an area or inspect another quantity |
| Trades, items and events | Parties may read. Only transition functions write | Outsider cannot read by guessed ID. Proposer cannot accept. Neither can forge a giver |
| Claims, commands and reports | Internal access, own report submission and restricted moderator review | A reported user cannot identify the reporter through the API |
| Future messages | Active thread members only, server derives sender, check blocks on read and send | Removed member cannot fetch history or join a private topic |

Start with 20 proposals/day per account, five pending offers per pair, 30 match requests/minute and two area changes/day. Enforce server-side limits, monitor abuse and tune for legitimate events. Use preset aliases and structured choices to avoid free-text contact sharing. Do not log tokens, emails, scan content or location. Review suspected minors and urgent reports during staffed hours.

Proposed retention for legal review: purge command receipts after seven days and reject retries older than that window. Keep redacted operational logs 14 days. Anonymize closed trade records after 90 days unless a documented dispute requires retention. On deletion immediately disable discovery, revoke sessions, resolve holds, remove location, delete personal records and then remove the Auth user. Support a machine-readable personal export that excludes other users’ identifiers. Track deletion through backup expiry and reapply deletions after restore.

## 8. GitHub and GPT 6.3 Astra workflow

Use a private GitHub repository initially. Treat every commit, browser asset and mobile binary as potentially public. No live credentials are needed to develop against local fixtures.

```text
apps/collectors/        Expo Router routes, shared screens, web and native adapters
packages/domain/        quantity rules, matching reference, OCR parser, state machine
packages/api/           typed RPC client, generated types, query keys, sync
modules/scanner/        native camera and on-device recognition bridge
catalogs/               approved factual manifests and synthetic fixtures
supabase/migrations/    constraints, indexes, policies, functions, scheduled jobs
supabase/functions/     privileged account lifecycle functions
supabase/tests/         pgTAP policy and invariant tests
tests/                  Playwright, Maestro flows, concurrent clients, load scripts
docs/decisions/         short decision records, threat model, restore checklist
.github/workflows/      checks and protected deployments
AGENTS.md               project rules, commands, invariants and definition of done
```

### Before the first push

1. Ignore `.env`, `.env.*` except a placeholder-only `.env.example`, signing files, local Supabase state, dumps, logs, local agent settings and scan fixtures. Also exclude them from build uploads and AI tool access. Never put secrets into prompts, screenshots, issue text or test recordings.
2. Keep local secrets outside tracked files. Store database passwords, server credentials, SMTP tokens and mobile signing material only in respective deployment secret stores. Use scoped credentials per environment. No privileged key in `EXPO_PUBLIC_*`, browser bundles or GitHub source. The direct-client design requires a Supabase URL and **publishable** client identifier visible at runtime. Inject at build time and enforce access through Auth and RLS. See [Supabase key guidance](https://supabase.com/docs/guides/database/secure-data).
3. Review staged files and diffs. Run Gitleaks locally over staged content and all history before pushing. Run again in CI, scan built assets for privileged values and enable [GitHub push protection](https://docs.github.com/en/code-security/secret-scanning/working-with-secret-scanning-and-push-protection/about-push-protection) where available. Use minimal workflow permissions, pin actions by commit and keep secrets out of untrusted PR builds.
4. Require passing checks on main and a protected production deployment. For any leak, revoke and rotate first, inspect activity and remove the value from artifacts and history. Rewriting history alone cannot invalidate a credential.

### Small tasks for GPT 6.3 Astra

Keep `AGENTS.md` up to date with the package manager, local startup, allowed commands, schema conventions and privacy rules. Specify local disposable databases only for reset commands. Give GPT 6.3 Astra one issue, a file scope, a failing example and a measurable outcome per branch. Ask it to run checks, summarize the diff and flag remaining uncertainty. Review migrations, authorization and generated dependencies manually.

| Issue | Deliverable | Acceptance check |
|---|---|---|
| 01 | Local stack, synthetic accounts, CI and secret checks | Fresh clone passes setup without production credentials |
| 02 | Two manifest imports and selector | Second import is a no-op, conflicting codes fail |
| 03 | Sign-up, area opt-in and ownership policies | Three-session permission matrix passes |
| 04 | Batch quantities and virtual album | Repeated command adds once, stale replacement rejected |
| 05 | Matching reference and SQL implementation | Randomized fixtures yield identical counts and ordering |
| 06 | Proposal, acceptance and expiry | Two racing accepts cannot consume one spare twice |
| 07 | Handover, disputes and cancellation | Confirmation retries conserve stock and release holds once |
| 08 | Private updates and reconnect | Phone and laptop converge after a lost event |
| 09 | Native scanner and fallback | Physical-device report meets the thresholds in section 6 |
| 10 | Export, deletion, moderation and restore | Deleted user disappears from discovery and stays deleted after recovery |

Example issue prompt for 06: “Use only local synthetic data. First reproduce two recipients accepting the same spare concurrently. Change the migration and integration tests necessary for atomic acceptance. Preserve one owned copy, return a conflict to the loser and prove a retry is idempotent. Include the test output and a rollback plan. Do not deploy.”

The first increment uses a single Expo package, npm and a committed lockfile. See the [README](README.md) for working commands. Use npm workspaces when adding independent packages. Extend the Node tests with property tests for quantities, parsing and ranking. Add linting and a database test command. Recreate a disposable local Supabase database from migrations in CI, run pgTAP plus real simultaneous authenticated requests and Playwright journeys. Run Maestro smoke tests on release builds and manual camera checks on physical devices. Include Greek text, keyboard navigation, large text, denied camera permissions and interrupted connections.

## 9. Delivery roadmap

Estimates are full-time solo weeks including review. Start with the manual venue experiment in the [business plan](BUSINESS_PLAN.md). Overlap recruitment with technical work. Reserve another one to four weeks for device failures, review cycles and fixes, giving 13–16 weeks overall.

| Week | Milestone | Exit condition |
|---|---|---|
| 1 | Physical edition, camera spike, venue validation, repo setup | Verify code position, run both native builds, prove demand before major build-out |
| 2–3 | Auth, privacy controls, catalogue and web/mobile album | Two accounts and two editions isolated, quantity and bulk entry work |
| 4–5 | Local matching and offer preview | SQL parity, distance bands, blocking and representative latency pass |
| 6–7 | Trade lifecycle and public slots | Race, expiry, no-show and dispute tests pass |
| 8 | Cross-device updates | New matches, stock and trade changes visible within target, reconnect tested |
| 9–10 | Scanner integration, localization and accessibility | Held-out device report, correction flow and manual fallback complete |
| 11 | Security, performance and operations | Access matrix, secret scans, deletion and restore rehearsal pass |
| 12 | Closed distribution and first staffed session | Two adults complete a physical swap, both devices reconcile, moderator can intervene |
| Following four weeks | Live business pilot | Evaluate mature cohorts and safety before expanding |

## 10. Hosting, releases and recovery

- **Local and staging.** Use Supabase CLI and Docker locally. Use a separate staging project with synthetic accounts, independent redirect URLs and no live email recipients. Suspend unused staging resources. Never copy production user data into previews.
- **Production.** Select an EU database region, apply reviewed migrations from CI, configure SMTP, private Realtime, scheduled expiry and monitoring. Serve Expo web static output on Cloudflare Workers Static Assets with routing fallback for app paths. Cache hashed assets, avoid caching authenticated responses. Test password-reset deep links and cookie-free public pages.
- **Mobile.** Produce signed development and release builds via EAS Build or local tooling with macOS for local iOS builds. Test Android internal distribution and TestFlight before gradual release. Keep backward-compatible RPCs for installed versions. Require a new native build for scanner binary changes.
- **Rollout.** Apply additive schema changes first, test with the old client, deploy behind per-album flags, then enable for one venue. Roll back web to the previous artifact and disable faulty features server-side. Repair data with reviewed forward migrations. Defer column removal until old apps are retired.
- **Operations.** Monitor p95 match and write latency, failed confirmations, stale holds, delivery lag, peak connections, disk and email quotas. Alert at 70% and 85% of allowances. Review [monthly costs](BUSINESS_PLAN.md) after each event. Target nightly encrypted backups, ≤24 hours data loss and ≤4 hours restore time. Rehearse quarterly in isolation. After a restore freeze trades until recent physical handovers are reconciled. Upgrade backup frequency if that exposure is unacceptable.

## 11. Later modules

Estimates are incremental solo developer days including basic tests. They exclude moderation labor, rights clearance and external review.

| Priority | Module | Rationale | Effort |
|---|---|---|---:|
| 1 | Completion history and team breakdowns | Show which sets are close to completion and what the last swap changed | 2–4 days |
| 2 | Opt-in match alerts and quiet hours | Bring collectors back when a hard-to-find number becomes available | 4–6 days |
| 3 | Friends and private invitations | Help reliable partners meet again across albums without exposing contacts | 4–6 days |
| 4 | Organizer-managed local events, RSVP and waitlists | Let shops coordinate larger sessions once fixed slots fill up | 6–10 days |
| 5 | Verified-trade reputation | Help collectors assess reliability using minimum sample sizes and appeals | 5–8 days |
| 6 | In-app text chat for accepted trades | Reduce missed handovers with limited coordination after moderation is staffed | 10–15 days |
| 7 | Opt-in event leaderboards | Reward distinct completed swaps with anti-collusion caps and no location display | 3–5 days |
| 8 | Multi-album swap bundles | Give returning users reasons to keep trading when one album is nearly finished | 8–12 days |

Release friends and chat only after block propagation, report review, retention and age controls have been tested. Prioritize alerts when reciprocal supply is scarce and event tools when agreements fail at handover.

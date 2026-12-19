# Engineering guide for GPT 6.3 Astra

Read [the implementation plan](IMPLEMENTATION_PLAN.md) for the architecture and [the business plan](BUSINESS_PLAN.md) for the pilot assumptions. Plans describe intended features. Check the code and tests before claiming a feature is shipped. Decisions in [docs/decisions](docs/decisions/) override the plans. [CLAUDE.md](CLAUDE.md) lists the commands, the code layout, the migrations and the environments.

## Change workflow

1. Pick one behavior and state the observable acceptance test. For a bug, reproduce it first. Use a short-lived branch and review the diff before committing.
2. Keep rules in pure TypeScript with strict type checking. Put device features, network access, storage and UI behind separate modules. Use the same domain rules for phone and web. Validate external input at runtime. Keep identity and stock enforcement in Postgres once connected.
3. Use a single lockfile, reproducible installs and explicit runtime versions. Prefer platform APIs. Justify new dependencies by maintenance, security, license and bundle size. Keep architecture decisions short and record trade-offs.
4. Run the available lint, type, unit, integration and build checks relevant to the change. Report exact commands and untested platforms. Never report a mocked test as evidence of a working device or hosted service.

## Rules worth testing

- Identify a sticker by edition and stable ID. Keep printed codes as strings. Test leading zeros, letter prefixes, variants and identical codes in different albums.
- Quantities are nonnegative integers. Keep one owned copy. Available spares equal max(0, quantity − 1 − reserved). Reject edits that would consume reserved stock. Derive missing and completion counts.
- Require a deliberate user action for every scan increment. Discard frames on the device. Offer manual entry and a correction path when permissions or recognition fail.
- Compute each trade direction independently. Rank search results by reciprocal count, then gaps filled for the viewer, then rating, then proximity band. Test blocks, missing terms or alias, and incoming reservations.
- Trades may carry several copies per code and unequal totals. Cancel an accepted trade only when both parties ask. Keep reports open at any time and pause automatic completion while one is open. See [the community decision](docs/decisions/2026-12-16-community-trades.md).
- Use server transactions, ordered locks and idempotency keys. Exercise competing acceptances, retries, expiry and cancellation. Check total copies per code before and after settlement.
- Test unauthorized calls with a third account, including realtime topics. Reconcile from authoritative state after dropped events. Isolate caches by account and clear them on logout.

## Visual design

Codex owns the graphics and the visual design since 19 December 2026; Claude owns the technical work. Read [the design guide](docs/design-guide.md) before any visual change: designs in Figma first, owner approval, original artwork only, accessibility rules and the two-PR hand-off for screens that need new behaviour.

## Product and data boundaries

- Keep display branding independent from package names and album metadata. Use original artwork and synthetic fixtures. Record provenance before adding real catalogue data.
- Keep strings translatable. Test Greek and English, narrow phones, desktop keyboard navigation, large text, screen reader labels and visible focus. Use text as well as color for ownership state.
- Keep exact addresses, camera frames, tokens and personal data out of logs, prompts, fixtures and screenshots. Use disposable local data for destructive tests.
- Keep secrets outside Git and client bundles. Public client configuration is inspectable. Enforce least privilege with database policies and authenticated commands. Never use an administrative key to bypass a failing client permission test.
- Review migrations for rollback, compatibility with installed clients and access grants. Use a separate staging environment. Never reset a shared database as part of tests.
- Merging `main` deploys the web app to production at once. Apply a migration to staging and production before merging client code that needs it. Changes to hosted Supabase (migrations, Auth settings) need the owner's approval.

## Current product decisions

- Display brand Tradio at tradio.gr. Package names, slugs and album identifiers stay unchanged.
- No age limit since 17 December 2026. Do not add an age gate. Questions about minors go to the legal review ([docs/legal-review.md](docs/legal-review.md)).
- Sign-in: email and password with eight-digit email codes, and Google on the web behind `EXPO_PUBLIC_AUTH_GOOGLE=1`. Every new account chooses a username and accepts the current terms before search, trades and chat open. See [the decision](docs/decisions/2026-12-17-no-age-limit-google-sign-in.md).
- Swap areas are a country or a city from a fixed list, saved only with consent. No GPS.
- The admin cockpit will be a separate site at admin.tradio.gr. It shows aggregates only, except report moderation.

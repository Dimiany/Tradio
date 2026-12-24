# Pilot audit, 22 December 2026

[Release b1bc9f5](https://github.com/Dimiany/Tradio/commit/b1bc9f5) includes Back, direct entry and the active album banner. The Cloudflare production check passed. The script served by tradio.gr contained the new entry and banner strings. No production accounts or inventory were used in this audit.

## What passed

- [Account integration](https://github.com/Dimiany/Tradio/actions/runs/51013893048) passed 32 database tests and three browser groups (6 account and error cases, 11 welcome cases, 3 email-link cases). These use an isolated Supabase stack. The [account spec](../tests/account.spec.ts) includes signed-in Back navigation, composing an offer and sending a message. The [database suite](../tests/trades.test.ts) exercises reservations, confirmation, cancellation and corrected stock.
- Local Node 24 checks passed after `npm ci --offline --no-audit --no-fund`, `npm run typecheck`, `npm test` (53 tests) and `npm run build:web` with `EXPO_PUBLIC_GUEST_MODE=1`. The command `npx playwright test -c release.config.ts --workers=3 --reporter=list` passed 302 tests and skipped 26. The temporary configuration only changed the static server port to 4885. Use `npm run test:e2e` with the standard port to repeat.
- Examined 48 Chromium views using synthetic stock. The routes were Home, Albums, Add stickers, list entry, Search, Trades, Messages and Settings in Greek and English at 320, 390 and 1280 px. No document-level horizontal overflow or uncaught page errors were observed. Trades and Messages displayed sign-in prompts in this guest build. The screen check covered the initial viewport, not every state.

## Reproduced stock error (M-19)

In a full Euroleague 2026-27 album, set 001 to two copies and open the first section. Scroll the tile to the centre of the viewport. Tap 18 CSS pixels left of the minus sign's centre, at the same height. On all three widths the browser targeted Add one and the saved quantity became three. The intended quantity was one. The web button measured 26 × 26 px despite the hitSlop prop. Check the separate Extra control as well, then confirm normal tile taps and section swipes still work.

## Evidence still needed

1. [App checks](https://github.com/Dimiany/Tradio/actions/runs/51013855802) passed the history scan and stopped at npm audit. The dependency check remains open under M-17.
2. Run M-16 across two independent browser sessions with a third observer. Confirm both collections and the reservation count after settlement, including reconnect. The separate database and UI tests do not establish that entire journey.
3. Check real-device push, physical touch, hosted Realtime, Google consent, live email delivery and the signed-in desktop layouts separately. Keep external invitations on hold until the [legal review](legal-review.md) and remaining [pilot gates](../BACKLOG.md) are closed.

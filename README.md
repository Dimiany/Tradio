# Sticker trading platform

**Tradio** (tradio.gr) is a Greece-first mobile and web app with Greek and English interfaces. Guest collections stay on the device. Signed-in accounts sync their quantities through Supabase and can opt into reciprocal matching.

## Run the app

Use Node 24 and npm. Run `npm ci`, then `npm run web` for the browser or `npm start` for Expo. Guest mode runs without credentials. For verified accounts see [Supabase setup and testing](supabase/README.md).

Open **Add a pack**, enter `1, 2, 2` and save. The album should show two collected numbers and one spare. Filter to duplicates, remove one copy and undo. Switch to the sample special edition to try distinct codes such as `001` and `1`.

| Screen | What you can try |
|---|---|
| Home | Check progress, filter by collection status, switch albums and see your last five edits this session |
| Albums | Search, page through numbers and adjust quantities. Undo the latest edit before switching albums or reloading |
| Scan | Enter a pack manually, check new numbers and duplicates, then confirm. Drafts are separate for each album during this session |
| Trades | Enable matching per album after saving an alias and swap area. Preview both sides of a reciprocal swap, widen your travel band or block a collector. Guests can try a fictional preview |
| Profile | Set local preferences or, with Supabase connected, register, verify email, sign in, reset a password and save a private alias, language and optional swap area |

Web navigation uses hash routes such as `/#albums`. Both catalogues are synthetic. Guest inventory remains at its original storage key. An empty account can import either a previous device-only account collection or a guest collection. This uploads quantities and keeps the original on the device. Anyone using guest mode can see the guest original. Clearing local app data removes device-only inventories. Signed-in edits require a connection. Camera recognition, trade reservations and handovers are pending.

Run `npm run typecheck`, `npm run format`, `npm test` and `npm run test:db`. For guest browser tests run `npm run build:web`, `npx playwright install chromium` and `npm run test:e2e` with no Supabase environment. The account workflow runs its own browser suite against a disposable stack.

## Dependency review

The initial npm audit reported six moderate findings through `@expo/fingerprint` → `minimatch` and `react-native-svg` → `css-select` → `css-what`. Keep artwork hardcoded and never parse user-provided SVG or glob patterns. Recheck upstream fixes before distribution. The CI audit fails on high or critical findings.

## Project documents

- [Business plan](BUSINESS_PLAN.md) covers the Greece pilot, commercial assumptions and rights review.
- [Implementation plan](IMPLEMENTATION_PLAN.md) describes the proposed app, database, security and rollout.
- [Engineering guide for GPT 6.3 Astra](AGENTS.md) sets expectations for implementation, tests and review.

## Branding

Keep the repository slug `sticker-exchange` stable. The display name comes from `app.json`. The product owner chose the name Tradio and the domain tradio.gr on 16 December 2026. Before publication, check the name in Greek and Latin scripts through [EUIPO and TMview](https://www.euipo.europa.eu/en/trade-marks/before-applying/availability) and the app stores, and confirm the domain registration.

## Album presentation

The product owner chose **Euroleague 2026–2027 Collection** as the album's display name (16 December 2026). It names the album collectors own. It is not app branding, and the app must say it is unofficial and not affiliated with the league or the publisher. Show season, market and a verified edition code so users can distinguish similar printings. Use original numbered tiles. Keep publisher, league and club marks out of the product name, icon, domain, package IDs and repository name. Keep research citations and source attribution intact.

If users cannot identify their edition reliably, review a limited factual catalogue reference under [Article 14 of the EU Trade Mark Regulation](https://eur-lex.europa.eu/eli/reg/2017/1001/oj/eng). A neutral title does not grant permission to reproduce photographs, logos, artwork or third-party checklists.

# Sticker trading platform

**Sticker Exchange** is the temporary brand for a Greece-first mobile and web app with Greek and English interfaces. The current build tracks a collection locally and previews swaps with fictional collectors.

## Run the app

Use Node 24 and npm. Run `npm ci`, then `npm run web` for the browser or `npm start` for Expo. No keys or backend setup are required.

Open **Add a pack**, enter `1, 2, 2` and save. The album should show two collected numbers and one spare. Filter to duplicates, remove one copy and undo. Switch to the sample special edition to try distinct codes such as `001` and `1`.

| Screen | What you can try |
|---|---|
| Home | Check progress, filter by collection status, switch albums and see your last five edits this session |
| Albums | Search, page through numbers and adjust quantities. Undo the latest edit before switching albums or reloading |
| Scan | Enter a pack manually, check new numbers and duplicates, then confirm. Drafts are separate for each album during this session |
| Trades | Preview equal-sized swaps calculated from your own counts and fictional stock. Expand a suggestion to see both sides |
| Profile | Set a local display name and language. This does not create an account |

Web navigation uses hash routes such as `/#albums`. The app uses the same inventory storage key as the first iteration. Both catalogues are synthetic. Counts, selected album, display name and language stay in this browser profile or app installation. Use one tab at a time. Clearing app data removes these records. Accounts, Supabase sync, camera recognition, partner discovery and live trading are pending.

Run `npm run typecheck`, `npm run format` and `npm test`. For browser tests run `npm run build:web`, `npx playwright install chromium` and `npm run test:e2e`.

## Dependency review

The initial npm audit reported six moderate findings through `@expo/fingerprint` → `minimatch` and `react-native-svg` → `css-select` → `css-what`. Keep artwork hardcoded and never parse user-provided SVG or glob patterns. Recheck upstream fixes before distribution. The CI audit fails on high or critical findings.

## Project documents

- [Business plan](BUSINESS_PLAN.md) covers the Greece pilot, commercial assumptions and rights review.
- [Implementation plan](IMPLEMENTATION_PLAN.md) describes the proposed app, database, security and rollout.
- [Engineering guide for GPT 6.3 Astra](AGENTS.md) sets expectations for implementation, tests and review.

## Branding

Keep the repository slug `sticker-exchange` stable. The display name comes from `app.json`. Check the eventual name in Greek and Latin scripts through [EUIPO and TMview](https://www.euipo.europa.eu/en/trade-marks/before-applying/availability), app stores and domain registries before publication. No name or domain has been reserved.

## Album presentation

Use **European Basketball 2026–27 · GR** as a provisional description. Show season, market and a verified edition code so users can distinguish similar printings. Use original numbered tiles. Keep publisher, league and club marks out of the product name, icon, domain, package IDs and repository name. Keep research citations and source attribution intact.

If users cannot identify their edition reliably, review a limited factual catalogue reference under [Article 14 of the EU Trade Mark Regulation](https://eur-lex.europa.eu/eli/reg/2017/1001/oj/eng). A neutral title does not grant permission to reproduce photographs, logos, artwork or third-party checklists.

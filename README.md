# Sticker trading platform

**Kollato · Sticker albums & swaps** is the working title for a Greece-first mobile and web app with Greek and English interfaces. The first increment is a local collection tracker. The roadmap adds nearby partners and trades at public venues.

## Run the first increment

Use Node 24 and npm. Run `npm ci`, then `npm run web` for the browser or `npm start` for Expo. No keys or backend setup are required.

Open **Add a pack**, enter `1, 2, 2` and save. The album should show two collected numbers and one spare. Filter to duplicates, remove one copy and undo. Switch to the sample special edition to try distinct codes such as `001` and `1`.

Both catalogues are synthetic. Counts are stored locally in the current browser profile or app installation. Use one tab at a time. Clearing app data removes this demo inventory. Accounts, Supabase sync, camera input, partner discovery and trade actions are pending.

Run `npm run typecheck`, `npm run format` and `npm test`. For browser tests run `npm run build:web`, `npx playwright install chromium` and `npm run test:e2e`.

## Dependency review

The initial npm audit reported six moderate findings through `@expo/fingerprint` → `minimatch` and `react-native-svg` → `css-select` → `css-what`. Keep artwork hardcoded and never parse user-provided SVG or glob patterns. Recheck upstream fixes before distribution. The CI audit fails on high or critical findings.

## Project documents

- [Business plan](BUSINESS_PLAN.md) covers the Greece pilot, commercial assumptions and rights review.
- [Implementation plan](IMPLEMENTATION_PLAN.md) describes the proposed app, database, security and rollout.
- [Engineering guide for GPT 6.3 Astra](AGENTS.md) sets expectations for implementation, tests and review.

## Naming decision

The Greek phrase “Κόλλα το” evokes both sticking on a sticker and sealing an agreement with a high five. Test comprehension by showing the name and descriptor to Greek and international collectors for five seconds and asking what the product does. An [existing macOS app](https://appagg.com/macos/productivity/kollato-45637837.html?hl=en) uses the same name. Keep the title provisional until clearance.

Use **`sticker-exchange`** for the repository. It describes the purpose, works across seasons and can stay stable when the public brand changes. Keep the product display name in a single configuration source. Choose permanent mobile identifiers only after confirming the organization and name.

| Candidate | Appeal | Watch point |
|---|---|---|
| **Swaplino** | Makes swapping recognizable to English speakers and works across collections | Test pronunciation and spelling with Greek speakers |
| **Dipliko** | Evokes the Greek word διπλά for duplicate stickers | Check similarity to [Dupliko](https://dupliko.co/), an existing software brand in a different market |
| **Kollito** | Suggests both stickers and friendship to Greek speakers | Less self-explanatory outside Greece |

These are working ideas. Before committing to a name, check exact and similar spellings in Greek and Latin scripts through [EUIPO and TMview](https://www.euipo.europa.eu/en/trade-marks/before-applying/availability), the Greek market, both app stores, relevant domains and social handles. Record results and obtain a rights review before publishing. No name or domain has been reserved.

## Album presentation

Use **European Basketball 2026–27 · GR** as a provisional description. Show season, market and a verified edition code so users can distinguish similar printings. Use original numbered tiles. Keep publisher, league and club marks out of the product name, icon, domain, package IDs and repository name. Keep research citations and source attribution intact.

If users cannot identify their edition reliably, review a limited factual catalogue reference under [Article 14 of the EU Trade Mark Regulation](https://eur-lex.europa.eu/eli/reg/2017/1001/oj/eng). A neutral title does not grant permission to reproduce photographs, logos, artwork or third-party checklists.

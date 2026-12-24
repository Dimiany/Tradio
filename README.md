# Tradio

**Tradio** (https://tradio.gr) is a Greek and English web app for sticker collectors. You keep your collection: a full album, or just a list of duplicates or of missing stickers. You find collectors whose spares fill your gaps, propose a trade, chat, and meet in person to swap. Live albums: FIFA World Cup 2026, Euroleague 2025-26 and Euroleague 2026-27.

The package name and repository slug stay `sticker-exchange`; album ids never change. The display name comes from `app.json`.

## Run it

Use Node 24 and npm.

```sh
npm ci
EXPO_PUBLIC_GUEST_MODE=1 npm run web
```

Guest mode keeps the collection on the device and needs no backend. It also loads two synthetic demo albums. Public builds have no guest mode: signed-out visitors see the welcome page, public sticker search and sign-in. For accounts against a local or staging Supabase, see [supabase/README.md](supabase/README.md).

Checks: `npx playwright install chromium` once, then `npm run check`. It runs what your diff needs, in parallel; `npm run check -- all` runs everything.

## Read next

- [AGENTS.md](AGENTS.md): engineering rules for everyone who changes the code.
- [docs/architecture.md](docs/architecture.md): how the code and the database are organised.
- [docs/behaviour.md](docs/behaviour.md): product rules the server enforces.
- [SPEC.md](SPEC.md): requirements and quality targets. [BACKLOG.md](BACKLOG.md): tasks.
- [docs/decisions/](docs/decisions/): decisions in force.

## Rights

Tradio is unofficial and not affiliated with any league, club or sticker publisher. Album and team names identify the album a collector owns. Logos, photographs and publisher artwork are never used. Before a store release, check the name in Greek and Latin scripts through [EUIPO and TMview](https://www.euipo.europa.eu/en/trade-marks/before-applying/availability).

The CI audit fails on high or critical npm findings. Artwork is hardcoded: never parse user-provided SVG or glob patterns, because known moderate findings sit in `react-native-svg` → `css-select` and `@expo/fingerprint` → `minimatch`.

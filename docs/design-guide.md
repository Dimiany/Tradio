# Design guide for Codex

Since 19 December 2026 Codex owns the visual design of Tradio: graphics, screen design and the visual layer of the code. Claude owns the technical work: data, database, Auth, matching, trades, chat, tests, performance, hosting and the behaviour of screens. The owner approves every design and every merge. See [the decision](decisions/2026-12-19-design-by-codex.md). Since 20 December 2026 Codex may also take technical tasks the owner assigns; for those, [AGENTS.md](../AGENTS.md) applies in full ([decision](decisions/2026-12-20-codex-technical-work.md)).

## What Codex delivers

1. **Designs before code.** Every visible change starts as frames in Figma (or Stitch, exported to Figma) at 390 px and 1280 px, Greek first, then English. Show them to the owner and wait for approval. Do not design directly in code.
2. **Assets.** Icons, illustrations, the welcome artwork, the social image (`og:image`, 1200×630) and the pack artwork, made with Recraft or drawn in Figma. Show each asset to the owner before it goes into the app; Recraft calls cost the owner's credits.
3. **Visual code.** Theme tokens in `src/styles.ts`, styles and layout in components, assets under `assets/`. Keep behaviour, data access and copy keys unchanged; if a design needs new behaviour or data, write it down in the PR and leave it to Claude.

## Rules

- **Originality.** Original artwork only. No logos, marks, sticker photos, fonts or trade dress of Panini, FIFA, Euroleague or any club. No recreation of another app's look. The current Tradio logo and favicon stay (the Muse proposals were rejected).
- **Colour decisions in force** (owner, 18–19 December 2026): deep purple frame with white paper sheets and purple ink; violet for primary actions; flat deep orange `#c2560f` with white text for the welcome sign-up buttons; no brown on purple. Colours are otherwise decided by the owner's latest request, so ask when unsure.
- **Accessibility** (SPEC requirement): text contrast at least 4.5:1 (3:1 for large text and outlines), touch targets at least 44×44 px, visible focus ring, text as well as colour for ownership state (missing, have, duplicate), no mid-word breaks in Greek labels at 320 px, screen reader labels on every icon button.
- **Size.** SVG for icons and flat artwork, optimised (no embedded bitmaps, no metadata). Raster images only for the social image, WebP or PNG under 200 KB. No new runtime dependency without a note on maintenance, licence and bundle size.
- **Platforms.** The app is Expo (React Native for web and phones). Styles must work with React Native style objects; web-only CSS goes behind `Platform.OS === "web"`.

## Workflow

1. One task per branch and per worktree, from `origin/main`, with `npm ci`. Do not touch branches of Claude or Muse.
2. Before the PR run the checks for a layout change in [AGENTS.md](../AGENTS.md#change-workflow) (format, typecheck, unit tests, guest web build, full Playwright suite). Update snapshot or text assertions only when the change is intended.
3. The PR description carries before/after screenshots at 390 and 1280 px in Greek and English, the Figma link, and the contrast checks for new colour pairs.
4. Claude reviews visual PRs for accessibility and regressions; Codex may review Claude's screen PRs for visual fit. The owner merges.

## Hand-off between design and code

- A screen that needs new behaviour (for example the Search tab replacing Scan) is built in two PRs: Claude first ships the behaviour with the existing tokens and test ids; Codex then applies the approved design without changing behaviour.
- Name Figma frames `<width> · <screen> · <state>` (for example `390 · Αναζήτηση · αποτελέσματα`) and keep reusable parts as Figma components that match the code components (`Navigation`, `AlbumView`, sticker tiles).
- Current design files: Search tab proposal, https://www.figma.com/design/HifhB6NvcecsMJGvRSnUah (awaiting the owner's verdict; Codex owns its visual revisions).

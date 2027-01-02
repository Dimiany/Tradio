# SEO: how Tradio is found, and the post-merge checklist

Static generation lives in `scripts/seo.mjs` (runs as `postbuild:web`).
Every public surface is a real crawlable HTML page whose visible content
matches what search engines index: no hidden text, no meta keywords, no
cloaking, no doorway pages. Publisher/league names (Panini, Euroleague,
FIFA) appear only to identify the album a page is about, next to the
independence disclaimer in the footer of every static page.

## Page inventory (per language, el at `/`, en at `/en/`)

- Home, about (what Tradio is, plus the owner's story), terms, privacy,
  albums index, guides index. The rendered home page links to the albums,
  guides and about page with real `<a href>` elements (`src/WelcomeLinks.tsx`);
  links inside `<noscript>` do not count once a search engine runs the app.
- One page per album: intro, section list, full checklist with links to
  sticker pages, FAQ, `BreadcrumbList` + `ItemList` + `FAQPage` JSON-LD.
  Euroleague 2026-27 counts as **468 + 40 Extra**, never a bare 508.
- One page per album section, with prev/next section links.
- One page per sticker (`/albums/<id>/stickers/<code>/`, printed codes
  such as `245`, `s250`, `sr250`, `fwc-1`): code, name, team, section,
  rarity note for Extra variants, prev/next sticker links.
- Guide pages under `/guides/`: Euroleague Extra Rare/Super-Rare,
  swapping duplicates/missing-only, completing an album with fewer
  packets. Facts only; no invented prices, dates or availability.
- `sitemap.xml` with hreflang alternates (el, en, x-default) and no
  `lastmod`, because the build date is not a modification date; `robots.txt` allows all and points at the sitemap;
  `404.html` is purple and `noindex`, served via
  `assets.not_found_handling: "404-page"` in `wrangler.jsonc`.

First visit to `/`: `public/lang-redirect.js` opens `/en/` once when the
browser lists no Greek. Bots and internal links are excluded. Static pages
use browser history for Back after same-site navigation and link to the
home page in the current language on direct visits or in a new tab.

Favicon: every generated page links the purple pack with a version query
(`/favicon.ico?v=3`, 48×48, plus the 192×192 PNG as `rel="icon"` and
apple-touch-icon), the web app manifest and one
`<meta name="theme-color" content="#17102b">`, all written by
`scripts/seo.mjs`. The version exists because the purple mark replaced the
orange one at the same paths and Google kept serving the cached orange
favicon; bump it in `scripts/seo.mjs`, `public/manifest.webmanifest` and
`tests/seoFiles.spec.ts` whenever the mark changes. Google refreshes its
cached favicon on its own schedule; after a deploy, requesting indexing
for the home page in Search Console may prompt a recrawl, with no
guarantee the displayed icon changes then.

File budget: the catalogue generates about 4,100 pages / 4,140 files.
Cloudflare Workers static assets allow 20,000 files per version on the
Free plan (25 MiB per file); the build guard in `scripts/seo.mjs` fails
above 12,000 files so a runaway export breaks the build, not the deploy.

## Keyword map (intent, not volume)

No keyword-tool volumes are quoted; validate in Search Console after
indexing. Greek terms live in titles/H1/body; Greeklish is served by
in-app search transliteration, not by Greeklish landing pages.

| Intent | Greek queries | Landing page |
| --- | --- | --- |
| Swap now | ανταλλαγές αυτοκόλλητων, διπλά αυτοκόλλητα, ποιος έχει το… | home, guides/swap-duplicates-missing |
| Checklist | λίστα Euroleague 2026-27, πόσα αυτοκόλλητα έχει… | album pages |
| Code/name | αυτοκόλλητο 245 Βεζένκοφ, S250, SR250 | sticker pages |
| Team | Ολυμπιακός / Παναθηναϊκός αυτοκόλλητα Euroleague | section pages |
| Extra rarity | Extra Rare Super-Rare, 1 στα 50, 1 στα 150 | guides/euroleague-extra-stickers |
| Brand | Tradio, tradio.gr, τι είναι το Tradio | home, about |
| Completion | πώς να κλείσω το άλμπουμ, πόσα φακελάκια | guides/complete-sticker-album |
| World Cup | Μουντιάλ 2026 αυτοκόλλητα, FIFA World Cup 2026 λίστα | fifa-world-cup-2026 album |

## After merge: owner checklist (Search Console / Bing)

Merging `main` deploys immediately. After the deploy is live:

1. Google Search Console: add/verify the `tradio.gr` domain property
   (DNS TXT in Cloudflare), submit `https://tradio.gr/sitemap.xml`.
2. URL Inspection on `/`, `/albums/euroleague-2026-27/`,
   `/albums/euroleague-2026-27/stickers/245/` and
   `/guides/euroleague-extra-stickers/`; request indexing for the home
   and album pages only (the sitemap covers the rest).
3. Bing Webmaster Tools: import from Search Console or verify, submit
   the same sitemap. Bing also feeds other search surfaces.
4. Check coverage after a few days: indexed pages should grow toward
   the sitemap count; investigate any "Alternate page with proper
   canonical" clusters beyond the el/en pairs.
5. Watch Performance queries for Greek/Greeklish terms and code/name
   searches; adjust titles only from that evidence.
6. Keep `www` → apex 301 and HTTPS as in `docs/hosting.md`; do not
   submit the workers.dev preview URL anywhere.

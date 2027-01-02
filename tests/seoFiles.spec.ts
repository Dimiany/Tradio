import { readdirSync, readFileSync, existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { test, expect } from "@playwright/test";
import { loadCatalogue } from "../scripts/catalogue";
import { guideLinks } from "../src/publicLinks";

const live = loadCatalogue().filter((a) => a.status === "live");
const sectionPaths = live.flatMap((a) =>
  a.sections
    .filter((s) => a.stickers.some((row) => row.section === s.key))
    .map((s) => `albums/${a.id}/${s.key}/`),
);
const home = "https://tradio.gr/";

// Statically checked against the exported files: one page per section, no
// per-sticker pages, every referenced image exists and JSON-LD parses.
const html = readdirSync("dist", { recursive: true, encoding: "utf8" })
  .filter((f) => f.endsWith(".html"))
  .map((f) => "dist/" + f.replaceAll("\\", "/"));
// About 4,000 pages: read each once, and report offenders in one assertion
// instead of asserting per page, which took minutes.
const pages = new Map<string, string>();
test.beforeAll(async () => {
  test.setTimeout(120_000);
  await Promise.all(
    html.map(async (f) => void pages.set(f, await readFile(f, "utf8"))),
  );
});
const read = (f: string) => pages.get(f)!;
const offenders = (bad: (text: string) => boolean) =>
  html.filter((f) => bad(read(f)));

test("page counts: album, section, sticker and guide pages", () => {
  expect(sectionPaths.length).toBeGreaterThanOrEqual(50);
  expect(sectionPaths.length).toBeLessThanOrEqual(200);
  const sectionPages = (dir: string) =>
    html.filter((f) =>
      new RegExp(`^dist/${dir}albums/[^/]+/[^/]+/index\\.html$`).test(f),
    );
  expect(sectionPages("")).toHaveLength(sectionPaths.length);
  expect(sectionPages("en/")).toHaveLength(sectionPaths.length);
  const stickerCount = live.reduce((n, a) => n + a.stickers.length, 0);
  const stickerPages = html.filter((f) => f.includes("/stickers/"));
  expect(stickerPages).toHaveLength(stickerCount * 2);
  // Cloudflare Workers Free allows 20,000 static asset files per version.
  expect(html.length).toBeLessThan(12000);
  for (const slug of [
    "euroleague-extra-stickers",
    "swap-duplicates-missing",
    "complete-sticker-album",
  ]) {
    expect(existsSync(`dist/guides/${slug}/index.html`)).toBe(true);
    expect(existsSync(`dist/en/guides/${slug}/index.html`)).toBe(true);
  }
  expect(existsSync("dist/404.html")).toBe(true);
  expect(readFileSync("dist/404.html", "utf8")).toContain("noindex");
});

test("sticker pages carry code, name, rarity and neighbours", () => {
  const vezenkov = readFileSync(
    "dist/albums/euroleague-2026-27/stickers/245/index.html",
    "utf8",
  );
  expect(vezenkov).toContain("245 Sasha Vezenkov");
  expect(vezenkov).toContain(
    'rel="canonical" href="https://tradio.gr/albums/euroleague-2026-27/stickers/245/"',
  );
  const sr = readFileSync(
    "dist/albums/euroleague-2026-27/stickers/sr250/index.html",
    "utf8",
  );
  expect(sr).toContain("SR250");
  expect(sr).toContain("Super-Rare");
  expect(sr).not.toContain(">506<");
  const guide = readFileSync(
    "dist/guides/euroleague-extra-stickers/index.html",
    "utf8",
  );
  expect(guide).toContain("S233-S252");
  expect(guide).toContain("SR233-SR252");
  // No hidden keyword machinery anywhere in the export.
  expect(
    offenders((text) =>
      /name="keywords"|display:\s*none[^}]*keyword/i.test(text),
    ),
  ).toEqual([]);
});

test("every referenced social image exists in dist", () => {
  // The old orange artwork must not come back.
  expect(existsSync("dist/og.png")).toBe(false);
  const images = new Set<string>();
  for (const f of html)
    for (const m of read(f).matchAll(
      /<meta (?:property="og:image"|name="twitter:image") content="([^"]+)"/g,
    ))
      images.add(m[1]!);
  expect([...images].sort()).toEqual([home + "og-el.png", home + "og-en.png"]);
  expect(
    [...images].filter(
      (url) =>
        !url.startsWith(home) || !existsSync("dist/" + url.slice(home.length)),
    ),
  ).toEqual([]);
});

test("every page links the versioned purple favicon", () => {
  // The purple pack replaced the orange one at the same paths; the version
  // query is what makes search engines drop the cached orange favicon.
  const links = [
    '<link rel="icon" href="/favicon.ico?v=3" sizes="48x48">',
    '<link rel="icon" type="image/png" href="/tradio-192.png?v=3" sizes="192x192">',
    '<link rel="apple-touch-icon" href="/tradio-192.png?v=3">',
    '<link rel="manifest" href="/manifest.webmanifest">',
    '<meta name="theme-color" content="#17102b">',
  ];
  const count = (text: string, needle: string) => text.split(needle).length - 1;
  expect(
    offenders(
      (text) =>
        links.some((link) => !text.includes(link)) ||
        count(text, 'rel="manifest"') !== 1 ||
        count(text, 'name="theme-color"') !== 1 ||
        text.includes('href="/favicon.ico"') ||
        text.includes('href="/tradio-192.png"') ||
        text.includes("/apple-touch-icon.png") ||
        text.includes("?v=2"),
    ),
  ).toEqual([]);
  for (const asset of [
    "dist/favicon.ico",
    "dist/tradio-192.png",
    "dist/manifest.webmanifest",
  ])
    expect(existsSync(asset), asset).toBe(true);
  const manifest = JSON.parse(
    readFileSync("dist/manifest.webmanifest", "utf8"),
  );
  expect(manifest.icons.map((icon: { src: string }) => icon.src)).toEqual([
    "/tradio-192.png?v=3",
    "/tradio-maskable-192.png?v=3",
    "/tradio-512.png?v=3",
    "/tradio-maskable-512.png?v=3",
  ]);
});

test("JSON-LD is valid and never contains a raw <", () => {
  let blocks = 0;
  const valid = (json: string) => {
    blocks++;
    try {
      return (
        !json.includes("<") &&
        JSON.parse(json)["@context"] === "https://schema.org"
      );
    } catch {
      return false;
    }
  };
  expect(
    offenders((text) =>
      [
        ...text.matchAll(
          /<script type="application\/ld\+json">(.*?)<\/script>/gs,
        ),
      ].some((m) => !valid(m[1]!)),
    ),
  ).toEqual([]);
  expect(blocks).toBeGreaterThan(sectionPaths.length);
});

test("public pages name no collectors", () => {
  expect(offenders((text) => /alias|inventory/i.test(text))).toEqual([]);
});

test("internal links resolve and every guide is linked from the albums", () => {
  const missing = new Set<string>();
  for (const f of html)
    for (const m of read(f).matchAll(/<a [^>]*href="(\/[^"#]*)"/g))
      if (!pages.has(`dist${m[1]}index.html`)) missing.add(m[1]!);
  expect([...missing]).toEqual([]);
  for (const { id } of live)
    for (const { slug } of guideLinks)
      for (const dir of ["", "en/"])
        expect(read(`dist/${dir}albums/${id}/index.html`)).toContain(
          `href="/${dir}guides/${slug}/"`,
        );
});

test("the sitemap claims no modification dates", () => {
  expect(readFileSync("dist/sitemap.xml", "utf8")).not.toContain("<lastmod>");
});

test("the first visit opens English only when the browser lists no Greek", () => {
  const visit = (
    languages: string[],
    userAgent = "Mozilla/5.0 Chrome/130",
    referrer = "",
  ) => {
    let target = "";
    runInNewContext(readFileSync("public/lang-redirect.js", "utf8"), {
      localStorage: { getItem: () => null, setItem: () => {} },
      document: { referrer },
      navigator: { languages, language: languages[0], userAgent },
      location: {
        origin: "https://tradio.gr",
        pathname: "/",
        search: "?from=x",
        hash: "",
        replace: (to: string) => (target = to),
      },
    });
    return target;
  };
  expect(visit(["en-US", "en"])).toBe("/en/?from=x");
  expect(visit(["el-GR", "en"])).toBe("");
  expect(visit(["en-US", "en", "el"])).toBe("");
  expect(visit(["en-US"], undefined, home + "about/")).toBe("");
  expect(visit([])).toBe("");
  expect(visit(["en-US"], "Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe("");
});

test("album titles use the words collectors search for", () => {
  const title = (dir: string) =>
    read(`dist/${dir}albums/euroleague-2026-27/index.html`).match(
      /<title>(.*?)<\/title>/,
    )![1];
  expect(title("")).toBe(
    "Άλμπουμ Panini Euroleague 2026-2027: 468 + 40 Έξτρα αυτοκόλλητα, λίστα και ελλείψεις | Tradio",
  );
  expect(title("en/")).toBe(
    "Panini Euroleague 2026-2027 album: 468 + 40 Extra stickers, checklist and swaps | Tradio",
  );
});

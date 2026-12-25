import { test, expect } from "@playwright/test";
import { loadCatalogue } from "../scripts/catalogue";
import { copy as appCopy } from "../src/copy";
import { legalCopy } from "../src/legalCopy";
import { publicLinksCopy } from "../src/publicLinks";

const albums = loadCatalogue().filter((a) => a.status !== "demo");
const live = albums.filter((a) => a.status === "live");
const sectionPaths = live.flatMap((a) =>
  a.sections
    .filter((s) => a.stickers.some((row) => row.section === s.key))
    .map((s) => `albums/${a.id}/${s.key}/`),
);
const paths = [
  "",
  "about/",
  "terms/",
  "privacy/",
  "albums/",
  ...albums.map((a) => `albums/${a.id}/`),
  ...sectionPaths,
];
const home = "https://tradio.gr/";
// Euroleague Extra variants print S/SR codes; internal 469-508 stay hidden.
const shown = (albumId: string, code: string) => {
  if (albumId !== "euroleague-2026-27") return code;
  const n = Number(code);
  if (n >= 469 && n <= 488) return `S${233 + (n - 469)}`;
  if (n >= 489 && n <= 508) return `SR${233 + (n - 489)}`;
  return code;
};
const languages = ["el", "en"] as const;
const prefix = (lang: string) => (lang === "en" ? "en/" : "");

// Independent pages: spread them over the workers.
test.describe.configure({ mode: "parallel" });
// Inspect the exported document before any SPA rendering.
test.use({ javaScriptEnabled: false, viewport: { width: 320, height: 640 } });
for (const lang of languages) {
  const base = "/" + prefix(lang);
  test(`installed app uses the default iOS status bar at ${base}`, async ({
    page,
  }) => {
    await page.goto(base);
    await expect(
      page.locator('meta[name="apple-mobile-web-app-capable"]'),
    ).toHaveAttribute("content", "yes");
    await expect(
      page.locator('meta[name="apple-mobile-web-app-status-bar-style"]'),
    ).toHaveCount(0);
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
      "content",
      /viewport-fit=cover/,
    );
  });
  for (const path of paths) {
    test(`static HTML at ${base}${path}`, async ({ page }) => {
      const response = await page.goto(base + path);
      expect(response?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      const heading = page.locator("h1");
      await expect(heading).toHaveCount(1);
      await expect(heading).toBeVisible();
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        home + prefix(lang) + path,
      );
      for (const code of [...languages, "x-default"]) {
        await expect(
          page.locator(`link[rel="alternate"][hreflang="${code}"]`),
        ).toHaveAttribute("href", home + prefix(code) + path);
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(320);
      if (!path) {
        const schema = JSON.parse(
          (await page
            .locator('script[type="application/ld+json"]')
            .textContent()) ?? "",
        );
        expect(
          schema["@graph"].map((item: { "@type": string }) => item["@type"]),
        ).toEqual(["WebSite", "Organization"]);
        for (const a of albums)
          await expect(
            page.locator(`noscript a[href="${base}albums/${a.id}/"]`),
          ).toHaveText(a.title[lang]);
        return;
      }
      if (path === "about/") {
        await expect(heading).toHaveText(publicLinksCopy[lang].about);
        for (const text of appCopy[lang].aboutBody)
          await expect(page.locator("main")).toContainText(text);
        return;
      }
      if (path === "terms/" || path === "privacy/") {
        const copy = legalCopy[lang];
        const doc = path === "terms/" ? copy.terms : copy.privacy;
        await expect(heading).toHaveText(doc.title);
        await expect(page.locator("main p")).toHaveText([
          doc.updated,
          ...doc.sections.flatMap((s) => s.body),
        ]);
        return;
      }
      if (path === "albums/") {
        await expect(page.locator("main li a")).toHaveText(
          albums.map((a) => a.title[lang]),
        );
        await expect(page.locator("main")).toContainText(
          lang === "el" ? "468 + 40 Έξτρα" : "468 + 40 Extra",
        );
        return;
      }
      if (sectionPaths.includes(path)) {
        const [id, key] = path.split("/").slice(1);
        const a = albums.find((x) => x.id === id)!;
        const section = a.sections.find((x) => x.key === key)!;
        const word = lang === "en" ? "Sticker list" : "Λίστα αυτοκόλλητων";
        await expect(heading).toHaveText(
          `${word} ${section.title[lang]} – ${a.title[lang]}`,
        );
        expect(
          await page
            .locator("tbody tr")
            .evaluateAll((rows) =>
              rows.map((r) => Array.from(r.children, (c) => c.textContent)),
            ),
        ).toEqual(
          a.stickers
            .filter((s) => s.section === key)
            .map((s) => [shown(a.id, s.code), s.name, s.team]),
        );
        return;
      }
      const album = albums.find((a) => path === `albums/${a.id}/`)!;
      expect(await heading.textContent()).toBe(album.title[lang]);
      if (album.status === "coming-soon") {
        await expect(page.locator("table")).toHaveCount(0);
        await expect(page.locator("main p")).toHaveText(
          lang === "en" ? "Coming soon" : "Σύντομα διαθέσιμο",
        );
        return;
      }
      await expect(page.locator("main a.cta")).toHaveAttribute("href", base);
      await expect(page.locator("main li")).toHaveText(
        album.sections.map(
          (s) =>
            `${s.title[lang]} (${album.stickers.filter((row) => row.section === s.key).length})`,
        ),
      );
      expect(
        await page
          .locator("tbody tr")
          .evaluateAll((rows) =>
            rows.map((r) => Array.from(r.children, (c) => c.textContent)),
          ),
      ).toEqual(
        album.stickers.map((s) => [shown(album.id, s.code), s.name, s.team]),
      );
    });
  }
}

test("sitemap lists exactly the public pages and their alternates", async ({
  request,
  page,
}) => {
  const res = await request.get("/sitemap.xml");
  expect(res.status()).toBe(200);
  const entries = await page.evaluate(
    (xml) => {
      const doc = new DOMParser().parseFromString(xml, "application/xml");
      return Array.from(doc.querySelectorAll("url"), (url) => ({
        loc: url.querySelector("loc")?.textContent,
        links: Array.from(
          url.getElementsByTagNameNS("http://www.w3.org/1999/xhtml", "link"),
          (a) => [a.getAttribute("hreflang"), a.getAttribute("href")],
        ),
      }));
    },
    await res.text(),
  );
  const stickerCount = live.reduce((n, a) => n + a.stickers.length, 0);
  // core paths + guides index + 3 guides + one page per sticker, per language
  expect(entries).toHaveLength((paths.length + 4 + stickerCount) * 2);
  for (const path of paths)
    for (const lang of languages)
      expect(entries).toContainEqual({
        loc: home + prefix(lang) + path,
        links: [...languages, "x-default"].map((code) => [
          code,
          home + prefix(code) + path,
        ]),
      });
});

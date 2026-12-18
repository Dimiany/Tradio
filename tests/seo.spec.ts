import { test, expect } from "@playwright/test";
import { loadCatalogue } from "../scripts/catalogue";
import { legalCopy } from "../src/legalCopy";

const albums = loadCatalogue().filter((a) => a.status !== "demo");
const paths = [
  "",
  "terms/",
  "privacy/",
  ...albums.map((a) => `albums/${a.id}/`),
];
const home = "https://tradio.gr/";
const albumHeading = (album: (typeof albums)[number], lang: "el" | "en") => {
  const extra = album.stickers.filter((s) => s.section === "extra").length;
  const base = album.stickers.length - extra;
  const count = extra ? `${base} + ${extra} Extra` : `${base}`;
  const checklist = lang === "el" ? "Λίστα συλλογής" : "Checklist";
  return `${album.title[lang]}: ${checklist} ${count}`;
};
const stickerPaths = albums
  .filter((a) => a.status === "live")
  .flatMap((a) =>
    a.stickers.map(
      (s) => `albums/${a.id}/stickers/${encodeURIComponent(s.code)}/`,
    ),
  );
const languages = ["el", "en"] as const;
const prefix = (lang: string) => (lang === "en" ? "en/" : "");

// Inspect the exported document before any SPA rendering.
test.use({ javaScriptEnabled: false, viewport: { width: 320, height: 640 } });
for (const lang of languages) {
  const base = "/" + prefix(lang);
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
          ).toHaveText(albumHeading(a, lang));
        return;
      }
      if (path === "terms/" || path === "privacy/") {
        const copy = legalCopy[lang];
        const doc = path === "terms/" ? copy.terms : copy.privacy;
        await expect(heading).toHaveText(doc.title);
        await expect(page.locator("main p")).toHaveText([
          doc.updated,
          copy.draft,
          ...doc.sections.flatMap((s) => s.body),
        ]);
        return;
      }
      const album = albums.find((a) => path === `albums/${a.id}/`)!;
      expect(await heading.textContent()).toBe(albumHeading(album, lang));
      if (album.status === "coming-soon") {
        await expect(page.locator("table")).toHaveCount(0);
        await expect(page.locator("main p")).toHaveText(
          lang === "en" ? "Coming soon" : "Σύντομα διαθέσιμο",
        );
        return;
      }
      await expect(page.locator("main a").first()).toHaveAttribute(
        "href",
        base,
      );
      await expect(page.locator("li")).toHaveText(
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
      ).toEqual(album.stickers.map((s) => [s.code, s.name, s.team]));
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
  expect(entries).toHaveLength((paths.length + 1 + stickerPaths.length) * 2);
  for (const path of [...paths, "albums/", ...stickerPaths])
    for (const lang of languages)
      expect(entries).toContainEqual({
        loc: home + prefix(lang) + path,
        links: [...languages, "x-default"].map((code) => [
          code,
          home + prefix(code) + path,
        ]),
      });
});

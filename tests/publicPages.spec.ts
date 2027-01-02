import { test, expect } from "@playwright/test";
import { guideLinks } from "../src/publicLinks";
import { homeAlbums } from "../src/catalogue";

for (const lang of ["el", "en"] as const) {
  const root = lang === "el" ? "/" : "/en/";
  const name = lang === "el" ? "Πίσω" : "Back";
  test(
    "public links and direct visits at 320px (" + lang + ")",
    async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 680 });
      const paths = [
        ...homeAlbums
          .filter((a) => a.status === "live")
          .map((a) => "albums/" + a.id + "/"),
        ...guideLinks.map((g) => "guides/" + g.slug + "/"),
        "about/",
      ];
      for (const path of paths) {
        await page.goto(root + path);
        const link = page.getByRole("link", { name, exact: true });
        await expect(link).toHaveAttribute("href", root);
        expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
          path,
        ).toBe(320);
      }
      await page.getByRole("link", { name, exact: true }).click();
      await expect(page).toHaveURL(root);
    },
  );
  test(
    "back returns to the source checklist (" + lang + ")",
    async ({ page }) => {
      const album = root + "albums/euroleague-2026-27/";
      await page.goto(album);
      for (const path of [
        root + "guides/" + guideLinks[0].slug + "/",
        album + "stickers/245/",
      ]) {
        await page.locator('main a[href="' + path + '"]').click();
        await expect(page).toHaveURL(path);
        await page.getByRole("link", { name, exact: true }).click();
        await expect(page).toHaveURL(album);
      }
    },
  );
}

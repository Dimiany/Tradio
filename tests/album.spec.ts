import { test, expect } from "@playwright/test";

for (const width of [375, 1280]) {
  test("inventory at width " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.goto("/");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true }).first();
    await button("Open album").click();
    await button("Add 1").click();
    await button("Add a pack").click();
    await page.getByLabel("Sticker codes").fill("1, 2, 428");
    await expect(button("Add stickers (3)")).toBeDisabled();
    await page.getByLabel("Sticker codes").fill("1, 2, 2");
    await button("Add stickers (3)").click();
    await expect(page.getByText("2 / 427")).toBeVisible();
    await page.reload();
    await button("Duplicates").click();
    await expect(page.getByText("+1 duplicate")).toHaveCount(2);
    await button("Remove 1").click();
    await expect(page.getByText("+1 duplicate")).toHaveCount(1);
    await button("↶ Undo").click();
    await button("Change album").click();
    await button("Special edition 2026").click();
    await expect(page.getByText("0 / 8")).toBeVisible();
    await button("Add 001").click();
    await button("Ελληνικά").click();
    await expect(page.getByText("Το άλμπουμ μου")).toBeVisible();
    await expect(page.getByText("1 / 8")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}

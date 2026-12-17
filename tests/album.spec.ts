import { test, expect } from "@playwright/test";

for (const width of [375, 1280]) {
  test("inventory at width " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.goto("/en/");
    const button = (name: string | RegExp) =>
      page
        .getByRole("button", { name, exact: typeof name === "string" })
        .first();
    await button("Open album").click();
    await button(/^Mexico, /).click();
    await button(/^MEX 2, Luis Malagón/).click();
    await expect(page.getByText("1 / 980")).toBeVisible();
    await button("Add a pack").click();
    await page.getByLabel("Sticker codes").fill("mex 2, MEX 3-4, MEX 21");
    await expect(button("Add stickers (3)")).toBeDisabled();
    await page.getByLabel("Sticker codes").fill("mex 2, MEX 3-4");
    await button("Add stickers (3)").click();
    await expect(page.getByText("3 / 980")).toBeVisible();
    await page.reload();
    await page.getByRole("tab", { name: "Duplicates 1" }).click();
    await expect(page.getByText("+1 spare")).toHaveCount(1);
    await button("Remove one MEX 2").click();
    await expect(page.getByText("+1 spare")).toHaveCount(0);
    await button("↶ Undo").click();
    await expect(page.getByText("+1 spare")).toHaveCount(1);
    // Search finds players by name across the album, accents ignored.
    await page.getByRole("tab", { name: /^All / }).click();
    await page.getByLabel("Number, player or team").fill("gimenez");
    await expect(button(/^MEX 16, Santiago Giménez/)).toBeVisible();
    await page.getByLabel("Number, player or team").fill("");
    // Quick add takes ranges and reports unknown codes.
    await page.getByLabel("Quick add").fill("bra 1-3, XYZ 9");
    await expect(page.getByText("Not in this album: XYZ 9")).toBeVisible();
    await page.getByLabel("Quick add").fill("bra 1-3");
    await button("Add 3 stickers").click();
    await expect(page.getByText("6 / 980")).toBeVisible();
    await button("Change album").click();
    await button("Sample special edition 2026").click();
    await expect(page.getByText("0 / 8")).toBeVisible();
    await button(/^001\. /).click();
    await button("Ελληνικά").click();
    await expect(page.getByText("Το άλμπουμ μου")).toBeVisible();
    await expect(page.getByText("1 / 8")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}

test("Euroleague 2025-2026 shows team sections, names and zero-padded numbers", async ({
  page,
}) => {
  await page.goto("/en/#albums");
  const button = (name: string | RegExp) =>
    page.getByRole("button", { name, exact: typeof name === "string" }).first();
  await button("Change album").click();
  await button("Panini Euroleague 2025-2026").click();
  await expect(page.getByText("0 / 448")).toBeVisible();
  await page.getByLabel("Quick add").fill("46-48");
  await button("Add 3 stickers").click();
  await expect(page.getByText("3 / 448")).toBeVisible();
  await button(/^Anadolu Efes Istanbul, 3 \/ 17/).click();
  await expect(button(/^046, Shane Larkin/)).toBeVisible();
  await expect(page.getByText("Panini Euroleague 2026-2027")).toBeVisible({
    visible: false,
  });
});

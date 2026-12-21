import { expect, test, type Page } from "@playwright/test";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).first();

/** Follows a second album so the switcher shows a dropdown, not the full list. */
async function followSample(page: Page) {
  await page.goto("/en/#albums");
  await button(page, "Change album").click();
  await button(page, "Add album").click();
  await button(page, "Follow Sample special edition 2026").click();
  await button(page, "Close list").click();
}

for (const width of [1280, 320]) {
  test(`album dropdown switches albums at width ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await followSample(page);

    await button(page, "Change album").click();
    const menu = page.getByRole("menu", { name: "Change album" });
    await expect(menu).toBeVisible();
    await expect(
      menu.getByRole("menuitem", { name: "Panini FIFA World Cup 2026" }),
    ).toBeVisible();
    // The current album is marked for screen readers as well as by colour.
    await expect(menu.getByLabel("Current album")).toHaveCount(1);

    // The panel stays inside the viewport and the page does not scroll sideways.
    const box = (await menu.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);

    await menu
      .getByRole("menuitem", { name: "Sample special edition 2026" })
      .click();
    await expect(menu).toHaveCount(0);
    await expect(page.getByText("0 / 8")).toBeVisible();

    await button(page, "Change album").click();
    await menu
      .getByRole("menuitem", { name: "Panini FIFA World Cup 2026" })
      .click();
    await expect(page.getByText(/^0 \/ 980/)).toBeVisible();
  });
}

test("album dropdown closes with Escape and with a tap outside", async ({
  page,
}) => {
  await followSample(page);
  const menu = page.getByRole("menu", { name: "Change album" });

  await button(page, "Change album").click();
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);

  await button(page, "Change album").click();
  await expect(menu).toBeVisible();
  await page.mouse.click(5, 400);
  await expect(menu).toHaveCount(0);
  // Closing without a choice keeps the current album.
  await expect(page.getByText(/^0 \/ 980/)).toBeVisible();
});

test("manage albums opens the full list from the dropdown", async ({
  page,
}) => {
  await followSample(page);
  await button(page, "Change album").click();
  await button(page, "Manage albums").click();
  await expect(button(page, "Close list")).toBeVisible();
  await expect(button(page, "Add album")).toBeVisible();
});

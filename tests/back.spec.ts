import { test, expect } from "@playwright/test";

for (const width of [375, 1280]) {
  test(
    "Back follows app history and stays in the app on direct entry at " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 820 });
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true }).first();
      const back = button("Back");
      await page.goto("/en/");
      await button("Open album").click();
      await expect(button("Change album")).toBeVisible();
      await expect(back).toHaveCount(0);
      await button("Sign in or create an account").click();
      await expect(back).toBeVisible();
      expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      // A mouse press draws no focus box; the keyboard ring still shows.
      await back.hover();
      await page.mouse.down();
      await expect(back).toBeFocused();
      await expect(back).toHaveCSS("outline-style", "none");
      await page.mouse.move(0, 0);
      await page.mouse.up();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
      await expect(back).toBeFocused();
      await expect(back).toHaveCSS("outline-style", "solid");
      const label = (await back.getByText("Back").boundingBox())!;
      const box = (await back.boundingBox())!;
      expect(
        Math.abs(label.y + label.height / 2 - (box.y + box.height / 2)),
      ).toBeLessThanOrEqual(2);
      await page.keyboard.press("Enter");
      await expect(button("Change album")).toBeVisible();
      await button("Trades").click();
      await button("Sign in or create an account").click();
      await back.click();
      await expect(page).toHaveURL(/#trades$/);
      await expect(page.getByText(/Sign in to find collectors/)).toBeVisible();
      await page.goForward();
      await expect(page).toHaveURL(/#profile$/);
      await back.click();
      await expect(page).toHaveURL(/#trades$/);
      await page.goto("/robots.txt");
      await page.goto("/en/#privacy");
      await back.click();
      await expect(page).toHaveURL(/\/en\/#home$/);
      await page.goto("/robots.txt");
      await page.goto("/en/#chat/requests");
      await back.click();
      await expect(page).toHaveURL(/#chat$/);
      await page.goto("/robots.txt");
      await page.goto("/en/#settings");
      await button("Ελληνικά").click();
      await button("Πίσω").click();
      await expect(page).toHaveURL(/#home$/);
    },
  );
}

test("main tabs keep their content above the phone bar without Back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/en/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const tab = (name: string) =>
    name === "Search"
      ? page.getByRole("tab", { name, exact: true })
      : button(name);
  const bar = page.getByTestId("bottom-menu");
  const footer = page.getByText("Saved on this device", { exact: true });
  for (const name of ["Home", "My Albums", "Search", "Trades", "Messages"]) {
    await tab(name).click();
    await expect(button("Back")).toHaveCount(0);
    await footer.evaluate((e) => e.scrollIntoView({ block: "end" }));
    const last = (await footer.boundingBox())!;
    expect(last.y + last.height).toBeLessThanOrEqual(
      (await bar.boundingBox())!.y,
    );
  }
  await button("My Albums").click();
  await button("Change album").click();
  await expect(button("Back")).toHaveCount(0);
  await button("Close list").click();
  await expect(button("Change album")).toBeVisible();
});

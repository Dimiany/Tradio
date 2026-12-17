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
      await expect(back).toBeVisible();
      expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await back.focus();
      await expect(back).toBeFocused();
      await expect(back).toHaveCSS("outline-style", "solid");
      await page.keyboard.press("Enter");
      await expect(button("Open album")).toBeVisible();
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

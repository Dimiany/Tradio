import { test, expect } from "@playwright/test";
test("Greek navigation keeps the full wordmark at the desktop breakpoint", async ({
  page,
}) => {
  for (const width of [960, 1024]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/#albums");
    const logo = page.getByRole("button", { name: "Tradio", exact: true });
    await expect(logo).toBeVisible();
    const word = logo.getByText("Tradio", { exact: true });
    expect(
      await word.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
    expect((await logo.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  }
});

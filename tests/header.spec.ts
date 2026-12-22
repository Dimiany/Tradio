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

for (const [path, label] of [
  ["/", "Φόρτωση…"],
  ["/en/", "Loading…"],
] as const) {
  test(`the pack mark shows while the app loads (${path})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.route(/\.js(\?|$)/, (route) => route.abort());
    await page.goto(path);
    const boot = page.getByRole("progressbar", { name: label });
    await expect(boot).toBeVisible();
    const box = await page.locator("#boot svg").boundingBox();
    expect(box?.width).toBe(72);
    await page.unroute(/\.js(\?|$)/);
    await page.reload();
    await expect(page.locator("#boot")).toHaveCount(0);
  });
}

import { expect, test } from "@playwright/test";

// On wide screens the album illustration sits beside the account card. The
// Sign in and Create account forms differ in height, so the illustration must
// not follow the card when the visitor switches between them. Guest builds
// show identical forms, so this needs a build with accounts on and no guest
// mode, like the other landing-page specs.
for (const lang of ["en", "el"]) {
  test(`welcome album stays put when the account tab changes (${lang})`, async ({
    page,
  }) => {
    test.skip(
      process.env.LOCAL_ACCOUNTS_TEST !== "1",
      "Requires a build with accounts and no guest mode",
    );
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(lang === "en" ? "/en/#login" : "/#login");
    const scene = page.getByTestId("welcome-scene");
    // The account tabs come first in the page; the album carousel has tabs too.
    const tabs = page.getByRole("tab");
    await expect(scene).toBeVisible();
    const tops: number[] = [];
    for (const index of [0, 1, 0, 1]) {
      await tabs.nth(index).click();
      await page.waitForTimeout(300);
      tops.push(Math.round((await scene.boundingBox())!.y));
    }
    expect(new Set(tops).size, `scene tops ${tops.join(", ")}`).toBe(1);
  });
}

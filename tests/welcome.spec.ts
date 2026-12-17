import { test, expect } from "@playwright/test";

// Guest builds show the app to signed-out visitors, but #login and #signup
// still open the account screens, so the routes are testable without accounts.

test("phones open sign-up on its own screen and Back leaves it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/");
  await page.goto("/en/#signup");
  await expect(page.getByText("Welcome to Tradio")).toBeVisible();
  // The landing page itself is not behind the form.
  await expect(page.getByText("Your spares are")).toHaveCount(0);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page).not.toHaveURL(/#signup/);
  await expect(page.getByText("Welcome to Tradio")).toHaveCount(0);
});

test("a pasted #login link on a phone falls back to the home page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/en/#login");
  await expect(page.getByText("Welcome to Tradio")).toBeVisible();
  const width = await page.evaluate(() => document.body.scrollWidth);
  expect(width).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(/#home$/);
});

test("wide screens keep the form beside the headline", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/en/#login");
  await expect(page.getByText("Welcome to Tradio")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /Your spares are/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Back", exact: true }),
  ).toHaveCount(0);
});

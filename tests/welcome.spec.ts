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
  await expect(page.getByText("Find and trade")).toHaveCount(0);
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
    page.getByRole("heading", { name: /Find and trade/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Back", exact: true }),
  ).toHaveCount(0);
});

// Needs a build with Supabase configured (accounts on, guest mode off), so it runs
// in the accounts workflow. The album_spares RPC is answered by the test itself.
test("public sticker search finds numbers and accented names, and says when results are cut", async ({
  page,
}) => {
  test.skip(
    process.env.LOCAL_ACCOUNTS_TEST !== "1",
    "Requires a build with accounts and no guest mode",
  );
  await page.route("**/rest/v1/rpc/album_spares", async (route) => {
    const cors = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "POST, OPTIONS",
    };
    if (route.request().method() === "OPTIONS")
      return route.fulfill({ status: 204, headers: cors });
    const body = route.request().postDataJSON() as { p_album?: string };
    const rows =
      body.p_album === "euroleague-2025-26"
        ? [{ code: "004", collectors: 3, spares: 5 }]
        : [];
    await route.fulfill({
      status: 200,
      headers: cors,
      contentType: "application/json",
      body: JSON.stringify(rows),
    });
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/en/");
  await page.getByRole("tab", { name: /Euroleague 2025/ }).click();
  const search = page.getByLabel("Search by number, name or team…");
  await expect(search).toBeVisible();
  const card = (name: RegExp) => page.getByRole("button", { name });

  await search.fill("004");
  await expect(card(/^004 Shane Larkin, 3 collectors/)).toBeVisible();

  // Accents and case are ignored; a sticker nobody shares says so.
  await search.fill("CORDÍNIER");
  await expect(
    card(/^036 Isaia Cordinier, No public spares yet/),
  ).toBeVisible();

  await search.fill("zzzzqq");
  await expect(page.getByText("No sticker matches your search.")).toBeVisible();

  await search.fill("a");
  await expect(page.getByTestId("spares-truncated")).toHaveText(
    /^and \d+ more\. Narrow your search\.$/,
  );
});

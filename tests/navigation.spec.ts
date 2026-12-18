import { test, expect } from "@playwright/test";

test("damaged preferences leave the inventory accessible", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("preferences-v1", "{");
    localStorage.setItem(
      "inventory-v1",
      JSON.stringify({ "fifa-world-cup-2026": { "MEX 4": 3 } }),
    );
  });
  await page.goto("/en/");
  await expect(
    page.getByRole("button", { name: "Duplicates 2" }),
  ).toBeVisible();
});

test("legacy stock, filters, guest trades prompt, no guest name and local language", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    if (!localStorage.getItem("preferences-v1"))
      localStorage.setItem(
        "preferences-v1",
        JSON.stringify({ album: "hoops-demo" }),
      );
    if (!localStorage.getItem("inventory-v1"))
      localStorage.setItem(
        "inventory-v1",
        JSON.stringify({ "hoops-demo": { "1": 2, "7": 1 } }),
      );
  });
  await page.goto("/en/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  await button("Duplicates 1").click();
  await expect(
    page.getByRole("button", { name: /^1\. 2 copies/ }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /^7\. / })).toHaveCount(0);
  await button("Trades").click();
  await expect(page.getByText(/Sign in to find collectors/)).toBeVisible();
  await page
    .getByRole("button", { name: "Sign in or create an account" })
    .first()
    .click();
  await expect(page.getByText("Guest display name")).toHaveCount(0);
  await button("Ελληνικά").click();
  await expect(page.getByText("Ανταλλαγές").first()).toBeVisible();
  await page.reload();
  await expect(page.getByText("Ανταλλαγές").first()).toBeVisible();
  await button("Αρχική").click();
  await expect(button("Διπλά 1")).toBeVisible();
  expect(
    JSON.parse(
      await page.evaluate(() => localStorage.getItem("inventory-v1")!),
    ),
  ).toEqual({ "hoops-demo": { "1": 2, "7": 1 } });
});

test("the Scan tab is reachable on a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/en/");
  const scan = page.getByRole("tab", { name: "Scan", exact: true });
  await expect(scan).toBeVisible();
  const bounds = (await scan.boundingBox())!;
  expect(bounds.height).toBeGreaterThanOrEqual(44);
  expect(bounds.width).toBeGreaterThanOrEqual(44);
  // White means active only: the inactive disc rim is burnt orange on every edge.
  const rims = await scan.locator("div").evaluateAll((els) =>
    els
      .map((el) => getComputedStyle(el))
      .filter((c) => c.borderTopWidth === "1px" && c.borderRadius !== "0px")
      .map((c) => [c.borderTopColor, c.borderBottomColor]),
  );
  expect(rims.length).toBeGreaterThan(0);
  expect(rims[0]![0]).toBe("rgb(179, 85, 26)");
  expect(rims[0]![1]).toBe("rgb(179, 85, 26)");
  await page.getByRole("button", { name: "My Albums", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(scan).toBeFocused();
  await expect(scan).toHaveCSS("outline-style", "solid");
  await scan.click();
  await expect(page).toHaveURL(/#scan$/);
  await expect(scan).toHaveAttribute("aria-selected", "true");
  const width = await page.evaluate(() => document.body.scrollWidth);
  expect(width).toBeLessThanOrEqual(320);
});

test("scan drafts stay with their album and pack commit is explicit", async ({
  page,
}) => {
  await page.goto("/en/#scan");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  const codes = page.getByLabel("Sticker codes");
  await codes.fill("MEX 1, mex1, MEX 2");
  await expect(page.getByText("New numbers · 2")).toBeVisible();
  await button("Change album").click();
  await button("Add album").click();
  await button("Follow Sample special edition 2026").click();
  await button("Sample special edition 2026").click();
  await expect(codes).toHaveValue("");
  await button("Change album").click();
  await button("Panini FIFA World Cup 2026").click();
  await expect(codes).toHaveValue("MEX 1, mex1, MEX 2");
  await button("Add stickers (3)").click();
  await button("Home").click();
  await button("Open album").click();
  await expect(page.getByText("2 / 980")).toBeVisible();
  await expect(page.getByRole("tab", { name: "Duplicates 1" })).toBeVisible();
});
test("terms and privacy are readable without an account", async ({ page }) => {
  await page.goto("/en/");
  // From the welcome page the documents open in a dialog over the form.
  await page.getByRole("button", { name: "Privacy notice" }).click();
  await expect(
    page.getByText(/Hellenic Data Protection Authority/),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Close", exact: true })
    .first()
    .click();
  await expect(
    page.getByText(/Hellenic Data Protection Authority/),
  ).toBeHidden();
  await page.getByRole("button", { name: "Terms of use" }).click();
  await expect(page.getByText(/one account per person/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText(/one account per person/)).toBeHidden();
  // Direct links stay readable as pages, with a way back.
  await page.goto("/en/#terms");
  await expect(page.getByText(/one account per person/)).toBeVisible();
  await page.getByRole("button", { name: "Ελληνικά" }).first().click();
  await expect(page.getByText(/Ένας λογαριασμός ανά άτομο/)).toBeVisible();
  await page.getByRole("button", { name: "Κλείσιμο" }).first().click();
  await expect(page.getByText(/Ένας λογαριασμός ανά άτομο/)).toBeHidden();
});

test("the landing address sets the default language and a saved choice wins", async ({
  page,
}) => {
  const home = page.getByRole("button", { name: /^(Home|Αρχική)$/ }).first();
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "el");
  await expect(home).toHaveAccessibleName("Αρχική");
  await page.goto("/en/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(home).toHaveAccessibleName("Home");
  await page
    .getByRole("button", { name: "Ελληνικά", exact: true })
    .first()
    .click();
  await page.goto("/en/");
  await expect(home).toHaveAccessibleName("Αρχική");
});

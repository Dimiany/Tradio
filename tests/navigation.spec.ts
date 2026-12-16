import { test, expect } from "@playwright/test";

test("damaged preferences leave the inventory accessible", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("preferences-v1", "{");
    localStorage.setItem(
      "inventory-v1",
      JSON.stringify({ "hoops-demo": { "4": 3 } }),
    );
  });
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Duplicates 2" }),
  ).toBeVisible();
});

test("legacy stock, filters, demo matches, profile and local language", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    if (!localStorage.getItem("inventory-v1"))
      localStorage.setItem(
        "inventory-v1",
        JSON.stringify({ "hoops-demo": { "1": 2, "7": 1 } }),
      );
  });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  await button("Duplicates 1").click();
  await expect(page.getByText("Sticker #1", { exact: true })).toBeVisible();
  await expect(page.getByText("Sticker #7", { exact: true })).toHaveCount(0);
  await button("Trades").click();
  await expect(page.getByText(/fictional inventories/)).toBeVisible();
  await button("Show numbers").click();
  await expect(page.getByText("You give · #1")).toBeVisible();
  await page
    .getByRole("button", { name: "Sign in or create an account" })
    .click();
  await page.getByLabel("Display name").fill("Athena");
  await button("Save profile").click();
  await expect(page.getByText("Profile saved")).toBeVisible();
  await button("Ελληνικά").click();
  await expect(page.getByText("Γλώσσα")).toBeVisible();
  await page.reload();
  // Builds with an account backend label the guest field "Όνομα επισκέπτη".
  await expect(page.getByLabel(/^(Ψευδώνυμο|Όνομα επισκέπτη)$/)).toHaveValue(
    "Athena",
  );
  await button("Αρχική").click();
  await expect(button("Διπλά 1")).toBeVisible();
  expect(
    JSON.parse(
      await page.evaluate(() => localStorage.getItem("inventory-v1")!),
    ),
  ).toEqual({ "hoops-demo": { "1": 2, "7": 1 } });
});
test("scan drafts stay with their album, pack commit is explicit, undo restores counts", async ({
  page,
}) => {
  await page.goto("/#scan");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  const codes = page.getByLabel("Sticker codes");
  await codes.fill("1, 1, 2");
  await expect(page.getByText("New numbers · 2")).toBeVisible();
  await button("Change album").click();
  await button("Special edition 2026").click();
  await expect(codes).toHaveValue("");
  await button("Change album").click();
  await button("Euroleague 2026–2027 Collection").click();
  await expect(codes).toHaveValue("1, 1, 2");
  await button("Add stickers (3)").click();
  await button("Home").click();
  await expect(page.getByText(/Added · 3/)).toBeVisible();
  await button("Open album").click();
  await button("↶ Undo").click();
  await expect(page.getByText("0 / 427")).toBeVisible();
  await page.goBack();
  await expect(button("Duplicates 0")).toBeVisible();
});

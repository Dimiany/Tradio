import { test, expect } from "@playwright/test";
import { simpleCopy } from "../src/simpleCopy";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.addInitScript(() =>
    localStorage.setItem(
      "preferences-v1",
      JSON.stringify({
        album: "euroleague-2026-27",
        followed: ["euroleague-2026-27"],
      }),
    ),
  );
});

test("clearing entry never edits saved codes, quantities or the other list", async ({
  page,
}) => {
  await page.goto("/en/#albums");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const open = button("Enter duplicates or missing stickers");
  await open.click();
  await expect(page.getByRole("tab", { name: "Full album" })).toHaveCount(0);
  const input = page.getByLabel("Duplicate codes", { exact: true });
  const rows = page.getByTestId("saved-code");
  const add = button("Add");
  await expect(input).not.toHaveAttribute("placeholder", /[0-9]/);
  await input.fill("6,9,54");
  await add.click();
  // Cancelling the question saves nothing and keeps the text.
  await button("Cancel").click();
  await expect(rows).toHaveCount(0);
  await expect(input).toHaveValue("6,9,54");
  await add.click();
  await button("No, only what I enter").click();
  await expect(input).toHaveValue("");
  await button("Back").click();
  await expect(page).toHaveURL(/#albums$/);
  await open.click();
  await expect(input).toHaveValue("");
  await input.fill("12");
  await input.clear();
  await expect(rows).toHaveCount(3);
  await expect(add).toBeDisabled();
  await input.fill("6 x2,12");
  await add.click();
  await expect(rows).toHaveCount(4);
  await expect(rows.first()).toContainText("×3");
  await button("Remove 009").click();
  await button("Cancel").click();
  await expect(rows).toHaveCount(4);
  await button("Remove 009").click();
  await button("Remove").click();
  await expect(rows).toHaveCount(3);
  await page.getByRole("tab", { name: "Missing", exact: true }).click();
  await page.getByLabel("Needed codes").fill("3,3,7");
  await add.click();
  await expect(rows).toHaveCount(2);
  await page.reload();
  await expect(page.getByLabel("Needed codes")).toHaveValue("");
  await expect(rows).toHaveCount(2);
  await page.getByRole("tab", { name: "Duplicates", exact: true }).click();
  await expect(rows).toHaveText([/006.*×3/, /012/, /054/]);
  await page.goBack();
  await expect(page).toHaveURL(/#albums$/);
});

test("200 saved codes have a compact searchable menu and return to Search", async ({
  page,
}) => {
  await page.goto("/en/#search");
  await page
    .getByRole("button", { name: "Enter duplicates or missing stickers" })
    .click();
  const input = page.getByLabel("Duplicate codes", { exact: true });
  await input.fill("1-200");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: "No, only what I enter" }).click();
  const rows = page.getByTestId("saved-code");
  await expect(rows).toHaveCount(10);
  const summary = page.getByRole("button", { name: /200 duplicate codes/ });
  await summary.click();
  await expect(rows).toHaveCount(0);
  await summary.click();
  const menu = page.getByLabel("Saved codes", { exact: true });
  await menu.selectOption("19");
  await expect(rows.last()).toContainText("200");
  await page.getByLabel("Find a code or player").fill("054");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("054");
  await input.fill("999999");
  await expect(
    page.getByRole("button", { name: "Add", exact: true }),
  ).toBeDisabled();
  await expect(summary).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(/#search$/);
});

test("Add stickers opens code entry directly from home and returns there", async ({
  page,
}) => {
  await page.goto("/en/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Add stickers").click();
  await expect(page).toHaveURL(/#albums\/add$/);
  await expect(page.getByLabel("Search stickers")).toHaveCount(0);
  await page.getByLabel("Sticker codes").fill("6");
  await button("Add 1 sticker to the collection").click();
  await button("Yes, I am missing the rest").click();
  await expect(page.getByText("1 sticker added")).toBeVisible();
  await button("Back").click();
  await expect(page.getByTestId("current-album")).toBeVisible();
});

for (const lang of ["el", "en"] as const) {
  test("single saved code in each list " + lang, async ({ page }) => {
    const t = simpleCopy[lang];
    const summary = (el: string, en: string) =>
      page.getByText(lang === "el" ? el : en, { exact: true }).first();
    await page.goto(lang === "el" ? "/#albums" : "/en/#albums");
    await page
      .getByRole("button", { name: t.entry, exact: true })
      .first()
      .click();
    const add = page.getByRole("button", { name: t.add, exact: true });
    const input = page.getByLabel(t.pasteDuplicates, { exact: true });
    await input.fill("245");
    await add.click();
    await page.getByRole("button", { name: t.askOnly }).click();
    await expect(
      summary(
        "1 κωδικός διπλών · 1 διπλό αντίτυπο",
        "1 duplicate code · 1 spare copy",
      ),
    ).toBeVisible();
    await input.fill("245");
    await add.click();
    await expect(
      summary(
        "1 κωδικός διπλών · 2 διπλά αντίτυπα",
        "1 duplicate code · 2 spare copies",
      ),
    ).toBeVisible();
    await page.getByRole("tab", { name: t.missing, exact: true }).click();
    await page.getByLabel(t.pasteMissing, { exact: true }).fill("246");
    await add.click();
    await expect(
      summary("1 κωδικός που λείπει", "1 needed code"),
    ).toBeVisible();
  });
}

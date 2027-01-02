import { expect, test, type Page } from "@playwright/test";

// Every way to record a sticker, in every order that can change how the album
// is tracked. One addition is one copy; only a second copy is a spare.
const id = "fifa-world-cup-2026";
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" }).first();
const tile = (page: Page, code: string) =>
  button(page, new RegExp(`^${code},`));

async function start(
  page: Page,
  stock: Record<string, number> = {},
  mode?: "duplicates" | "missing",
  missing: string[] = [],
) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(
    ([id, stock, mode, missing]) => {
      if (localStorage.getItem("preferences-v1")) return;
      localStorage.setItem(
        "preferences-v1",
        // Page 3 is the Mexico section.
        JSON.stringify({
          album: id,
          followed: [id],
          pages: { [id as string]: 3 },
        }),
      );
      localStorage.setItem(
        "inventory-v1",
        JSON.stringify({ [id as string]: stock }),
      );
      if (mode)
        localStorage.setItem(
          "collection-modes-v1",
          JSON.stringify({ [id as string]: mode }),
        );
      if (missing.length)
        localStorage.setItem(
          "missing-only-v1",
          JSON.stringify({ [id as string]: missing }),
        );
    },
    [id, stock, mode, missing] as const,
  );
  await page.goto("/en/#albums");
}
async function list(page: Page, codes: string, first?: typeof rest) {
  await button(page, "Enter duplicates or missing stickers").click();
  await page.getByLabel("Duplicate codes", { exact: true }).fill(codes);
  await button(page, "Add").click();
  if (first) await first(page);
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await button(page, "Back").click();
}
const saved = (page: Page) =>
  page.evaluate(
    (id) => JSON.parse(localStorage.getItem("inventory-v1") ?? "{}")[id],
    id,
  );
async function expectStock(page: Page, stock: Record<string, number>) {
  await expect.poll(() => saved(page)).toEqual(stock);
  await page.reload();
  await expect(button(page, "Next section")).toBeVisible();
  expect(await saved(page)).toEqual(stock);
}
const rest = (page: Page) => button(page, "Yes, I am missing the rest").click();
const only = (page: Page) => button(page, "No, only what I enter").click();
const full = (page: Page) => page.getByRole("tab", { name: /^Missing/ });

test("first tap in the album, and the rest is missing", async ({ page }) => {
  await start(page);
  await tile(page, "MEX 2").click();
  await expect(
    page.getByText("Are you missing every sticker you do not enter?"),
  ).toBeVisible();
  // Nothing is recorded before the answer, and cancelling records nothing.
  expect(await saved(page)).toEqual({});
  await button(page, "Cancel").click();
  await expect(tile(page, "MEX 2")).toHaveAccessibleName(/Missing/);
  await tile(page, "MEX 2").click();
  await rest(page);
  await expect(tile(page, "MEX 2")).toHaveAccessibleName(/1 copy/);
  await expect(page.getByRole("tab", { name: "Missing 979" })).toBeVisible();
  // Asked once.
  await tile(page, "MEX 4").click();
  await tile(page, "MEX 2").click();
  await expectStock(page, { "MEX 2": 2, "MEX 4": 1 });
});

test("first tap in the album, and only what I enter counts", async ({
  page,
}) => {
  await start(page);
  await tile(page, "MEX 2").click();
  await only(page);
  await expect(tile(page, "MEX 2")).toHaveAccessibleName(/1 copy/);
  await expect(tile(page, "MEX 3")).toHaveAccessibleName(/Not listed/);
  await expect(full(page)).toHaveCount(0);
  await tile(page, "MEX 3").click();
  await expectStock(page, { "MEX 2": 1, "MEX 3": 1 });
  // The choice can change later, without losing anything; undo works.
  await button(page, "Count them").click();
  await expect(page.getByRole("tab", { name: "Missing 978" })).toBeVisible();
  await expect(page.getByText("do not count as missing")).toHaveCount(0);
  await expectStock(page, { "MEX 2": 1, "MEX 3": 1 });
});

test("list a duplicate first, rest missing, then fill the album", async ({
  page,
}) => {
  await start(page);
  await list(page, "MEX 1", rest);
  await expect(page.getByRole("tab", { name: "Missing 979" })).toBeVisible();
  await tile(page, "MEX 2").click();
  await expect(tile(page, "MEX 2")).toHaveAccessibleName(/1 copy/);
  await expectStock(page, { "MEX 1": 2, "MEX 2": 1 });
});

test("list a duplicate, then tap an unlisted sticker", async ({ page }) => {
  await start(page);
  await list(page, "MEX 1", only);
  await expect(full(page)).toHaveCount(0);
  await tile(page, "MEX 2").click();
  await expect(tile(page, "MEX 2")).toHaveAccessibleName(/1 copy/);
  // Reported on 2 January 2027: one tap made the rest of the album missing.
  await expect(full(page)).toHaveCount(0);
  await expect(
    page.getByRole("tab", { name: "My duplicates 1" }),
  ).toBeVisible();
  await tile(page, "MEX 2").click();
  await expect(
    page.getByRole("tab", { name: "My duplicates 2" }),
  ).toBeVisible();
  await expectStock(page, { "MEX 1": 2, "MEX 2": 2 });
});

test("fill the album, then list duplicates, then keep filling", async ({
  page,
}) => {
  await start(page);
  await tile(page, "MEX 2").click();
  await rest(page);
  await expect(tile(page, "MEX 2")).toHaveAccessibleName(/1 copy/);
  await list(page, "MEX 1, MEX 2, MEX 3 x2");
  await expect(full(page)).toBeVisible();
  await tile(page, "MEX 4").click();
  await expectStock(page, { "MEX 1": 2, "MEX 2": 2, "MEX 3": 3, "MEX 4": 1 });
});

test("taking a duplicate off the list keeps the album copy", async ({
  page,
}) => {
  await start(page, { "MEX 1": 2, "MEX 2": 1 });
  await button(page, "Enter duplicates or missing stickers").click();
  await button(page, "Remove MEX 1").click();
  await button(page, "Remove").click();
  await expect.poll(() => saved(page)).toEqual({ "MEX 1": 1, "MEX 2": 1 });
});

test("one copy in an older duplicates list shows as one copy", async ({
  page,
}) => {
  await start(page, { "MEX 1": 2, "MEX 2": 1 }, "duplicates");
  await expect(tile(page, "MEX 2")).toHaveAccessibleName(/1 copy/);
  await expect(
    page.getByRole("tab", { name: "My duplicates 1" }),
  ).toBeVisible();
});

test("a missing list: found, a spare, and back", async ({ page }) => {
  await start(page, {}, "missing", ["MEX 1", "MEX 2"]);
  await page.getByRole("tab", { name: "Missing 2" }).click();
  await expect(page.getByText("Tap the ones you found")).toBeVisible();
  await tile(page, "MEX 1").click();
  await expect(page.getByRole("tab", { name: "Missing 1" })).toBeVisible();
  await page.getByRole("tab", { name: /^All/ }).click();
  await expect(tile(page, "MEX 1")).toHaveAccessibleName(/1 copy/);
  await expect(tile(page, "MEX 2")).toHaveAccessibleName(/Needed/);
  await tile(page, "MEX 1").click();
  await expect(
    page.getByRole("tab", { name: "My duplicates 1" }),
  ).toBeVisible();
  await button(page, "Remove one MEX 1").click();
  await button(page, "Remove one MEX 1").click();
  await expect(page.getByRole("tab", { name: "Missing 2" })).toBeVisible();
  await expect.poll(() => saved(page)).toEqual({});
});

test("list what is missing first, then have all the rest", async ({ page }) => {
  await start(page);
  await button(page, "Enter duplicates or missing stickers").click();
  await page.getByRole("tab", { name: "Missing" }).click();
  await page.getByLabel("Needed codes").fill("MEX 1, MEX 2");
  await button(page, "Add").click();
  const card = page.getByTestId("only-missing");
  await expect(card).toContainText(
    "Are these 2 all the stickers you are missing?",
  );
  await expect(card).toContainText("the other 978 stickers");
  await card
    .getByRole("button", { name: "Yes, I have all the others" })
    .click();
  await expect(card).toHaveCount(0);
  await expect(page.getByTestId("saved-code")).toHaveCount(2);
  await button(page, "Back").click();
  await expect(page.getByRole("tab", { name: "Missing 2" })).toBeVisible();
  await expect(tile(page, "MEX 3")).toHaveAccessibleName(/1 copy/);
});

// Reported on 2 January 2027: an album with gaps showed an empty missing list.
test("the missing list of an album shows what the album is missing", async ({
  page,
}) => {
  await start(page, { "MEX 1": 2, "MEX 2": 1 });
  await button(page, "Enter duplicates or missing stickers").click();
  await page.getByRole("tab", { name: "Missing" }).click();
  await expect(page.getByText("978 needed codes")).toBeVisible();
  await button(page, "Found 00").click();
  await expect(page.getByText("977 needed codes")).toBeVisible();
  const field = page.getByLabel("Needed codes");
  // Not the whole list yet: nothing else changes, except MEX 2 is missing.
  await field.fill("MEX 2, MEX 3");
  await button(page, "Add").click();
  await button(page, "No, I am missing more").click();
  await expect.poll(() => saved(page)).toEqual({ "00": 1, "MEX 1": 2 });
  // The rest of the list joins what was typed before.
  await field.fill("MEX 4");
  await button(page, "Add").click();
  const card = page.getByTestId("only-missing");
  await expect(card).toContainText("Are these 3 all");
  await button(page, "Yes, I have all the others").click();
  await expect(page.getByText("3 needed codes")).toBeVisible();
  const stock = await saved(page);
  expect(Object.keys(stock)).toHaveLength(977);
  expect(stock["MEX 1"]).toBe(2);
  await button(page, "Undo").click();
  await expect.poll(() => saved(page)).toEqual({ "00": 1, "MEX 1": 2 });
});

test("plus and minus on a listed duplicate change spares only", async ({
  page,
}) => {
  await start(page, { "MEX 1": 2 }, "duplicates");
  await tile(page, "MEX 1").click();
  await expect.poll(() => saved(page)).toEqual({ "MEX 1": 3 });
  await expect(full(page)).toHaveCount(0);
  await button(page, /^Remove one.*MEX 1$|^Remove.*MEX 1\b/).click();
  await expectStock(page, { "MEX 1": 2 });
  await button(page, "Remove one MEX 1").click();
  await expectStock(page, { "MEX 1": 1 });
});

test("rapid taps on an unlisted sticker count once each", async ({ page }) => {
  await start(page, { "MEX 1": 2 }, "duplicates");
  // Away from the bottom edge, where the "Change saved" message appears.
  await tile(page, "MEX 2").evaluate((x) =>
    x.scrollIntoView({ block: "center" }),
  );
  await tile(page, "MEX 2").click({ clickCount: 3 });
  await expectStock(page, { "MEX 1": 2, "MEX 2": 3 });
});

test("the Missing tab says how to fill the album, and a tap fills it", async ({
  page,
}) => {
  await start(page, { "MEX 1": 2 });
  await expect(page.getByRole("tab")).toHaveText([/^All/, /^Missing/, /^My/]);
  const hint = page.getByText("Tap the ones you found", { exact: false });
  await expect(hint).toHaveCount(0);
  await page.getByRole("tab", { name: "Missing 979" }).click();
  await expect(hint).toBeVisible();
  await tile(page, "MEX 2").click();
  await expect(tile(page, "MEX 2")).toHaveAccessibleName(/1 copy/);
  await expect(page.getByRole("tab", { name: "Missing 978" })).toBeVisible();
  await full(page).click();
  await expect(tile(page, "MEX 2")).toHaveCount(0);
  await expectStock(page, { "MEX 1": 2, "MEX 2": 1 });
});

test("adding from the album search field", async ({ page }) => {
  await start(page, { "MEX 1": 2 }, "duplicates");
  const field = page.getByLabel("Find or add");
  await field.fill("MEX 2");
  await field.press("Enter");
  await expectStock(page, { "MEX 1": 2, "MEX 2": 1 });
});

test("adding from Search", async ({ page }) => {
  await start(page, { "MEX 1": 2 }, "duplicates");
  await page.goto("/en/#search");
  await page.getByRole("textbox").first().fill("MEX 2");
  await button(page, /^Add.*MEX 2$/).click();
  await expect.poll(() => saved(page)).toEqual({ "MEX 1": 2, "MEX 2": 1 });
});

test("adding a pack of codes, with a repeat", async ({ page }) => {
  await start(page, { "MEX 1": 2 }, "duplicates");
  await page.goto("/en/#albums/add");
  await page.getByLabel("Sticker codes").fill("MEX 1, MEX 2, MEX 3, MEX 3");
  await expect(
    page.getByText(/4 stickers · 2 new · 2 duplicates/),
  ).toBeVisible();
  await button(page, "Add 4 stickers to the collection").click();
  await expect
    .poll(() => saved(page))
    .toEqual({ "MEX 1": 3, "MEX 2": 1, "MEX 3": 2 });
});

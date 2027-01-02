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
  mode?: "duplicates",
) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(
    ([id, stock, mode]) => {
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
    },
    [id, stock, mode] as const,
  );
  await page.goto("/en/#albums");
}
async function list(page: Page, codes: string) {
  await button(page, "Enter duplicates or missing stickers").click();
  await page.getByLabel("Duplicate codes", { exact: true }).fill(codes);
  await button(page, "Add").click();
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
const full = (page: Page) => page.getByRole("tab", { name: /^Missing/ });

test("list a duplicate, then tap an unlisted sticker", async ({ page }) => {
  await start(page);
  await list(page, "MEX 1");
  await expect(full(page)).toHaveCount(0);
  await tile(page, "MEX 2").click();
  await expect(tile(page, "MEX 2")).toHaveAccessibleName(/1 copy/);
  await expect(
    page.getByRole("tab", { name: "My duplicates 1" }),
  ).toBeVisible();
  await expect(full(page)).toBeVisible();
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

test("a copy hidden behind an older duplicates list is not doubled", async ({
  page,
}) => {
  await start(page, { "MEX 1": 2, "MEX 2": 1 }, "duplicates");
  await expect(tile(page, "MEX 2")).toHaveAccessibleName(/Not listed/);
  await tile(page, "MEX 2").click();
  await expect(tile(page, "MEX 2")).toHaveAccessibleName(/1 copy/);
  await expectStock(page, { "MEX 1": 2, "MEX 2": 1 });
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
});

test("rapid taps on an unlisted sticker count once each", async ({ page }) => {
  await start(page, { "MEX 1": 2 }, "duplicates");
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
  await expect(tile(page, "MEX 2")).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Missing 978" })).toBeVisible();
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

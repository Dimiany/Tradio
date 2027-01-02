import { test, expect } from "@playwright/test";

for (const width of [375, 1280]) {
  test("inventory at width " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.goto("/en/");
    const button = (name: string | RegExp) =>
      page
        .getByRole("button", { name, exact: typeof name === "string" })
        .first();
    await button("Open album").click();
    const pickers = page.getByLabel("Sections", { exact: true });
    const picker = pickers.first();
    const previous = page.getByRole("button", { name: "Previous section" });
    const next = page.getByRole("button", { name: "Next section" });
    await expect(pickers).toHaveCount(2);
    await expect(previous).toHaveCount(2);
    await expect(next).toHaveCount(2);
    await expect(previous.last()).toBeDisabled();
    await next.last().click();
    await expect(picker).toHaveValue("1");
    await previous.last().click();
    await expect(picker).toHaveValue("0");
    await expect(button("Previous section")).toBeDisabled();
    await button("Next section").click();
    await expect(picker).toHaveValue("1");
    await page.keyboard.press("ArrowRight");
    await expect(picker).toHaveValue("2");
    await page.keyboard.press("ArrowLeft");
    await expect(picker).toHaveValue("1");
    await page.getByLabel("Find or add").press("ArrowRight");
    await expect(picker).toHaveValue("1");
    await pickers.last().selectOption({ label: "4 · Mexico" });
    await expect(picker).toHaveValue("3");
    await expect(page.getByText(/^Section 4 of .* · 0\/20$/)).toHaveCount(2);
    await expect(button(/^00, /)).toHaveCount(0);
    await button(/^MEX 2, Luis Malagón/).click();
    await button("Yes, I am missing the rest").click();
    await expect(page.getByText("1 / 980")).toBeVisible();
    await button("Add stickers").click();
    await expect(page).toHaveURL(/#albums\/add$/);
    await page.getByLabel("Sticker codes").fill("mex 2, MEX 3-4, MEX 21");
    await expect(button("Add 3 stickers to the collection")).toBeDisabled();
    await page.getByLabel("Sticker codes").fill("mex 2, MEX 3-4");
    await button("Add 3 stickers to the collection").click();
    await button("My Albums").click();
    await expect(page.getByText("3 / 980")).toBeVisible();
    await page.reload();
    await expect(picker).toHaveValue("3");
    await button("Previous section").click();
    await page.getByRole("tab", { name: "My duplicates 1" }).click();
    await expect(pickers).toHaveCount(0);
    await expect(page.getByText("2 copies (1 spare)")).toHaveCount(1);
    await button("Remove one MEX 2").click();
    await expect(page.getByText("2 copies (1 spare)")).toHaveCount(0);
    // Search finds players by name across the album, accents ignored.
    await page.getByRole("tab", { name: /^All / }).click();
    await page.getByLabel("Find or add").fill("gimenez");
    await expect(button(/^MEX 16, Santiago Giménez/)).toBeVisible();
    await expect(pickers).toHaveCount(0);
    await page.getByLabel("Find or add").fill("");
    await expect(picker).toHaveValue("2");
    // Bulk input belongs to the pack screen only.
    await page.getByLabel("Find or add").fill("bra 1-3");
    await expect(button("+1")).toBeDisabled();
    await page.getByLabel("Find or add").press("Enter");
    await expect(page.getByText("3 / 980")).toBeVisible();
    await button("Add stickers").click();
    await expect(page).toHaveURL(/#albums\/add$/);
    await page.getByLabel("Sticker codes").fill("bra 1-3, XYZ 9");
    await expect(button("Add 3 stickers to the collection")).toBeDisabled();
    await page.getByLabel("Sticker codes").fill("bra 1-3");
    await button("Add 3 stickers to the collection").click();
    await button("My Albums").click();
    await expect(page.getByText("6 / 980")).toBeVisible();
    await button("Change album").click();
    await button("Add album").click();
    await button("Follow Sample special edition 2026").click();
    await button("Sample special edition 2026").click();
    await expect(page.getByText("0 / 8")).toBeVisible();
    await expect(picker).toHaveValue("0");
    await picker.selectOption("3");
    await expect(button("Next section")).toBeDisabled();
    await expect(next.last()).toBeDisabled();
    await picker.selectOption("0");
    await button(/^001\. /).click();
    await button("Yes, I am missing the rest").click();
    await button("Ελληνικά").click();
    await expect(
      page.getByRole("heading", { name: "Τα άλμπουμ μου" }),
    ).toBeVisible();
    await expect(page.getByText("1 / 8")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}

test("Euroleague 2025-2026 shows team sections, names and zero-padded numbers", async ({
  page,
}) => {
  await page.goto("/en/#albums");
  const button = (name: string | RegExp) =>
    page.getByRole("button", { name, exact: typeof name === "string" }).first();
  await button("Change album").click();
  await button("Add album").click();
  await button("Follow Panini Euroleague 2025-2026").click();
  await button("Panini Euroleague 2025-2026").click();
  await expect(page.getByText("0 / 448")).toBeVisible();
  await button("Add stickers").click();
  await expect(page).toHaveURL(/#albums\/add$/);
  await page.getByLabel("Sticker codes").fill("46-48");
  await button("Add 3 stickers to the collection").click();
  await button("Yes, I am missing the rest").click();
  await button("My Albums").click();
  await expect(page.getByText("3 / 448")).toBeVisible();
  const picker = page.getByLabel("Sections", { exact: true }).first();
  const option = picker
    .locator("option")
    .filter({ hasText: "Anadolu Efes Istanbul" });
  await picker.selectOption((await option.getAttribute("value")) ?? "");
  await expect(page.getByText(/ · 3\/17$/)).toHaveCount(2);
  await expect(button(/^046, Shane Larkin/)).toBeVisible();
  await expect(page.getByText("Panini Euroleague 2026-2027")).toBeVisible({
    visible: false,
  });
});

test("one touch counts once even if a second click follows", async ({
  browser,
}) => {
  const page = await browser.newPage({ hasTouch: true });
  const start = new Date("2027-01-02T10:00:00Z");
  await page.clock.setFixedTime(start);
  await page.goto("/en/#albums");
  const tile = page.getByRole("button", { name: /^00,/ });
  // Replays a click without a second pointer down.
  const echo = (target = tile) => target.dispatchEvent("click", { detail: 1 });
  await tile.tap();
  await page.getByRole("button", { name: "Yes, I am missing the rest" }).tap();
  await expect(tile).toHaveAccessibleName(/1 copy/);
  await tile.tap();
  await echo();
  await expect(tile).toHaveAccessibleName(/2 copies/);
  await tile.tap();
  await tile.tap();
  await expect(tile).toHaveAccessibleName(/4 copies/);
  const remove = page.getByRole("button", { name: "Remove one 00" });
  await remove.tap();
  await echo(remove);
  await expect(tile).toHaveAccessibleName(/3 copies/);
  await tile.press("Enter");
  await expect(tile).toHaveAccessibleName(/4 copies/);
  // A click alone, later, is a real activation.
  await page.clock.setFixedTime(start.getTime() + 1000);
  await echo();
  await expect(tile).toHaveAccessibleName(/5 copies/);
  await page.close();
});

test("the bottom arrows and menu lead to the start of the section", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/#albums");
  const first = (code: string) =>
    page.getByRole("button", { name: new RegExp(`^${code},`) });
  const menus = page.getByLabel("Sections", { exact: true });
  await menus.first().selectOption({ label: "4 · Mexico" });
  const next = page.getByRole("button", { name: "Next section" }).last();
  await next.scrollIntoViewIfNeeded();
  await expect(first("MEX 1")).not.toBeInViewport();
  await next.click();
  await expect(menus.first()).toHaveValue("4");
  await expect(menus.first()).toBeInViewport({ ratio: 1 });
  await expect(
    page.getByRole("button", { name: /\. Add one$/ }).first(),
  ).toBeInViewport({ ratio: 1 });
  await menus.last().scrollIntoViewIfNeeded();
  await menus.last().selectOption({ label: "4 · Mexico" });
  await expect(first("MEX 1")).toBeInViewport({ ratio: 1 });
  // The top row keeps the page where it is.
  const before = (await menus.first().boundingBox())!.y;
  await page.getByRole("button", { name: "Next section" }).first().click();
  await expect(menus.first()).toHaveValue("4");
  expect((await menus.first().boundingBox())!.y).toBe(before);
});

test("a horizontal swipe turns the section without adding a sticker", async ({
  browser,
}) => {
  const page = await browser.newPage({
    hasTouch: true,
    viewport: { width: 375, height: 812 },
  });
  await page.goto("/en/#albums");
  await page.getByRole("button", { name: "Next section" }).first().click();
  const tile = page.getByRole("button", { name: /^FWC 2,/ });
  await tile.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const box = await tile.boundingBox();
  if (!box) throw Error("Missing sticker");
  const session = await page.context().newCDPSession(page);
  const x = box.x + box.width / 2,
    y = box.y + 30;
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  for (const offset of [24, 55, 90])
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x - offset, y }],
    });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(
    page.getByLabel("Sections", { exact: true }).first(),
  ).toHaveValue("2");
  await expect(page.getByText("0 / 980")).toBeVisible();
  await page.close();
});

test("follow, confirm removal and recover stock at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/en/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const title = "Sample special edition 2026";
  await button("Add album").press("Enter");
  await button("Follow Panini Euroleague 2026-2027").click();
  await expect(
    page.getByText("0 / 468 + 0/40 Extra · 0%").first(),
  ).toBeVisible();
  await button("Add album").click();
  await button("Follow " + title).press("Enter");
  await button(title).click();
  await page.getByRole("button", { name: /^001\. / }).click();
  await button("Yes, I am missing the rest").click();
  await button("Change album").click();
  await button("Manage albums").click();
  await button("Unfollow " + title).click();
  await button("Keep album").click();
  await button("Unfollow " + title).click();
  await button("Unfollow").click();
  // The shelf is saved asynchronously; reload only after it is written.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("preferences-v1") ?? "{}").followed,
      ),
    )
    .not.toContain("special-demo");
  await page.reload();
  await button("Change album").click();
  await button("Manage albums").click();
  await expect(button(title)).toHaveCount(0);
  await button("Add album").click();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await button("Follow " + title).click();
  await button(title).click();
  await expect(page.getByText("1 / 8")).toBeVisible();
  await button("Home").click();
  await button("Add album").click();
  await page
    .getByRole("link", { name: "Can't find your album?" })
    .press("Enter");
  await expect(page).toHaveURL(/#support\/album$/);
  await expect(page.getByText(/Sign in|Guest mode/).first()).toBeVisible();
});

test("a single-album shelf and an empty shelf survive reload in Greek", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/");
  const button = (name: string | RegExp) =>
    page.getByRole("button", { name, exact: typeof name === "string" });
  await button("Προσθήκη άλμπουμ").click();
  await page.getByLabel("Αναζήτηση άλμπουμ").fill("2027");
  await button(/^Προσθήκη .*2027/).click();
  const remove = async (year: string) => {
    await button(new RegExp("^Αφαίρεση .*" + year + "$"))
      .first()
      .click();
    await button("Αφαίρεση").click();
    await expect(button(new RegExp("^Panini .*" + year + "$"))).toHaveCount(0);
    await page.reload();
    await expect(button("Προσθήκη άλμπουμ")).toBeVisible();
  };
  await remove("2026");
  await expect(page.getByText(/0 \/ 468 \+ 0\/40 Extra/).first()).toBeVisible();
  await remove("2027");
  await expect(button(/^Αφαίρεση /)).toHaveCount(0);
  await button("Προσθήκη άλμπουμ").click();
  await expect(
    page.getByRole("link", { name: "Δεν βρίσκεις το άλμπουμ σου;" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

for (const [width, height] of [
  [390, 844],
  // 402 x 874 display with 62 points reserved above the app by iOS.
  [402, 812],
  [320, 640],
] as const) {
  for (const el of [false, true]) {
    test(`mobile album ${width}x${height} ${el ? "el" : "en"}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setSafeAreaInsetsOverride", {
        insets: { bottom: 34 },
      });
      const path = el ? "/" : "/en/";
      const button = (name: string | RegExp) =>
        page.getByRole("button", { name, exact: typeof name === "string" });
      const back = button(el ? "Πίσω" : "Back");
      const home = button(el ? "Αρχική" : "Home");
      const field = page.getByRole("textbox", {
        name: el ? "Βρες ή πρόσθεσε" : "Find or add",
      });
      const duplicates = page.getByRole("tab", {
        name: el ? /^Τα διπλά μου / : /^My duplicates /,
      });
      const all = page.getByRole("tab", { name: el ? /^Όλα / : /^All / });
      await page.goto(path + "#albums");
      const first = button(/^00, /);
      await expect(first).toBeVisible();
      const bar = page.getByTestId("bottom-menu");
      const barTop = async () => (await bar.boundingBox())!.y;
      const bottom = async (locator: typeof first) => {
        const box = (await locator.boundingBox())!;
        return box.y + box.height;
      };
      await expect.poll(() => bottom(bar)).toBe(height);
      expect(await bottom(home)).toBeLessThanOrEqual(height - 34);
      if (width === 390)
        expect(await bottom(first)).toBeLessThanOrEqual(await barTop());
      await expect(back).toHaveCount(0);
      await expect(page.getByRole("textbox")).toHaveCount(1);
      expect((await all.boundingBox())!.y).toBe(
        (await duplicates.boundingBox())!.y,
      );
      const menus = page.getByRole("combobox");
      expect(await bottom(menus.first())).toBeLessThanOrEqual(await barTop());
      expect((await menus.last().boundingBox())!.y).toBeGreaterThan(
        await bottom(first),
      );
      for (
        let n = 0;
        n < 20 && !(await field.evaluate((e) => document.activeElement === e));
        n++
      )
        await page.keyboard.press("Tab");
      await expect(field).toBeFocused();
      await expect(field).toHaveCSS("outline-style", "solid");
      await page.keyboard.type("mex-02");
      await page.keyboard.press("Enter");
      // The first entry asks; focus then returns to the field.
      await button(
        el ? "Ναι, τα υπόλοιπα μου λείπουν" : "Yes, I am missing the rest",
      ).click();
      await expect(field).toHaveValue("");
      await expect(field).toBeFocused();
      await expect(field).toHaveCSS("outline-style", "solid");
      await expect(page.getByText("1 / 980")).toBeVisible();
      const footer = page.getByText(
        el ? "Αποθηκεύεται σε αυτή τη συσκευή" : "Saved on this device",
        { exact: true },
      );
      await footer.evaluate((e) => e.scrollIntoView({ block: "end" }));
      await expect(footer).toBeInViewport({ ratio: 1 });
      expect(await bottom(footer)).toBeLessThanOrEqual(await barTop());
      await page.goto(path + "#profile");
      await expect(back).toBeVisible();

      await page.evaluate(() => {
        localStorage.setItem(
          "preferences-v1",
          JSON.stringify({
            album: "euroleague-2025-26",
            followed: ["euroleague-2025-26"],
          }),
        );
        localStorage.setItem(
          "inventory-v1",
          JSON.stringify({ "euroleague-2025-26": { "350": 1 } }),
        );
      });
      await page.goto(path + "#albums");
      await page.reload();
      await field.fill("350");
      await button("+1").click();
      await expect(field).toHaveValue("");
      await duplicates.click();
      await expect(button(/^350, /)).toBeVisible();
      await all.click();
      await field.fill("351");
      await duplicates.click();
      await expect(field).toHaveValue("351");
      await expect(
        page.getByText(
          el ? 'Δεν βρέθηκαν διπλά για "351"' : 'No duplicates match "351"',
          { exact: true },
        ),
      ).toBeVisible();
      await button(el ? "Καθαρισμός" : "Clear").click();
      await expect(button(/^350, /)).toBeVisible();
      await field.fill("350");
      await expect(duplicates).toBeInViewport({ ratio: 0.99 });
      await button(
        el ? "Καθαρισμός αναζήτησης 350" : "Clear search 350",
      ).click();
      await expect(field).toHaveValue("");
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    });
  }
}

test("tile changes offer undo and the missing list copies to the clipboard", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
  });
  await page.setViewportSize({ width: 375, height: 820 });
  await page.goto("/en/#albums");
  const button = (name: string | RegExp) =>
    page.getByRole("button", { name, exact: typeof name === "string" }).first();
  await button(/^00,/).click();
  await button("Yes, I am missing the rest").click();
  await expect(page.getByText("1 / 980")).toBeVisible();
  await expect(page.getByText("Change saved")).toBeVisible();
  await button("Undo").click();
  await expect(page.getByText("0 / 980")).toBeVisible();
  await expect(page.getByText("Change undone")).toBeVisible();
  await button("Share missing & duplicates").click();
  await expect(page.getByText("List copied")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/^See my duplicates on Tradio!\r?\nhttps:/);
  expect(copied).toContain("Missing (980): 00");
  expect(copied).toContain("https://tradio.gr/en/albums/fifa-world-cup-2026/");
});

test("a regular Toon Star is added and removed in its own section", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const id = "euroleague-2026-27";
    if (localStorage.getItem("preferences-v1")) return;
    localStorage.setItem(
      "preferences-v1",
      JSON.stringify({ album: id, followed: [id], pages: {} }),
    );
    localStorage.setItem(
      "inventory-v1",
      JSON.stringify({ [id]: { "001": 1, "233": 1 } }),
    );
  });
  await page.goto("/en/#albums");
  const picker = page.getByLabel("Sections", { exact: true }).first();
  await picker.selectOption({ label: "17 · Toon Stars" });
  const tile = page.getByRole("button", { name: /^233,/ });
  const minus = page.getByRole("button", { name: "Remove one 233" });
  await expect(tile).toHaveAccessibleName(/1 copy/);
  await minus.click();
  await expect(minus).toHaveCount(0);
  await expect(tile).toHaveAccessibleName(/Missing/);
  // Search shows the same tile, with the same minus.
  await page.getByLabel("Find or add").fill("233");
  await tile.click();
  await expect(minus).toBeVisible();
});

test("Euroleague Extra rows show S/SR codes, odds and search by printed code", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/");
  const button = (name: string | RegExp) =>
    page.getByRole("button", { name, exact: typeof name === "string" }).first();
  await button("Add album").click();
  await button("Follow Panini Euroleague 2026-2027").click();
  await button("Panini Euroleague 2026-2027").click();
  await expect(page.getByText(/0 \/ 468 \+ 0\/40 Extra/).first()).toBeVisible();
  const picker = page.getByLabel("Sections", { exact: true }).first();
  await picker.selectOption({ label: "31 · Extra Stickers" });
  await expect(page.getByText("Extra Stickers · 40 variants")).toBeVisible();
  await expect(page.getByText(/not needed to complete the 468/)).toBeVisible();
  await expect(
    page.getByText(/1 in 50 packets, Super-Rare 1 in 150/),
  ).toBeVisible();
  // The regular sticker is not repeated here; it has its own section.
  await expect(button(/^250,/)).toHaveCount(0);
  await expect(
    button(/^S250, T\.J\. Shorts, Rare, 1 in 50 packets/),
  ).toBeVisible();
  await expect(
    button(/^SR250, T\.J\. Shorts, Super-Rare, 1 in 150 packets/),
  ).toBeVisible();
  await expect(page.getByText("486", { exact: true })).toHaveCount(0);
  const rareBox = await button(/^S250, T/).boundingBox();
  const superBox = await button(/^SR250, T/).boundingBox();
  expect(rareBox?.height).toBe(superBox?.height);
  // Adding the Rare Extra keeps completion at 0/468, Extra moves to 1/40.
  await button(/^S250, T\.J\. Shorts, Rare/).click();
  await button("Yes, I am missing the rest").click();
  await expect(page.getByText(/0 \/ 468 \+ 1\/40 Extra/).first()).toBeVisible();
  // Search by printed code and by name lands on the same collector row.
  await page.getByLabel("Find or add").fill("SR250");
  await expect(
    button(/^S250, T\.J\. Shorts, Rare, 1 in 50 packets/),
  ).toBeVisible();
  await expect(
    button(/^SR250, T\.J\. Shorts, Super-Rare, 1 in 150 packets/),
  ).toBeVisible();
  await page.getByLabel("Find or add").fill("Shorts");
  await expect(button(/^250, T\.J\. Shorts, Valencia Basket/)).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

// Reported on 2 January 2027: 233-252 were listed under "Extra, not needed".
test("Missing lists regular Toon Stars in order and only S/SR under Extra", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const id = "euroleague-2026-27";
    if (localStorage.getItem("preferences-v1")) return;
    localStorage.setItem(
      "preferences-v1",
      JSON.stringify({ album: id, followed: [id], pages: {} }),
    );
    localStorage.setItem(
      "inventory-v1",
      JSON.stringify({ [id]: { "234": 1 } }),
    );
  });
  await page.goto("/en/#albums");
  await page.getByRole("tab", { name: "Missing 467 + 40 Extra" }).click();
  const names = await page
    .getByRole("button", { name: /Add one$/ })
    .evaluateAll((all) =>
      all.map((x) => x.getAttribute("aria-label")!.split(",")[0]!),
    );
  expect(names).toHaveLength(507);
  // In place between the clubs, without the one already stuck in.
  expect(names.slice(231, 235)).toEqual(["232", "233", "235", "236"]);
  expect(names[466]).toBe("468");
  expect(names.slice(467).every((name) => /^SR?2/.test(name))).toBe(true);
  // A tap sticks it in. It leaves the list when the filter is chosen again.
  await page.getByRole("button", { name: /^233,/ }).click();
  await expect(
    page.getByRole("button", { name: /^233,/ }),
  ).toHaveAccessibleName(/1 copy/);
  await page.getByRole("tab", { name: /^Missing/ }).click();
  await expect(page.getByRole("button", { name: /^233,/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^S233,/ })).toBeVisible();
  await expect(
    page.getByRole("tab", { name: "Missing 466 + 40 Extra" }),
  ).toBeVisible();
});

test("simple duplicates-only and missing-only lists", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Καταχώριση διπλών ή ελλείψεων", exact: true })
    .first()
    .click();
  await expect(page.getByText("Καταχώριση διπλών και ελλείψεων")).toBeVisible();
  await page.getByLabel("Κωδικοί διπλών").fill("MEX 2 x2, MEX 3");
  await expect(page.getByTestId("saved-code")).toHaveCount(0);
  await page.getByRole("button", { name: "Προσθήκη" }).click();
  await page.getByRole("button", { name: "Όχι, μόνο όσα γράφω" }).click();
  await expect(page.getByText("Αποθηκεύτηκε")).toBeVisible();
  await page.getByRole("button", { name: "Πίσω" }).click();
  await expect(
    page.getByText(/2 κωδικοί διπλών · 3 διπλά αντίτυπα/).first(),
  ).toBeVisible();
  await expect(page.getByTestId("current-album")).not.toContainText("%");
  await page
    .getByRole("button", { name: "Καταχώριση διπλών ή ελλείψεων" })
    .first()
    .click();
  await page.getByRole("tab", { name: "Ελλείψεις" }).click();
  // A sticker with spares cannot be missing.
  await page.getByLabel("Κωδικοί που λείπουν").fill("MEX 2, MEX 4");
  await expect(page.getByRole("alert")).toHaveText(/Έχεις διπλά από: MEX 2\./);
  await expect(page.getByRole("button", { name: "Προσθήκη" })).toBeDisabled();
  await page.getByLabel("Κωδικοί που λείπουν").fill("MEX 4, MEX 5");
  await page.getByRole("button", { name: "Προσθήκη" }).click();
  await expect(page.getByText("Αποθηκεύτηκε")).toBeVisible();
  await page.reload();
  await expect(page.getByText(/2 κωδικοί που λείπουν/).first()).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

for (const [installed, height, padding] of [
  [true, 812, 4],
  [false, 812, 34],
  [true, 874, 20],
] as const) {
  test(
    "iPhone bottom menu installed=" + installed + " viewport=" + height,
    async ({ browser }) => {
      const page = await browser.newPage({
        userAgent:
          "Mozilla/5.0 (iPhone; CPU iPhone OS 26_3 like Mac OS X) AppleWebKit/605.1.15",
        viewport: { width: 402, height },
        screen: { width: 402, height: 874 },
        hasTouch: true,
      });
      try {
        await page.addInitScript(
          (flag) =>
            Object.defineProperty(navigator, "standalone", { value: flag }),
          installed,
        );
        const session = await page.context().newCDPSession(page);
        await session.send("Emulation.setSafeAreaInsetsOverride", {
          insets: { top: 62, bottom: 34 },
        });
        await page.goto("/");
        const menu = page.getByTestId("bottom-menu");
        await expect(menu).toHaveCSS("padding-bottom", padding + "px");
        await expect
          .poll(() => menu.evaluate((el) => el.getBoundingClientRect().bottom))
          .toBe(height);
      } finally {
        await page.close();
      }
    },
  );
}

test("home swipes between followed albums without opening the album", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "standalone", { value: true }),
  );
  await page.addInitScript(() =>
    localStorage.setItem(
      "preferences-v1",
      JSON.stringify({
        album: "fifa-world-cup-2026",
        followed: [
          "fifa-world-cup-2026",
          "euroleague-2025-26",
          "euroleague-2026-27",
        ],
      }),
    ),
  );
  await page.goto("/en/");
  await expect(page.getByRole("button", { name: /^Panini / })).toHaveText([
    /Euroleague 2026-2027/,
    /World Cup 2026/,
    /Euroleague 2025-2026/,
  ]);
  const hero = page.getByTestId("current-album");
  await expect(page.getByTestId("album-swipe")).toHaveCSS(
    "touch-action",
    "pan-y pinch-zoom",
  );
  await expect(hero).toContainText("980");
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setTouchEmulationEnabled", { enabled: true });
  async function swipe(x: number, end: number, cancel = false, edge = false) {
    const bounds = await hero.boundingBox();
    if (!bounds) throw Error("No album");
    const y = bounds.y + 45;
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y }],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: end, y }],
    });
    await expect
      .poll(async () => Math.round((await hero.boundingBox())!.x - bounds.x))
      .toBe(edge ? Math.round((end - x) / 4) : end - x);
    await session.send("Input.dispatchTouchEvent", {
      type: cancel ? "touchCancel" : "touchEnd",
      touchPoints: [],
    });
  }
  const before = await hero.boundingBox();
  await swipe(90, 180, true);
  await expect.poll(async () => (await hero.boundingBox())?.x).toBe(before?.x);
  await expect(hero).toContainText("980");
  const dot = (n: number) =>
    page.getByRole("button", { name: new RegExp(`^Album ${n} of 3: `) });
  const at = async (n: number) => {
    await expect(dot(n)).toHaveAttribute("aria-selected", "true");
    await expect
      .poll(async () => (await hero.boundingBox())?.x)
      .toBe(before?.x);
  };
  await at(2);
  await swipe(300, 90);
  await expect(hero).toContainText("2025");
  await at(3);
  // The last album has nothing to its right: the swipe springs back.
  await swipe(300, 90, false, true);
  await at(3);
  await expect(hero).toContainText("2025");
  await swipe(90, 300);
  await expect(hero).toContainText("980");
  await at(2);
  await swipe(90, 300);
  await at(1);
  await expect(hero).toContainText("2026-2027");
  // And the first has nothing to its left.
  await swipe(90, 300, false, true);
  await at(1);
  await dot(3).click();
  await at(3);
  await expect(hero).toContainText("2025");
  await expect(page.getByText("Share missing & duplicates")).toHaveCount(0);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Enter duplicates or missing stickers" }),
  ).toBeVisible();
  await expect(page.getByText(/Greeklish works too/)).toHaveCount(0);
});

test("an older tab changing FIFA pages cannot erase a new EuroLeague follow", async ({
  page,
  context,
}) => {
  const old = await context.newPage();
  const title = "Panini Euroleague 2026-2027";
  const remove = page.getByRole("button", { name: "Unfollow " + title });
  await old.goto("/en/#albums");
  await old.getByRole("button", { name: "Next section" }).first().waitFor();
  // Keep this tab stale as with a suspended app missing storage events.
  await old.evaluate(() =>
    window.addEventListener(
      "storage",
      (e) => e.stopImmediatePropagation(),
      true,
    ),
  );
  await page.goto("/en/");
  await page.getByRole("button", { name: "Add album", exact: true }).click();
  await page
    .getByRole("button", { name: "Follow " + title, exact: true })
    .click();
  await expect(remove).toBeVisible();
  await old.getByRole("button", { name: "Next section" }).first().click();
  await expect
    .poll(() =>
      old.evaluate(
        () =>
          JSON.parse(localStorage.getItem("preferences-v1") ?? "{}").pages?.[
            "fifa-world-cup-2026"
          ],
      ),
    )
    .toBe(1);
  await page.reload();
  await expect(remove).toBeVisible();
  await old.close();
});

test("album banner keeps progress and links to filtered lists", async ({
  page,
}) => {
  await page.goto("/en/");
  const card = page.getByTestId("current-album");
  await expect(card.getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "0",
  );
  await card.getByRole("button", { name: "Missing 980" }).click();
  await expect(page.getByRole("tab", { name: "Missing 980" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

for (const width of [320, 390, 1280]) {
  test(
    "remove target never adds a copy at width " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 820 });
      await page.addInitScript(() => {
        const album = "euroleague-2026-27";
        localStorage.setItem(
          "preferences-v1",
          JSON.stringify({ album, followed: [album] }),
        );
        localStorage.setItem(
          "inventory-v1",
          JSON.stringify({ [album]: { "001": 2, "486": 2 } }),
        );
      });
      await page.goto("/en/#albums");
      for (const [shown, code] of [
        ["001", "001"],
        ["S250", "486"],
      ] as const) {
        if (shown === "S250") await page.getByLabel("Find or add").fill(shown);
        const remove = page.getByRole("button", {
          name: "Remove one " + shown,
          exact: true,
        });
        await remove.evaluate((el) => el.scrollIntoView({ block: "center" }));
        const box = await remove.boundingBox();
        expect(box?.width).toBeGreaterThanOrEqual(44);
        expect(box?.height).toBeGreaterThanOrEqual(44);
        const quantity = () =>
          page.evaluate(
            (k) =>
              JSON.parse(localStorage.getItem("inventory-v1") ?? "{}")[
                "euroleague-2026-27"
              ][k],
            code,
          );
        await remove.click({ position: { x: 7, y: 19 } });
        await expect.poll(quantity).toBe(1);
        await page
          .getByRole("button", { name: new RegExp("^" + shown + ",") })
          .click({ position: { x: 8, y: 54 } });
        await expect.poll(quantity).toBe(2);
      }
    },
  );
}

test("a duplicate looks collected, with only its spares in red", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/#albums");
  const tile = (code: string) =>
    page.getByRole("button", { name: new RegExp(`^${code},`) });
  const card = (code: string) => tile(code).locator("> div");
  await tile("00").click();
  await page.getByRole("button", { name: /^Ναι, / }).click();
  await expect(tile("00")).toContainText("✓ 1 αντίτυπο");
  const look = (code: string) =>
    card(code).evaluate((node) => {
      const s = getComputedStyle(node);
      return [s.backgroundColor, s.borderTopColor, s.borderTopStyle];
    });
  const collected = await look("00");
  expect(collected[0]).toBe("rgb(221, 239, 229)");
  await tile("00").click();
  await expect(tile("00")).toHaveAccessibleName(/2 αντίτυπα \(1\sδιπλό\)/);
  expect(await look("00")).toEqual(collected);
  const spare = tile("00").getByText(/^\(1\sδιπλό\)$/);
  await expect(spare).toHaveCSS("color", "rgb(179, 22, 27)");
  await expect(tile("00").getByText(/^✓ 2 αντίτυπα/)).not.toHaveCSS(
    "color",
    "rgb(179, 22, 27)",
  );
  await page.getByRole("tab", { name: /^Τα διπλά μου / }).click();
  expect(await look("00")).toEqual(collected);
});

// Reported on 2 January 2027: 180 and 232 were recorded right after 179 and 231.
test("a second tap in a filtered list never reaches the next sticker", async ({
  browser,
}) => {
  const page = await browser.newPage({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  await page.goto("/en/#albums");
  const tile = (n: number) =>
    page.getByRole("button", { name: new RegExp(`^MEX ${n},`) });
  const tab = (name: RegExp) => page.getByRole("tab", { name });
  await page
    .getByLabel("Sections", { exact: true })
    .first()
    .selectOption({ label: "4 · Mexico" });
  await tile(1).tap();
  await page.getByRole("button", { name: "Yes, I am missing the rest" }).tap();
  await expect(tab(/^Missing 979$/)).toBeVisible();
  await tab(/^Missing/).tap();
  await expect(tile(1)).toHaveCount(0);
  await tile(5).scrollIntoViewIfNeeded();
  const before = (await tile(5).boundingBox())!;
  const spot = [before.x + 20, before.y + 50] as const;
  await page.touchscreen.tap(...spot);
  await expect(tile(5)).toHaveAccessibleName(/1 copy/);
  expect(await tile(5).boundingBox()).toEqual(before);
  await expect(tab(/^Missing 978$/)).toBeVisible();
  await expect(page.getByText("978 stickers found")).toBeVisible();
  await page.touchscreen.tap(...spot);
  await expect(tile(5)).toHaveAccessibleName(/2 copies/);
  await expect(tile(6)).toHaveAccessibleName(/Missing/);
  // A wrong tap can be taken back in place.
  const remove = page.getByRole("button", { name: "Remove one MEX 5" });
  await remove.tap();
  await remove.tap();
  await expect(tile(5)).toHaveAccessibleName(/Missing/);
  await tile(5).tap();
  await expect(tile(5)).toHaveAccessibleName(/1 copy/);
  // Choosing the filter again refreshes the list.
  await tab(/^Missing/).tap();
  await expect(tile(5)).toHaveCount(0);

  // The same holds for minus in the duplicates.
  await tab(/^All/).tap();
  await tile(1).tap();
  await tile(5).tap();
  await tab(/^My duplicates 2$/).tap();
  await page.getByRole("button", { name: "Remove one MEX 1" }).tap();
  await expect(tile(1)).toHaveAccessibleName(/1 copy/);
  await expect(tile(5)).toHaveAccessibleName(/2 copies/);
  await expect(page.getByText("1 sticker found")).toBeVisible();
  await tab(/^All/).tap();
  await tab(/^My duplicates 1$/).tap();
  await expect(tile(1)).toHaveCount(0);
  await page.close();
});

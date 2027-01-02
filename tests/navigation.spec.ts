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

test("the Search tab is reachable on a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/en/");
  const search = page.getByRole("button", { name: "Search", exact: true });
  await expect(search).toBeVisible();
  const bounds = (await search.boundingBox())!;
  expect(bounds.height).toBeGreaterThanOrEqual(44);
  expect(bounds.width).toBeGreaterThanOrEqual(44);
  const disc = search.getByTestId("search-disc");
  await expect(disc.locator("svg").last().locator("..")).toHaveCSS(
    "z-index",
    "1",
  );
  const circle = (await disc.boundingBox())!;
  expect(circle.width).toBe(60);
  expect(circle.height).toBe(circle.width);
  expect(circle.x + circle.width / 2).toBeCloseTo(160);
  const ring = await disc.evaluate((el) => getComputedStyle(el).borderTopColor);
  await expect(disc).toHaveCSS("border-top-width", "2px");
  expect(
    await search.evaluate(
      (el) => el.parentElement!.getBoundingClientRect().bottom,
    ),
  ).toBe(640);
  await page.getByRole("button", { name: "My Albums", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(search).toBeFocused();
  await expect(search).toHaveCSS("outline-style", "solid");
  await search.click();
  await expect(page).toHaveURL(/#search$/);
  await expect(search).toHaveAttribute("aria-current", "page");
  await expect(disc).not.toHaveCSS("border-top-color", ring);
  await expect(disc).toHaveCSS("border-top-width", "2px");
  await expect(page.getByLabel("Search stickers")).toHaveCSS(
    "box-shadow",
    "none",
  );
  const field = page.getByLabel("Search stickers");
  await expect(field).not.toBeFocused();
  await field.click();
  await expect(field).toBeFocused();
  const width = await page.evaluate(() => document.body.scrollWidth);
  expect(width).toBeLessThanOrEqual(320);
});

test("old #scan links open Search and a pack is added in one tap", async ({
  page,
}) => {
  await page.goto("/en/#scan");
  await expect(page).toHaveURL(/#search$/);
  const field = page.getByLabel("Search stickers");
  await field.fill("MEX 1, mex1, MEX 2, 99999");
  await expect(
    page.getByText("3 stickers · 2 new · 1 duplicate"),
  ).toBeVisible();
  await expect(page.getByText("Not in this album: 99999")).toBeVisible();
  const addAll = page.getByRole("button", {
    name: "Add 3 stickers to the collection",
  });
  await expect(addAll).toBeDisabled();
  await field.fill("MEX 1, mex1, MEX 2");
  await addAll.click();
  await page
    .getByRole("button", { name: "Yes, I am missing the rest" })
    .click();
  await expect(page.getByText("3 stickers added")).toBeVisible();
  await expect(field).toHaveValue("");
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page
    .getByRole("button", { name: "Continue album", exact: true })
    .click();
  await expect(page.getByText("2 / 980")).toBeVisible();
  await expect(
    page.getByRole("tab", { name: "My duplicates 1" }),
  ).toBeVisible();
});

test("search finds a sticker by a Greek name and adjusts it", async ({
  page,
}) => {
  await page.goto("/#search");
  const field = page.getByLabel("Αναζήτηση αυτοκόλλητων");
  await field.fill("μέσι");
  await expect(page.getByText("Lionel Messi")).toBeVisible();
  const add = page.getByRole("button", { name: "Πρόσθεσε ένα ARG 17" });
  await add.click();
  await page
    .getByRole("button", { name: "Ναι, τα υπόλοιπα μου λείπουν" })
    .click();
  await expect(page.getByLabel("ARG 17: 1 αντίτυπο")).toBeVisible();
  await add.click();
  await expect(page.getByText("1 διπλό", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Διπλά 1" }).click();
  await expect(page.getByText("Lionel Messi")).toBeVisible();
  await page.getByRole("button", { name: "Αφαίρεσε ένα ARG 17" }).click();
  await expect(page.getByText("Κανένα διπλό εδώ.")).toBeVisible();
  // Filters browse without typing.
  await page.getByRole("button", { name: "Καθαρισμός αναζήτησης" }).click();
  await page.getByRole("tab", { name: /^Λείπουν/ }).click();
  await expect(page.getByText(/^\d+ αυτοκόλλητα$/)).toBeVisible();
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

test("the landing address takes precedence over a previous language choice", async ({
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
  await expect(page).toHaveURL("/");
  await expect(home).toHaveAccessibleName("Αρχική");
  await page.goto("/en/");
  await expect(home).toHaveAccessibleName("Home");
  await page
    .getByRole("button", { name: "Trades", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Ελληνικά", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL("/#trades");
  await page.goBack();
  await expect(page).toHaveURL("/");
  await expect(home).toHaveAccessibleName("Αρχική");
  await page.goForward();
  await expect(page).toHaveURL("/#trades");
});

test("Greek tab labels stay on one line and every control is 44 px at 320", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const hash of ["", "#albums", "#search", "#trades", "#chat"]) {
    await page.goto("/" + hash);
    await expect(page.getByRole("button", { name: "Αρχική" })).toBeVisible();
    const bar = await page.evaluate(() =>
      ["Αρχική", "Άλμπουμ", "Αναζήτηση", "Ανταλλαγές", "Μηνύματα"].map((w) => {
        const label = Array.from(
          document.querySelectorAll("div[dir=auto]"),
        ).find(
          (e) =>
            e.textContent === w &&
            e.getBoundingClientRect().top > window.innerHeight - 120,
        );
        if (!label) return `${w}: missing`;
        const style = getComputedStyle(label);
        const line =
          parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2;
        const lines = label.getBoundingClientRect().height / line;
        return `${w}: ${Math.round(lines)}`;
      }),
    );
    expect(bar).toEqual([
      "Αρχική: 1",
      "Άλμπουμ: 1",
      "Αναζήτηση: 1",
      "Ανταλλαγές: 1",
      "Μηνύματα: 1",
    ]);
    const small = await page.evaluate(() =>
      Array.from(
        document.querySelectorAll(
          "button,a,[role=button],[role=link],[role=tab],input,select,textarea",
        ),
      )
        .map((e) => [e, e.getBoundingClientRect()] as const)
        .filter(([, r]) => r.width > 0 && (r.width < 44 || r.height < 44))
        .map(
          ([e, r]) =>
            `${e.getAttribute("aria-label") ?? e.textContent} ${Math.round(r.width)}x${Math.round(r.height)}`,
        ),
    );
    expect(small, hash || "#home").toEqual([]);
  }
});

test("opening Search by touch never focuses the field before a tap", async ({
  browser,
}) => {
  const page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  try {
    await page.addInitScript(() =>
      document.addEventListener("focusin", (event) => {
        if (
          event.target instanceof HTMLElement &&
          event.target.id === "sticker-search"
        )
          document.documentElement.dataset.searchFocused = "yes";
      }),
    );
    await page.goto("/");
    const tab = page.getByRole("button", { name: "Αναζήτηση", exact: true });
    await tab.tap();
    const field = page.getByLabel("Αναζήτηση αυτοκόλλητων");
    await expect(
      page.getByRole("heading", { name: "Βρες αυτοκόλλητα" }),
    ).toBeVisible();
    await expect(field).toBeVisible();
    const albumLabel = page.getByText("Επίλεξε άλμπουμ:", { exact: true });
    const albums = page.getByRole("tablist", { name: "Άλμπουμ", exact: true });
    await expect(albumLabel).toBeVisible();
    await expect(albums).toBeVisible();
    const top = (element: typeof field) =>
      element.evaluate((node) => node.getBoundingClientRect().top);
    expect(await top(albumLabel)).toBeLessThan(await top(albums));
    expect(await top(albums)).toBeLessThan(await top(field));
    await page.getByRole("tab", { name: /^Λείπουν/ }).tap();
    await expect(page.getByText(/^\d+ αυτοκόλλητα$/)).toBeVisible();
    await expect(page.locator("html")).not.toHaveAttribute(
      "data-search-focused",
      "yes",
    );
    await field.tap();
    await expect(field).toBeFocused();
    await expect(page.locator("html")).toHaveAttribute(
      "data-search-focused",
      "yes",
    );
    await page.reload();
    await expect(field).toBeVisible();
    await expect(field).not.toBeFocused();
  } finally {
    await page.close();
  }
});

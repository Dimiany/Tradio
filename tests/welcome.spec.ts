import { copy } from "../src/copy";
import { guideLinks, publicLinksCopy } from "../src/publicLinks";
import { test, expect, type Page } from "@playwright/test";

test("rotating notifications and albums keep the following section in place", async ({
  page,
}) => {
  test.skip(
    process.env.LOCAL_ACCOUNTS_TEST !== "1",
    "Needs the public welcome page",
  );
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/en/");
  const heading = page.getByRole("heading", {
    name: "Find stickers and cards",
    exact: true,
  });
  await expect(heading).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const position = () =>
    heading.evaluate((node) => node.getBoundingClientRect().top);
  const maria = page.getByText("Maria proposed a 10 for 10 swap", {
    exact: true,
  });
  const john = page.getByText("John has 5 stickers you are missing", {
    exact: true,
  });
  const shown = (item: typeof maria) =>
    item.evaluateAll((nodes) =>
      nodes.some((node) => {
        for (let el: Element | null = node; el; el = el.parentElement) {
          if (Number(getComputedStyle(el).opacity) < 0.9) return false;
        }
        return true;
      }),
    );
  await expect.poll(() => shown(maria)).toBe(true);
  const start = await position();
  await expect.poll(() => shown(john), { timeout: 8000 }).toBe(true);
  expect(await position()).toBe(start);
  await expect.poll(() => shown(maria), { timeout: 8000 }).toBe(true);
  expect(await position()).toBe(start);
});

test("language switch keeps the route and updates the public address", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?from=test#login");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  await button("English").click();
  await expect(page).toHaveURL("/en/?from=test#login");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://tradio.gr/en/",
  );
  await expect(page).toHaveTitle(/Sticker swaps/);
  await page.reload();
  await button("Ελληνικά").click();
  await expect(page).toHaveURL("/?from=test#login");
  await expect(page.locator("html")).toHaveAttribute("lang", "el");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://tradio.gr/",
  );
  await page.goto("/en/");
  await expect(button("Ελληνικά")).toBeVisible();
});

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

test("the Tradio logo on the sign-in screen opens the home page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/#login");
  await expect(page.getByText("Welcome to Tradio")).toBeVisible();
  await page.getByRole("link", { name: "Tradio", exact: true }).click();
  await expect(page).toHaveURL(/#home$/);
  await expect(page.getByText("Welcome to Tradio")).toHaveCount(0);
});

for (const [lang, base] of [
  ["el", "/"],
  ["en", "/en/"],
] as const)
  test(`the rendered welcome page links to the public pages (${lang})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(base + "#login");
    // Real <a href> elements: search engines follow nothing else.
    const paths = [
      "albums/euroleague-2026-27/",
      "albums/fifa-world-cup-2026/",
      "albums/euroleague-2025-26/",
      ...guideLinks.map((g) => `guides/${g.slug}/`),
      "about/",
    ];
    for (const path of paths) {
      const link = page.locator(`#root a[href="${base}${path}"]`);
      await expect(link).toBeVisible();
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    await expect(page.locator("#root h1")).toHaveCount(1);
    await page.locator(`#root a[href="${base}about/"]`).click();
    await expect(page).toHaveURL(base + "about/");
    await expect(page.locator("h1")).toHaveText(publicLinksCopy[lang].about);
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

type Spares = Record<
  string,
  { code: string; collectors: number; spares: number }[]
>;

// Check the requested copy even when the first visit to / prefers English.
async function openSparesPage(page: Page, path: string) {
  await page.goto("/en/");
  if (path === "/") {
    await page
      .getByRole("button", { name: "Ελληνικά", exact: true })
      .first()
      .click();
    await expect(page).toHaveURL("/");
  }
}

/** Answers the album_spares RPC from the test, so no backend is needed. */
async function mockSpares(
  page: Page,
  rows: Spares = {
    "euroleague-2025-26": [{ code: "004", collectors: 3, spares: 5 }],
  },
) {
  await page.route("**/rest/v1/rpc/album_spares", async (route) => {
    const cors = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "POST, OPTIONS",
    };
    if (route.request().method() === "OPTIONS")
      return route.fulfill({ status: 204, headers: cors });
    const body = route.request().postDataJSON() as { p_album?: string };
    await route.fulfill({
      status: 200,
      headers: cors,
      contentType: "application/json",
      body: JSON.stringify(rows[body.p_album ?? ""] ?? []),
    });
  });
}

// Needs a build with Supabase configured (accounts on, guest mode off), so it runs
// in the accounts workflow. The album_spares RPC is answered by the test itself.
test("public sticker search finds numbers and accented names, and says when results are cut", async ({
  page,
}) => {
  test.skip(
    process.env.LOCAL_ACCOUNTS_TEST !== "1",
    "Requires a build with accounts and no guest mode",
  );
  await mockSpares(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/en/");
  await page.getByRole("tab", { name: /Euroleague 2025/ }).click();
  const search = page.getByLabel("Search by number, name or team…");
  await expect(search).toBeVisible();
  const card = (name: RegExp) => page.getByRole("button", { name });

  await search.fill("004");
  await expect(card(/^004 Shane Larkin, 5 spares/)).toBeVisible();
  // The total is anonymous: nothing says how many collectors hold them.
  await expect(page.getByText(/Collectors:|Spares: \d/)).toHaveCount(0);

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

// Phones used to get only a strip that vanished when no sticker had three
// holders, and never the search. The section is now always there.
for (const width of [320, 360, 390]) {
  test(`phones at ${width}px show the spares list, a single collector's spare and the sign-in prompt`, async ({
    page,
  }) => {
    test.skip(
      process.env.LOCAL_ACCOUNTS_TEST !== "1",
      "Requires a build with accounts and no guest mode",
    );
    await mockSpares(page, {
      "euroleague-2025-26": [{ code: "004", collectors: 1, spares: 2 }],
    });
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/en/");
    const heading = page.getByRole("heading", {
      name: "Find stickers and cards",
    });
    await heading.scrollIntoViewIfNeeded();
    await expect(heading).toBeVisible();
    await page.getByRole("tab", { name: /Euroleague 2025/ }).click();
    const row = page.getByRole("button", {
      name: /^004 Shane Larkin, 2 spares/,
    });
    await expect(row).toBeVisible();
    for (const el of [heading, row]) {
      const box = (await el.boundingBox())!;
      expect(box.width).toBeGreaterThan(0);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
    // No numbers and no explanation of a minimum number of collectors.
    await expect(page.getByText(/Collectors:|Spares: \d/)).toHaveCount(0);
    await expect(page.getByText(/at least three/i)).toHaveCount(0);
    const cta = page.getByRole("button", {
      name: "Find the ones you need",
    });
    await cta.scrollIntoViewIfNeeded();
    await expect(cta).toBeVisible();
    await cta.click();
    await expect(page.getByText("Welcome to Tradio")).toBeVisible();
  });
}

for (const [width, path, message] of [
  [360, "/en/", "No spares yet for Panini Euroleague 2025-2026"],
  [1280, "/", "Δεν υπάρχουν ακόμα διπλά για το Panini Euroleague 2025-2026"],
] as const) {
  test(`empty spares are plain text at ${width}px`, async ({ page }) => {
    test.skip(process.env.LOCAL_ACCOUNTS_TEST !== "1", "Requires accounts");
    await mockSpares(page, {});
    await page.setViewportSize({ width, height: 800 });
    await openSparesPage(page, path);
    await page.getByRole("tab", { name: /Euroleague 2025/ }).click();
    const note = page.getByText(message, { exact: true });
    await expect(note).toBeVisible();
    await expect(note).toHaveCSS("font-size", "13px");
    await expect(note).toHaveCSS("color", "rgb(255, 255, 255)");
    await expect(note.locator("..")).toHaveCSS("background-image", "none");
    await expect(note.locator("..")).toHaveCSS("border-top-width", "0px");
  });
}

for (const lang of ["el", "en"] as const) {
  test(
    "phones at 320px get 44px spares targets and an uncut placeholder (" +
      lang +
      ")",
    async ({ page }) => {
      test.skip(
        process.env.LOCAL_ACCOUNTS_TEST !== "1",
        "Requires a build with accounts and no guest mode",
      );
      await mockSpares(page);
      await page.setViewportSize({ width: 320, height: 800 });
      await openSparesPage(page, lang === "el" ? "/" : "/en/");
      const tab = page.getByRole("tab", { name: /Euroleague 2025/ });
      await tab.scrollIntoViewIfNeeded();
      for (const chip of await page.getByRole("tab").all()) {
        const box = (await chip.boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
      const search = page.getByLabel(copy[lang].sparesSearch);
      await expect(search).toHaveAttribute(
        "placeholder",
        copy[lang].sparesSearchShort,
      );
      const fits = await search.evaluate((el) => {
        const input = el as HTMLInputElement;
        const style = getComputedStyle(input);
        const ctx = document.createElement("canvas").getContext("2d")!;
        ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const room =
          input.clientWidth -
          parseFloat(style.paddingLeft) -
          parseFloat(style.paddingRight);
        return ctx.measureText(input.placeholder).width <= room;
      });
      expect(fits).toBe(true);
      await tab.click();
      const label = page.getByText(copy[lang].sparesLegend(5));
      await expect(label).toHaveCSS("font-size", "22px");
    },
  );
}

// The page stays short with hundreds of spares: three pages of numbers in
// album order, then an invitation to sign up. No "show all" for visitors.
for (const [width, limit] of [
  [320, 12],
  [1280, 24],
] as const) {
  test(`200 spares show three pages of ${limit} and then sign-up at ${width}px`, async ({
    page,
  }) => {
    test.skip(
      process.env.LOCAL_ACCOUNTS_TEST !== "1",
      "Requires a build with accounts and no guest mode",
    );
    const codes = Array.from({ length: 200 }, (_, i) =>
      String(i + 1).padStart(3, "0"),
    );
    await mockSpares(page, {
      // Sent out of order; 002 has three spares.
      "euroleague-2025-26": [...codes].reverse().map((code) => ({
        code,
        collectors: 1,
        spares: code === "002" ? 3 : 1,
      })),
    });
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/en/");
    await page.getByRole("tab", { name: /Euroleague 2025/ }).click();
    const grid = page.getByTestId("spares-codes");
    const tiles = grid.getByRole("button");
    await expect(page.getByText("202 spares are waiting!")).toBeVisible();
    await expect(tiles).toHaveCount(limit);
    expect((await tiles.allInnerTexts()).slice(0, 3)).toEqual([
      "001",
      "002 ×3",
      "003",
    ]);
    const box = (await grid.boundingBox())!;
    expect(box.height).toBeLessThan(width < 1000 ? 260 : 160);
    const next = page.getByRole("button", { name: "Next page" });
    const previous = page.getByRole("button", { name: "Previous page" });
    const position = page.getByTestId("spares-page");
    await expect(previous).toBeDisabled();
    await expect(position).toHaveText(`Page 1 of ${Math.ceil(200 / limit)}`);
    for (const el of [next, previous])
      expect((await el.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await next.click();
    await expect(tiles.first()).toHaveText(String(limit + 1).padStart(3, "0"));
    await next.click();
    await next.click();
    await expect(grid).toHaveCount(0);
    await expect(next).toBeDisabled();
    await expect(
      page.getByText(`There are ${200 - 3 * limit} more stickers`),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await previous.click();
    await expect(tiles).toHaveCount(limit);
    await next.click();
    await page.getByRole("button", { name: "See them all for free" }).click();
    await expect(page.getByText("Welcome to Tradio")).toBeVisible();
  });
}

test("the spares retry button is a 44px target", async ({ page }) => {
  test.skip(
    process.env.LOCAL_ACCOUNTS_TEST !== "1",
    "Requires a build with accounts and no guest mode",
  );
  await page.route("**/rest/v1/rpc/album_spares", (route) =>
    route.request().method() === "OPTIONS"
      ? route.fulfill({
          status: 204,
          headers: {
            "access-control-allow-origin": "*",
            "access-control-allow-headers": "*",
          },
        })
      : route.fulfill({
          status: 500,
          headers: { "access-control-allow-origin": "*" },
          body: "{}",
        }),
  );
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/en/");
  const retry = page.getByRole("button", { name: "Try again" });
  await retry.scrollIntoViewIfNeeded();
  await expect(retry).toBeVisible();
  expect((await retry.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

for (const [lang, absent, entry, chat] of [
  ["en", "Collectors who fit", "Easy entry", "Direct messaging"],
  ["el", "Συλλέκτες που ταιριάζουν", "Εύκολη καταχώριση", "Άμεση επικοινωνία"],
] as const) {
  for (const width of [320, 360, 390, 1280]) {
    test(`welcome features have unnumbered titles (${lang}, ${width}px)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      const publicBuild = process.env.LOCAL_ACCOUNTS_TEST === "1";
      await page.goto(
        `${lang === "en" ? "/en" : ""}/${publicBuild ? "" : "#login"}`,
      );
      await page.waitForLoadState("networkidle");
      await expect(page.getByText(absent)).toHaveCount(0);
      if (publicBuild || width >= 1000) {
        const albums = page.getByRole("tab", { name: /^Panini / });
        await expect(albums).toHaveText([
          /Euroleague 2026-2027/,
          /FIFA 2026|World Cup 2026/,
          /Euroleague 2025-2026/,
        ]);
        await expect(albums.first()).toHaveAttribute("aria-selected", "true");
        const first = page.getByRole("heading", { name: entry, exact: true });
        const second = page.getByRole("heading", { name: chat, exact: true });
        await expect(first).toBeVisible();
        await expect(second).toBeVisible();
        expect((await second.boundingBox())!.y).toBeGreaterThan(
          (await first.boundingBox())!.y,
        );
        await expect(page.getByText(/^(01|02)$/)).toHaveCount(0);
        const previews = page.getByLabel(
          lang === "el"
            ? "Οθόνες από την εφαρμογή Tradio"
            : "Screens from the Tradio app",
          { exact: true },
        );
        await previews.scrollIntoViewIfNeeded();
        // React Native Web gives both the wrapper and its image the img role.
        const images = previews.locator("img");
        await expect(images).toHaveCount(3);
        for (const [i, screen] of ["home", "album", "pack"].entries()) {
          const image = images.nth(i);
          await expect(image).toHaveAttribute(
            "src",
            new RegExp("app-" + screen + "-" + lang + "[.]"),
          );
          await expect(image).toHaveAttribute("alt", /.+/);
          await image.evaluate((img: HTMLImageElement) => img.decode());
        }
      }
      const scroll = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(scroll).toBeLessThanOrEqual(width);
    });
  }
}

for (const [width, height, lang] of [
  [706, 756, "el"],
  [320, 640, "el"],
  [390, 844, "en"],
] as const) {
  test(
    "scrolling keeps signup clear of the welcome page " + width,
    async ({ page }) => {
      test.skip(
        process.env.LOCAL_ACCOUNTS_TEST !== "1",
        "Requires the signed-out landing page",
      );
      await mockSpares(page, {});
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/en/");
      if (lang === "el")
        await page
          .getByRole("button", { name: "Ελληνικά", exact: true })
          .click();
      const t = copy[lang];
      const signup = page.getByRole("button", {
        name: t.sparesCta,
        exact: true,
      });
      await expect(signup).toHaveCount(1);
      const chat = page.getByRole("button", {
        name: t.sparesTradeCta,
        exact: true,
      });
      await chat.evaluate((el) => el.scrollIntoView({ block: "center" }));
      await expect(signup).toHaveCount(2);
      const floating = signup.last();
      const bounds = () =>
        chat.evaluate((el) => {
          for (let p = el.parentElement; p; p = p.parentElement) {
            if (
              ["auto", "scroll"].includes(getComputedStyle(p).overflowY) &&
              p.scrollHeight > p.clientHeight
            )
              return p.getBoundingClientRect().bottom;
          }
          throw Error("Missing scroll container");
        });
      const box = (await floating.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(await bounds());
      expect(box.y + box.height).toBeLessThanOrEqual(height - 10);
      expect(box.x).toBeGreaterThanOrEqual(10);
      expect(box.x + box.width).toBeLessThanOrEqual(width - 10);
      const footer = page.getByRole("contentinfo");
      await footer.evaluate((el) => el.scrollIntoView({ block: "end" }));
      await expect(footer).toBeInViewport({ ratio: 0.98 });
      const end = (await footer.boundingBox())!;
      expect(end.y + end.height).toBeLessThanOrEqual(
        (await floating.boundingBox())!.y + 1,
      );
      await floating.press("Enter");
      await expect(page).toHaveURL(/#signup$/);
    },
  );
}

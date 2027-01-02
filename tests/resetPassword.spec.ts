import { test, expect, type Page } from "@playwright/test";
import { accountCopy } from "../src/accountCopy";
import { chatCopy } from "../src/chatCopy";
import { displayCode, extraVariant, findAlbum } from "../src/catalogue";
import { labels } from "../src/matchingCopy";
import { copy } from "../src/copy";

test.skip(
  process.env.LOCAL_ACCOUNTS_TEST !== "1",
  "Requires the account build",
);
test.use({ viewport: { width: 320, height: 800 } });

const t = accountCopy.en;
const token = "a".repeat(56);
const user = {
  id: "00000000-0000-4000-8000-000000000001",
  aud: "authenticated",
};
const headers = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET, POST, PUT, OPTIONS",
};

/** Mocks Auth; `verify` and `update` give each endpoint's status and code. */
async function mockAuth(
  page: Page,
  answers: { verify: [number, string?]; update: [number, string?][] },
) {
  const calls: string[] = [];
  await page.route("**/auth/v1/**", (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    const path = new URL(request.url()).pathname.replace("/auth/v1", "");
    calls.push(request.method() + " " + path);
    const fail = (status: number, code = "") =>
      route.fulfill({
        status,
        headers,
        json: { code, error_code: code, msg: "Private server detail" },
      });
    if (path === "/verify") {
      const [status, code] = answers.verify;
      if (status !== 200) return fail(status, code);
      expect(request.postDataJSON()).toMatchObject({
        token_hash: token,
        type: "recovery",
      });
      return route.fulfill({
        status: 200,
        headers,
        json: {
          access_token: "header.payload.signature",
          token_type: "bearer",
          expires_in: 3600,
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          refresh_token: "refresh",
          user,
        },
      });
    }
    if (path === "/user" && request.method() === "PUT") {
      const [status, code] = answers.update.shift() ?? [200];
      return status === 200
        ? route.fulfill({ status, headers, json: user })
        : fail(status, code);
    }
    if (path === "/logout") {
      // Every session ends first; then this browser drops its own.
      if (
        calls.some((c) => c.endsWith("/verify")) &&
        calls.filter((c) => c.endsWith("/logout")).length === 1
      )
        expect(new URL(request.url()).searchParams.get("scope")).toBe("global");
      return route.fulfill({ status: 204, headers });
    }
    return route.fulfill({ status: 200, headers, json: {} });
  });
  return calls;
}

/** Opens the page as someone already signed in, with a synthetic session. */
async function storeSession(page: Page) {
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const expires = Math.floor(Date.now() / 1000) + 10800;
  const host = new URL(process.env.EXPO_PUBLIC_SUPABASE_URL!).hostname;
  await page.addInitScript(
    ([key, session]) => localStorage.setItem(key!, session!),
    [
      `sb-${host.split(".")[0]}-auth-token`,
      JSON.stringify({
        access_token: [
          encode({ alg: "HS256", typ: "JWT" }),
          encode({ sub: user.id, exp: expires, role: "authenticated" }),
          "synthetic0",
        ].join("."),
        refresh_token: "synthetic",
        token_type: "bearer",
        expires_in: 10800,
        expires_at: expires,
        user,
      }),
    ],
  );
}

const field = (page: Page, name: string) =>
  page.getByLabel(name, { exact: true }).first();

test("a stale bulk paste waits for the current inventory and keeps the draft", async ({
  page,
}) => {
  const album = "euroleague-2026-27";
  await mockAuth(page, { verify: [200], update: [] });
  let revision = 1;
  let stock: Record<string, number> = {};
  let releaseSnapshot = () => {};
  const snapshotGate = new Promise<void>((resolve) => {
    releaseSnapshot = resolve;
  });
  const writes: {
    p_revision: number;
    p_changes: { code: string; quantity: number }[];
  }[] = [];
  await mockMember(page, {
    album_follows: () => ({ owner: user.id, revision: 1, ids: [album] }),
    trade_suggestions: () => ({ hasArea: false, matches: [] }),
  });
  await page.route("**/rpc/inventory_snapshot", async (route) => {
    if (revision === 2) await snapshotGate;
    await route.fulfill({
      headers,
      json: {
        owner: user.id,
        revision,
        library: { [album]: stock },
        modes: { [album]: "duplicates" },
        missing: { [album]: ["245"] },
      },
    });
  });
  await page.route("**/rpc/commit_inventory", async (route) => {
    const write = route.request().postDataJSON() as (typeof writes)[number];
    writes.push(write);
    if (write.p_revision !== revision) {
      await route.fulfill({ status: 409, headers, json: { code: "PT409" } });
      return;
    }
    stock = { ...stock };
    for (const { code, quantity } of write.p_changes) {
      if (quantity) stock[code] = quantity;
      else delete stock[code];
    }
    await route.fulfill({ headers, json: ++revision });
  });
  await storeSession(page);
  await page.goto("/en/#albums/entry");
  const input = field(page, "Duplicate codes");
  const add = page.getByRole("button", { name: "Add", exact: true });
  const invalid = "1-200, 201 x2, 999999";
  const draft = "1-200, 201 x2";
  await input.fill(invalid);
  await expect(page.getByText("Not recognised: 999999")).toBeVisible();
  await expect(add).toBeDisabled();
  await input.fill(draft);
  // Another device records three spares of 201 after this page loaded.
  revision = 2;
  stock = { "201": 4 };
  await add.click();
  try {
    await expect(page.getByText(copy.en.conflict)).toBeVisible();
    await expect(input).toHaveValue(draft);
    await expect(add).toBeDisabled();
    expect(writes.map((write) => write.p_revision)).toEqual([1]);
  } finally {
    releaseSnapshot();
  }
  await expect(
    page.getByText(/1 duplicate code · 3 spare copies/),
  ).toBeVisible();
  await expect(add).toBeEnabled();
  expect(writes).toHaveLength(1);
  await add.click();
  await expect(
    page.getByText(/201 duplicate codes · 205 spare copies/),
  ).toBeVisible();
  await expect(input).toHaveValue("");
  expect(writes.map((write) => write.p_revision)).toEqual([1, 2]);
  expect(stock["201"]).toBe(6);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(
    page.getByText(/1 duplicate code · 3 spare copies/),
  ).toBeVisible();
  expect(stock).toEqual({ "201": 4 });
  await page.getByRole("tab", { name: "Missing", exact: true }).click();
  await expect(page.getByTestId("saved-code")).toContainText("245");
});

test("the reset link sets a new password once and asks to sign in", async ({
  page,
}) => {
  const calls = await mockAuth(page, {
    verify: [200],
    update: [[422, "same_password"], [200]],
  });
  await page.goto("/en/#reset/" + token);
  await expect(page.getByRole("heading", { name: t.resetTitle })).toBeVisible();
  // Opening the link spends nothing: scanners that fetch it cannot use it up.
  expect(calls.filter((c) => c.endsWith("/verify"))).toHaveLength(0);
  const save = page.getByRole("button", { name: t.resetSave });
  await field(page, t.newPassword).fill("Sample123!");
  await expect(save).toBeDisabled();
  await field(page, t.repeat).fill("Sample123!");
  await save.click();
  await expect(page.getByRole("alert")).toHaveText(t.samePassword);
  await field(page, t.newPassword).fill("Sample456!");
  await field(page, t.repeat).fill("Sample456!");
  await save.click();
  await expect(page.getByText(t.resetDone)).toBeVisible();
  // One verification for both tries, then every session ends.
  expect(calls.filter((c) => c.endsWith("/verify"))).toHaveLength(1);
  expect(calls).toContain("POST /logout");
  await expect(page).toHaveURL(/#reset$/);
  await page.getByRole("button", { name: t.toLogin }).click();
  await expect(page).toHaveURL(/#login$/);
});

test("a reset while signed in ends with the success message", async ({
  page,
}) => {
  await mockAuth(page, { verify: [200], update: [[200]] });
  await storeSession(page);
  await page.goto("/en/#reset/" + token);
  await field(page, t.newPassword).fill("Sample123!");
  await field(page, t.repeat).fill("Sample123!");
  await page.getByRole("button", { name: t.resetSave }).click();
  // Signing out remounts the app; the empty form must not come back.
  await expect(page.getByText(t.resetDone)).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByText(t.resetDone)).toBeVisible();
  await expect(field(page, t.newPassword)).toHaveCount(0);
  await expect(page).toHaveURL(/#reset$/);
});

/** Answers the RPCs of a signed-in member; `extra` adds or replaces some. */
async function mockMember(
  page: Page,
  extra: Record<string, (body: Record<string, string>) => object | void>,
  language = "en",
) {
  const answers: typeof extra = {
    collector_profile: () => ({
      alias: "Collector",
      language,
      area: null,
      avatar: null,
      termsAccepted: true,
      emailVerified: true,
    }),
    inventory_snapshot: () => ({ owner: user.id, revision: 0, library: {} }),
    album_follows: () => ({ owner: user.id, revision: 1, ids: [] }),
    ...extra,
  };
  await page.route("**/rest/v1/rpc/**", (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    const answer = answers[request.url().split("/").pop()!];
    if (!answer) return route.fulfill({ status: 500, headers, json: {} });
    const json = answer(request.postDataJSON());
    return json
      ? route.fulfill({ status: 200, headers, json })
      : route.fulfill({ status: 204, headers });
  });
}

test("a blocked collector can be unblocked in settings", async ({ page }) => {
  const c = chatCopy.en;
  const partner = {
    id: "00000000-0000-4000-8000-000000000002",
    alias: "Beacon",
    avatar: null,
    verified: true,
  };
  const calls: Record<string, string>[] = [];
  await mockAuth(page, { verify: [200], update: [] });
  await mockMember(page, {
    my_blocks: () => (calls.length ? [] : [partner]),
    unblock_collector: (body) => {
      calls.push(body);
    },
  });
  await storeSession(page);
  await page.goto("/en/#settings");
  const row = page.getByRole("button", { name: c.blockedList });
  await row.click();
  await expect(row).toHaveAttribute("aria-expanded", "true");
  const person = page.getByRole("group", { name: partner.alias });
  await person.getByRole("button", { name: c.unblock }).click();
  await expect(page.getByText(c.unblocked(partner.alias))).toBeVisible();
  await expect(page.getByText(c.noBlocked)).toBeVisible();
  await expect(person).toHaveCount(0);
  expect(calls).toEqual([{ p_owner: user.id, p_partner: partner.id }]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

for (const lang of ["el", "en"] as const)
  test(`followers can be followed back, removed and unfollowed ${lang}`, async ({
    page,
  }) => {
    const c = chatCopy[lang];
    const person = (n: number, alias: string) => ({
      id: "00000000-0000-4000-8000-00000000000" + n,
      alias,
      avatar: null,
      verified: true,
      since: "2026-12-25T10:00:00Z",
    });
    const lists = {
      friends: [person(2, "Mutual")],
      incoming: [person(3, "Newcomer"), person(4, "Unwanted")],
      outgoing: [person(5, "Followed")],
    };
    type List = keyof typeof lists;
    const take = (id: string) => {
      for (const key of Object.keys(lists) as List[]) {
        const i = lists[key].findIndex((f) => f.id === id);
        if (i >= 0) return { key, entry: lists[key].splice(i, 1)[0]! };
      }
      throw Error("Unknown collector");
    };
    await mockAuth(page, { verify: [200], update: [] });
    await mockMember(
      page,
      {
        my_trades: () => [],
        trade_suggestions: () => ({ hasArea: false, matches: [] }),
        collector_card: ({ p_id }) => ({
          ...person(5, "Followed"),
          id: p_id,
          area: null,
          band: null,
          mode: "full",
          duplicates: [],
          missing: [],
          reputation: {
            rating: null,
            ratings: 0,
            completed: 0,
            cancelled: 0,
            newCollector: true,
            verified: true,
          },
        }),
        my_friends: () => lists,
        chat_conversations: () => ({ unread: 0, conversations: [] }),
        request_friend: ({ p_partner }) => {
          lists.friends.push(take(p_partner!).entry);
          return "friends" as unknown as object;
        },
        remove_friend: ({ p_partner }) => {
          const { key, entry } = take(p_partner!);
          if (key === "friends") lists.incoming.push(entry);
        },
      },
      lang,
    );
    await storeSession(page);
    await page.goto((lang === "el" ? "/" : "/en/") + "#chat");
    await page
      .getByRole("button", {
        name: `${c.followers} (3) · ${c.following} (2)`,
      })
      .click();
    const list = (name: string) => page.getByRole("region", { name });
    const row = (section: string, name: string) =>
      list(section).getByRole("group", { name });
    if (process.env.FOLLOW_SCREENSHOTS)
      await page.screenshot({
        path: `${process.env.FOLLOW_SCREENSHOTS}/follow-${lang}.png`,
        fullPage: true,
      });
    // No button reaches past the card.
    const edges = await page
      .getByRole("region")
      .getByRole("button")
      .evaluateAll((all) => all.map((b) => b.getBoundingClientRect().right));
    expect(Math.max(...edges)).toBeLessThanOrEqual(300);
    // Everyone can be written to. Once followed, an icon replaces the word.
    for (const [section, name] of [
      [c.followers, "Newcomer"],
      [c.following, "Followed"],
      [c.following, "Mutual"],
    ] as const)
      await expect(
        row(section, name).getByRole("button", { name: `Chat · ${name}` }),
      ).toHaveText("Chat");
    await expect(row(c.following, "Followed")).not.toContainText(c.following);
    // The name opens the collector's page, and Back returns to the list.
    await row(c.following, "Followed")
      .getByRole("button", { name: c.profile("Followed"), exact: true })
      .click();
    await expect(page).toHaveURL(/#trades\/collector(:|%3A)/);
    await expect(
      page
        .getByTestId("collector-actions")
        .getByRole("button", { name: "Chat · Followed" }),
    ).toBeVisible();
    if (process.env.FOLLOW_SCREENSHOTS)
      await page.screenshot({
        path: `${process.env.FOLLOW_SCREENSHOTS}/profile-${lang}.png`,
      });
    await page.goBack();
    await expect(list(c.following)).toBeVisible();
    await row(c.followers, "Newcomer")
      .getByRole("button", { name: c.followBack })
      .click();
    await expect(row(c.following, "Newcomer")).toBeVisible();
    await row(c.followers, "Unwanted")
      .getByRole("button", { name: c.removeFollower })
      .click();
    await expect(row(c.followers, "Unwanted")).toHaveCount(0);
    await row(c.following, "Followed")
      .getByRole("button", { name: c.unfollowHint("Followed") })
      .click();
    await expect(row(c.following, "Followed")).toHaveCount(0);
    // Ending a mutual follow keeps the other collector as a follower.
    await row(c.following, "Mutual")
      .getByRole("button", { name: c.unfollowHint("Mutual") })
      .click();
    await expect(row(c.following, "Mutual")).toHaveCount(0);
    await expect(row(c.followers, "Mutual")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
  });

for (const lang of ["el", "en"] as const)
  test(`suggestions need no opt-in and distance filters them ${lang}`, async ({
    page,
  }) => {
    const m = labels[lang];
    const person = (n: number, alias: string, band: number | null) => ({
      id: "00000000-0000-4000-8000-00000000000" + n,
      alias,
      area: band === null ? null : "athens",
      band,
      pairs: 1,
      giveTotal: 1,
      receiveTotal: 1,
      give: ["00"],
      receive: ["FWC 1"],
    });
    const people = [
      person(2, "Near", 0),
      { ...person(3, "Anywhere", null), give: [], giveTotal: 0 },
      { ...person(4, "Needs", null), receive: [], receiveTotal: 0 },
    ];
    await mockAuth(page, { verify: [200], update: [] });
    await mockMember(
      page,
      {
        album_follows: () => ({
          owner: user.id,
          revision: 1,
          ids: ["fifa-world-cup-2026"],
        }),
        my_friends: () => ({ friends: [], incoming: [], outgoing: [] }),
        my_trades: () => [],
        trade_suggestions: ({ p_band }) => ({
          hasArea: true,
          matches: people.filter((p) => p_band === null || p.band !== null),
        }),
      },
      lang,
    );
    await storeSession(page);
    await page.goto((lang === "el" ? "/" : "/en/") + "#trades");
    const row = (alias: string) =>
      page.getByTestId("trade-match").filter({ hasText: alias });
    await expect(row("Near")).toBeVisible();
    await expect(row("Anywhere")).toBeVisible();
    await expect(row("Near")).toContainText(m.swap(1));
    await expect(row("Near")).toContainText(
      lang === "el" ? "Δίνεις έως 1 · #" : "You give up to 1 · #",
    );
    await expect(row("Anywhere")).toContainText(m.receive(1));
    await expect(row("Needs")).toContainText(m.give(1));
    await expect(page.getByText(/·\s*…$/)).toHaveCount(0);
    // Every button sits beside its collector, never below.
    for (const alias of ["Near", "Anywhere", "Needs"]) {
      const view = row(alias).getByRole("button");
      const name = await row(alias)
        .getByText(alias, { exact: true })
        .boundingBox();
      const box = await view.boundingBox();
      expect(box!.x).toBeGreaterThan(name!.x + name!.width - 1);
      expect(Math.round(box!.x + box!.width)).toBeLessThanOrEqual(320);
      expect(box!.y).toBeLessThan(name!.y + name!.height);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
    const filter = page.getByRole("group", { name: m.filter });
    const tops = await filter
      .getByRole("button")
      .evaluateAll((all) => all.map((b) => b.getBoundingClientRect().top));
    expect(new Set(tops).size).toBe(1);
    await filter.getByRole("button", { name: m.country }).click();
    await expect(row("Anywhere")).toHaveCount(0);
    await expect(row("Near")).toBeVisible();
    await filter.getByRole("button", { name: m.all }).click();
    await row("Needs").scrollIntoViewIfNeeded();
    if (process.env.FOLLOW_SCREENSHOTS)
      await page.screenshot({
        path: `${process.env.FOLLOW_SCREENSHOTS}/suggestions-${lang}.png`,
        fullPage: true,
      });
    await filter.getByRole("button", { name: m.all }).click();
    await expect(row("Anywhere")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
  });

test("only a Rare code is coloured, not the comma before it", async ({
  page,
}) => {
  const album = findAlbum("euroleague-2026-27")!;
  const rare = album.codes.find(
    (c) => extraVariant(album, c)?.rarity === "rare",
  );
  const give = [album.codes[0]!, rare!];
  await mockAuth(page, { verify: [200], update: [] });
  await mockMember(page, {
    album_follows: () => ({ owner: user.id, revision: 1, ids: [album.id] }),
    my_friends: () => ({ friends: [], incoming: [], outgoing: [] }),
    my_trades: () => [],
    trade_suggestions: () => ({
      hasArea: false,
      matches: [
        {
          id: "00000000-0000-4000-8000-000000000016",
          alias: "Titan",
          area: null,
          band: null,
          pairs: 1,
          giveTotal: 2,
          receiveTotal: 1,
          give,
          receive: [album.codes[1]!],
        },
      ],
    }),
  });
  await storeSession(page);
  await page.goto("/en/#trades");
  const code = page
    .getByTestId("trade-match")
    .getByText("#" + displayCode(album, rare!), { exact: true });
  await expect(code).toHaveText("#" + displayCode(album, rare!));
  const colours = await code.evaluate((e) => [
    getComputedStyle(e).color,
    getComputedStyle(e.parentElement!).color,
    e.previousSibling?.textContent,
  ]);
  expect(colours[0]).not.toBe(colours[1]);
  expect(colours[2]).toBe(", ");
  if (process.env.FOLLOW_SCREENSHOTS)
    await page.screenshot({
      path: `${process.env.FOLLOW_SCREENSHOTS}/rare-comma.png`,
    });
});

// Reported on 2 January 2027: "get 16, give 16" became 56 to give once opened,
// the chat was closed, and the actions filled the screen.
for (const [lang, width] of [
  ["el", 320],
  ["el", 390],
  ["en", 1280],
] as const) {
  test(`a suggestion shows real totals and compact actions ${lang} ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    const m = labels[lang];
    const codes = findAlbum("fifa-world-cup-2026")!.codes;
    const row = {
      id: "00000000-0000-4000-8000-000000000016",
      alias: "Titan",
      area: null,
      band: null,
      pairs: 16,
      giveTotal: 56,
      receiveTotal: 16,
      give: codes.slice(0, 56),
      receive: codes.slice(60, 76),
    };
    const reputation = {
      rating: null,
      ratings: 0,
      completed: 0,
      cancelled: 0,
      newCollector: true,
      verified: true,
    };
    const followers: unknown[] = [];
    const shot = async (name: string) => {
      if (process.env.FOLLOW_SCREENSHOTS)
        await page.screenshot({
          path: `${process.env.FOLLOW_SCREENSHOTS}/${name}-${lang}-${width}.png`,
        });
    };
    await mockAuth(page, { verify: [200], update: [] });
    await mockMember(
      page,
      {
        album_follows: () => ({
          owner: user.id,
          revision: 1,
          ids: ["fifa-world-cup-2026"],
        }),
        my_friends: () => ({ friends: [], incoming: followers, outgoing: [] }),
        my_trades: () => [],
        chat_conversations: () => ({ unread: 0, conversations: [] }),
        trade_suggestions: ({ p_match }) => ({
          hasArea: false,
          matches: [
            p_match
              ? row
              : {
                  ...row,
                  give: row.give.slice(0, 3),
                  receive: row.receive.slice(0, 3),
                },
          ],
        }),
        collector_card: () => ({
          id: row.id,
          alias: row.alias,
          avatar: null,
          area: null,
          band: null,
          mode: "full",
          duplicates: [],
          missing: [],
          reputation,
        }),
        chat_messages: () => ({
          partner: {
            id: row.id,
            alias: row.alias,
            avatar: null,
            verified: true,
          },
          friend: "none",
          canSend: true,
          messages: [],
          hasMore: false,
        }),
      },
      lang,
    );
    await storeSession(page);
    const home = lang === "el" ? "/" : "/en/";
    await page.goto(home + "#search");
    const match = page.getByTestId("trade-match");
    const totals =
      lang === "el"
        ? "Παίρνεις 16 · Δίνεις έως 56"
        : "You get 16 · You give up to 56";
    await expect(match).toContainText(totals);
    const view = lang === "el" ? "Προβολή" : "View";
    await match.getByRole("button", { name: `${view} · Titan` }).click();
    // Opening keeps the same words and numbers.
    await expect(match).toContainText(
      lang === "el" ? "Δίνεις έως 56 · #" : "You give up to 56 · #",
    );
    await expect(match).toContainText(
      lang === "el" ? "Παίρνεις 16 · #" : "You get 16 · #",
    );

    // Follow, message and block share one line, each at least 44 px.
    const oneLine = async () => {
      const buttons = page.getByTestId("collector-actions").getByRole("button");
      await buttons.first().scrollIntoViewIfNeeded();
      const boxes = await buttons.evaluateAll((all) =>
        all.map((b) => {
          const r = b.getBoundingClientRect();
          return [r.top + r.height / 2, r.width, r.height, r.right];
        }),
      );
      expect(new Set(boxes.map(([middle]) => Math.round(middle!))).size).toBe(
        1,
      );
      for (const [, w, h, right] of boxes) {
        expect(Math.min(w!, h!)).toBeGreaterThanOrEqual(44);
        expect(right).toBeLessThanOrEqual(width);
      }
      return boxes.length;
    };
    expect(await oneLine()).toBe(3);
    await shot("match");
    // Fonts differ between devices: wider letters must not break the line.
    const wider = await page.addStyleTag({
      content:
        '[data-testid="collector-actions"] * { letter-spacing: 1px !important }',
    });
    expect(await oneLine()).toBe(3);
    await wider.evaluate((e) => (e as Element).remove());
    // Blocking asks first.
    await match.getByRole("button", { name: `${m.block} · Titan` }).click();
    await expect(match).toContainText(m.blockPrompt);
    await shot("block");
    await match.getByRole("button", { name: m.cancel }).click();

    // No trade and no follow, and the chat is open.
    await match.getByRole("button", { name: `${m.message} · Titan` }).click();
    await expect(
      page.getByLabel(chatCopy[lang].placeholder, { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(chatCopy[lang].closed)).toHaveCount(0);

    await page.goto(`${home}#trades/collector:${row.id}`);
    await expect(page.getByTestId("collector-actions")).toBeVisible();
    expect(await oneLine()).toBeGreaterThanOrEqual(2);
    await shot("collector");
    // "Follow back" is the longest label.
    followers.push({
      id: row.id,
      alias: row.alias,
      avatar: null,
      verified: true,
      since: "2026-12-25T10:00:00Z",
    });
    await page.reload();
    await expect(
      page.getByRole("button", {
        name: `${chatCopy[lang].followBack} · Titan`,
      }),
    ).toBeVisible();
    expect(await oneLine()).toBeGreaterThanOrEqual(2);
    await shot("follow-back");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}

// Reported on 2 January 2027: notifications stayed off after signing back in.
for (const [name, same] of [
  ["come back for the same account", true],
  ["stay off for another account", false],
] as const)
  test(`notifications left on ${name}`, async ({ page }) => {
    const device = "Notifications on this device";
    const calls: string[] = [];
    await mockAuth(page, { verify: [200], update: [] });
    await mockMember(page, {
      save_push_subscription: () => void calls.push("save"),
      delete_push_subscription: () => void calls.push("delete"),
    });
    await page.addInitScript(() => {
      let subscription: object | null = null;
      const pushManager = {
        getSubscription: async () => subscription,
        subscribe: async () =>
          (subscription = {
            endpoint: "https://fcm.googleapis.com/send/mock",
            toJSON: () => ({
              keys: { p256dh: "B" + "A".repeat(86), auth: "A".repeat(22) },
            }),
            unsubscribe: async () => {
              subscription = null;
              return true;
            },
          }),
      };
      Object.defineProperty(Notification, "permission", {
        get: () => "granted",
      });
      Object.defineProperty(Notification, "requestPermission", {
        value: async () => "granted",
      });
      Object.defineProperty(navigator.serviceWorker, "getRegistration", {
        value: async () => ({ active: {}, pushManager }),
      });
    });
    await storeSession(page);
    await page.goto("/en/#settings");
    const push = page.getByRole("switch", { name: device });
    await expect(push).toBeEnabled();
    await expect(push).not.toBeChecked();
    await push.click();
    await expect(push).toBeChecked();
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: t.signOut }).click();
    await expect(push).toHaveCount(0);
    // Signed out, this device receives nothing.
    await expect.poll(() => calls).toEqual(["save", "delete"]);
    if (!same)
      await page.evaluate(() =>
        localStorage.setItem("tradio-push-resume", "someone-else"),
      );
    // The stored session signs back in on the next load.
    await page.goto("/en/?again#settings");
    await expect(push).toBeEnabled();
    if (same) {
      await expect(push).toBeChecked();
      expect(calls).toEqual(["save", "delete", "save"]);
    } else {
      await page.waitForTimeout(500);
      await expect(push).not.toBeChecked();
      expect(calls).toEqual(["save", "delete"]);
    }
  });

test("deleting the account confirms it on the welcome page", async ({
  page,
}) => {
  await mockAuth(page, { verify: [200], update: [] });
  const deleted: string[] = [];
  await mockMember(page, {
    delete_account: ({ p_owner }) => {
      deleted.push(p_owner!);
    },
  });
  await storeSession(page);
  await page.goto("/en/#settings");
  await page.getByRole("button", { name: t.deleteTitle }).click();
  await field(page, t.deleteConfirm).fill(t.deleteWord);
  await page.getByRole("button", { name: t.deleteButton }).click();
  // Deleting ends the session and remounts the app; the message must survive.
  await expect(page.getByText(t.deleted, { exact: true })).toBeVisible();
  expect(deleted).toEqual([user.id]);
  await page.getByRole("button", { name: t.ok, exact: true }).click();
  await expect(page.getByText(t.deleted, { exact: true })).toHaveCount(0);
  await expect(page).toHaveURL(/\/en\/(#home)?$/);
});

test("a used or expired link says so", async ({ page }) => {
  await mockAuth(page, { verify: [403, "otp_expired"], update: [] });
  await page.goto("/en/#reset/" + token);
  await field(page, t.newPassword).fill("Sample123!");
  await field(page, t.repeat).fill("Sample123!");
  await page.getByRole("button", { name: t.resetSave }).click();
  await expect(page.getByText(t.resetExpired)).toBeVisible();
  await expect(page.getByLabel(t.newPassword, { exact: true })).toHaveCount(0);
  await expect(page).toHaveURL(/#reset$/);
});

test("a link without a token is expired at once", async ({ page }) => {
  await mockAuth(page, { verify: [200], update: [] });
  await page.goto("/en/#reset");
  await expect(page.getByText(t.resetExpired)).toBeVisible();
});

for (const lang of ["el", "en"] as const) {
  test(`empty suggestions explain the next step ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockAuth(page, { verify: [200], update: [] });
    await mockMember(
      page,
      {
        album_follows: () => ({
          owner: user.id,
          revision: 1,
          ids: ["fifa-world-cup-2026"],
        }),
        my_friends: () => ({ friends: [], incoming: [], outgoing: [] }),
        my_trades: () => [],
        trade_suggestions: () => ({ hasArea: true, matches: [] }),
        search_collectors: () => ({ page: 0, hasMore: false, results: [] }),
      },
      lang,
    );
    await storeSession(page);
    await page.goto((lang === "el" ? "/" : "/en/") + "#trades");
    const hint = page.getByText(
      lang === "el" ? /Καταχώρισε τα διπλά σου/ : /Add your spares/,
    );
    await expect(hint).toBeVisible();
    const m = labels[lang];
    await page.getByRole("button", { name: m.near, exact: true }).click();
    await expect(
      page.getByText(lang === "el" ? /Επίλεξε «Όλοι»/ : /Choose “All”/),
    ).toBeVisible();
    await page.getByRole("button", { name: m.all, exact: true }).click();
    await expect(hint).toBeVisible();
    await page
      .getByRole("button", {
        name: lang === "el" ? "Βρες συλλέκτες" : "Find collectors",
        exact: true,
      })
      .click();
    await expect(
      page.getByText(
        lang === "el" ? /Δοκίμασε ξανά αργότερα/ : /Try again later/,
      ),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  });
}

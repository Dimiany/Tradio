import { expect, test, type Page } from "@playwright/test";
import { createCollectorAgent } from "../supabase/functions/collector-agent/handler";
import { catalogue, extraVariant } from "../src/catalogue";

// The assistant's screen against a synthetic session: Auth and the RPCs are
// mocked, the Edge Function handler is the real one. No Supabase stack.
test.skip(
  process.env.LOCAL_ACCOUNTS_TEST !== "1" ||
    process.env.EXPO_PUBLIC_COLLECTOR_AGENT !== "1",
  "Requires the account build with the assistant enabled",
);

const owner = "10000000-0000-4000-8000-000000000001";
const album = catalogue.find(({ id }) => id === "euroleague-2026-27")!;
const worldCup = catalogue.find(({ id }) => id === "fifa-world-cup-2026")!;
const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
};

type Reply = { content?: string; tools?: [string, object?][] };
async function open(
  page: Page,
  lang: "el" | "en",
  spares = {},
  replies: Reply[] = [],
  mode?: "full",
  follows = [album],
) {
  const user = {
    id: owner,
    aud: "authenticated",
    role: "authenticated",
    email: "collector@example.invalid",
    app_metadata: {},
    user_metadata: {},
    created_at: "2026-01-01T00:00:00Z",
  };
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const token = [
    encode({ alg: "HS256", typ: "JWT" }),
    encode({ sub: owner, exp: expires, role: "authenticated" }),
    "synthetic",
  ].join(".");
  const writes: unknown[] = [];
  const prompts: string[] = [];
  let revision = 1;
  const collection = {
    library: { [album.id]: spares },
    modes:
      !mode && Object.keys(spares).length ? { [album.id]: "duplicates" } : {},
    missing: {},
  };
  const names = ({ id, en, el }: typeof album) => ({ id, en, el });
  const asked = (id?: string) => {
    const found = follows.find((item) => item.id === id);
    return found
      ? {
          ...names(found),
          codes: found.codes.map((code) => ({
            code,
            printed: extraVariant(found, code)?.displayCode ?? null,
          })),
        }
      : null;
  };
  const agent = createCollectorAgent(
    {
      supabaseUrl: "https://local.example.invalid",
      publishableKey: "fixture",
      pilotOwner: owner,
      cloudflareAccount: "fixture",
      cloudflareToken: "fixture",
      budgetUrl: "https://budget.example.invalid",
      budgetToken: "fixture",
      subjectKey: "fixture",
    },
    async (url, options) => {
      if (String(url).startsWith("https://budget."))
        return new Response(null, { status: 204 });
      if (String(url).startsWith("https://api.cloudflare.com")) {
        prompts.push(String(options?.body));
        const next = replies.shift();
        return next
          ? Response.json({
              choices: [
                {
                  message: next.tools
                    ? {
                        tool_calls: next.tools.map(([name, input]) => ({
                          function: {
                            name,
                            arguments: JSON.stringify(input ?? {}),
                          },
                        })),
                      }
                    : { content: next.content },
                },
              ],
            })
          : new Response(null, { status: 429 });
      }
      return String(url).endsWith("/auth/v1/user")
        ? Response.json(user)
        : Response.json({
            albums: follows.map(names),
            album: asked(JSON.parse(String(options?.body)).p_album),
          });
    },
  );
  const write = (body: Record<string, unknown>) => {
    writes.push(body);
    return ++revision;
  };
  const rpc: Record<string, (body: Record<string, unknown>) => unknown> = {
    collector_profile: () => ({
      alias: "Collector",
      language: lang,
      area: null,
      avatar: null,
      termsAccepted: true,
      emailVerified: true,
    }),
    inventory_snapshot: () => ({ owner, revision, ...collection }),
    album_follows: () => ({
      owner,
      revision: 1,
      ids: follows.map(({ id }) => id),
    }),
    trade_suggestions: () => ({
      hasArea: true,
      matches: [
        {
          id: "20000000-0000-4000-8000-000000000002",
          alias: "SecretName",
          area: "athens",
          band: 1,
          pairs: 2,
          giveTotal: 2,
          receiveTotal: 2,
          give: ["045", "046"],
          receive: ["012", "013"],
        },
      ],
    }),
    my_trades: () => [],
    commit_collection: write,
    commit_inventory: write,
  };
  const origin = process.env.EXPO_PUBLIC_SUPABASE_URL!;
  await page.route(origin + "/**", async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (request.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers: cors });
    if (pathname.endsWith("/functions/v1/collector-agent")) {
      const reply = await agent(
        new Request("https://local.example.invalid", {
          method: "POST",
          headers: { Authorization: "Bearer " + token },
          body: request.postData() ?? "",
        }),
      );
      return route.fulfill({
        status: reply.status,
        headers: { ...cors, "content-type": "application/json" },
        body: await reply.text(),
      });
    }
    if (pathname.endsWith("/auth/v1/user"))
      return route.fulfill({ headers: cors, json: user });
    const answer = rpc[pathname.split("/").pop()!];
    return answer
      ? route.fulfill({
          headers: cors,
          json: answer(request.postDataJSON() ?? {}),
        })
      : route.fulfill({ status: 404, headers: cors, json: {} });
  });
  await page.addInitScript(
    ([key, session]) => localStorage.setItem(key!, session!),
    [
      `sb-${new URL(origin).hostname.split(".")[0]}-auth-token`,
      JSON.stringify({
        access_token: token,
        refresh_token: "synthetic",
        token_type: "bearer",
        expires_in: 3600,
        expires_at: expires,
        user,
      }),
    ],
  );
  await page.goto(lang === "el" ? "/#albums" : "/en/#albums");
  return { writes, prompts };
}

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" }).first();

const launcher = (page: Page) =>
  page.getByRole("button", { name: /AI Collector Assistant/ });

for (const lang of ["el", "en"] as const)
  for (const width of [320, 390, 1280])
    test(`the floating button opens a chat that fits in ${lang} at ${width}`, async ({
      page,
    }) => {
      const en = lang === "en";
      await page.setViewportSize({ width, height: 844 });
      const { writes, prompts } = await open(page, lang, {
        "012": 4,
        "014": 2,
      });
      await expect(launcher(page)).toBeInViewport({ ratio: 1 });
      await page.screenshot({
        path: `test-results/collector-agent-button-${lang}-${width}.png`,
        animations: "disabled",
      });
      const spot = (await launcher(page).boundingBox())!;
      expect(Math.min(spot.width, spot.height)).toBeGreaterThanOrEqual(44);
      expect(spot.width).toBe(spot.height);
      if (width === 1280) {
        await launcher(page).hover();
        await expect(page.getByText("AI Collector Assistant")).toBeVisible();
        await page.screenshot({
          path: `test-results/collector-agent-hover-${lang}.png`,
          animations: "disabled",
        });
      }
      await launcher(page).click();
      await expect(page.getByText("Workers AI")).toHaveCount(0);
      await page.screenshot({
        path: `test-results/collector-agent-welcome-${lang}-${width}.png`,
        animations: "disabled",
      });
      const message = page.getByLabel(en ? "Message" : "Μήνυμα", {
        exact: true,
      });
      await message.fill(
        (en ? "Duplicates" : "Διπλά") + " S250 x2, SR236, 12, 14, 233",
      );
      // Violet glass, never orange: the field's ring and the send button.
      await expect(message).toHaveCSS("outline-color", "rgb(196, 150, 255)");
      await expect(message).toHaveCSS("outline-style", "solid");
      await expect(button(page, en ? "Send" : "Αποστολή")).toHaveCSS(
        "background-color",
        "rgb(113, 40, 217)",
      );
      await page.screenshot({
        path: `test-results/collector-agent-draft-${lang}-${width}.png`,
        animations: "disabled",
      });
      await button(page, en ? "Send" : "Αποστολή").click();

      const lines = page.getByRole("listitem");
      await expect(lines).toHaveCount(5);
      await expect(
        page.getByRole("listitem", { name: /^S250, .* 0 (to|σε) 2 / }),
      ).toBeVisible();
      // Setting fewer spares than listed is spelled out, not only coloured.
      await expect(
        page.getByText(
          en ? "Fewer than you have listed" : "Λιγότερα από όσα έχεις δηλώσει",
        ),
      ).toHaveCount(1);
      const confirm = button(page, en ? "Confirm" : "Επιβεβαίωση");
      await expect(confirm).toBeInViewport({ ratio: 1 });
      const box = (await confirm.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      // No name breaks inside a word: each fits its column unbroken.
      expect(
        await lines.evaluateAll((rows) =>
          rows.flatMap((row) =>
            Array.from(row.querySelectorAll<HTMLElement>("[dir=auto]"))
              .filter((text) => {
                const { width } = text.getBoundingClientRect();
                const probe = text.cloneNode(true) as HTMLElement;
                probe.style.width = "min-content";
                probe.style.overflowWrap = "normal";
                probe.style.position = "absolute";
                text.parentElement!.append(probe);
                const least = probe.getBoundingClientRect().width;
                probe.remove();
                return least > width + 1;
              })
              .map((text) => text.textContent),
          ),
        ),
      ).toEqual([]);
      await page.screenshot({
        path: `test-results/collector-agent-sheet-${lang}-${width}.png`,
        animations: "disabled",
      });

      expect(writes).toHaveLength(0);
      await confirm.click();
      await expect(
        page.getByText(en ? "Saved!" : "Αποθηκεύτηκε!"),
      ).toBeVisible();
      expect(writes).toHaveLength(1);
      // Undo is part of the conversation.
      await button(page, en ? "Undo" : "Αναίρεση").click();
      await expect(
        page.getByText(en ? /put it back/ : /το έφερα όπως ήταν/),
      ).toBeVisible();
      expect(writes).toHaveLength(2);
      expect(prompts).toHaveLength(0);
      await page.keyboard.press("Escape");
      await expect(launcher(page)).toBeFocused();
    });

test("a long list folds and unknown codes wait for the collector", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { writes } = await open(page, "en");
  await launcher(page).click();
  const message = page.getByLabel("Message", { exact: true });
  await message.fill("Missing 12-40");
  await button(page, "Send").click();
  const lines = page.getByRole("listitem");
  await expect(lines).toHaveCount(6);
  await expect(button(page, "Confirm")).toBeInViewport({ ratio: 1 });
  await button(page, "Show all 29").click();
  await expect(lines).toHaveCount(29);
  await button(page, "Show fewer").click();
  await expect(lines).toHaveCount(6);

  await message.fill("Duplicates 12, 999, S999");
  await button(page, "Send").click();
  await expect(page.getByText("S999", { exact: true })).toBeVisible();
  await expect(button(page, "Confirm")).toHaveCount(0);
  await page.screenshot({
    path: "test-results/collector-agent-sheet-invalid.png",
    animations: "disabled",
  });
  await button(page, "Continue without them").click();
  await expect(button(page, "Confirm")).toBeVisible();
  await button(page, "Cancel").click();
  await expect(lines).toHaveCount(0);
  expect(writes).toHaveLength(0);
});

test("suggestions and bare numbers answer from the collection without the model", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 844 });
  const { writes, prompts } = await open(
    page,
    "el",
    { "045": 2, "046": 1 },
    [],
    "full",
  );
  await launcher(page).click();
  const message = page.getByLabel("Μήνυμα", { exact: true });
  await expect(message).toBeFocused();
  await button(page, "Τι μου λείπει;").click();
  await expect(page.getByText(/Σου λείπουν 466 αυτοκόλλητα/)).toBeVisible();
  await page.screenshot({
    path: "test-results/collector-agent-missing.png",
    animations: "disabled",
  });
  await button(page, "Πού βρίσκομαι;").click();
  await expect(page.getByText(/Έχεις 2 από τα 468/)).toBeVisible();
  await message.fill("45;");
  await message.press("Enter");
  await expect(page.getByText(/μάλιστα 1 διπλό/)).toBeVisible();
  await button(page, "Έδωσα ένα").click();
  await expect(
    page.getByRole("listitem", { name: /^045, .*από 2 σε 1 αντίτυπα/ }),
  ).toBeVisible();
  await message.fill("ναι");
  await message.press("Enter");
  await expect(page.getByText(/Αποθηκεύτηκε! Έχεις πλέον 2/)).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(prompts).toHaveLength(0);
  // Moving to another screen keeps the window and the conversation.
  await page.evaluate(() => (location.hash = "#trades"));
  await expect(page.getByText(/Αποθηκεύτηκε! Έχεις πλέον 2/)).toBeVisible();
  // Outside the free quota the buttons go on working.
  await message.fill("πες μου κάτι");
  await message.press("Enter");
  await expect(page.getByText(/δωρεάν όριό μου/)).toBeVisible();
  await button(page, "Οι ανταλλαγές μου").click();
  await expect(
    page.getByText("Δεν έχεις ανοιχτές ανταλλαγές.", { exact: true }),
  ).toBeVisible();
});

test("a conversation follows names and several requests, and hides collectors from the model", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { writes, prompts } = await open(
    page,
    "el",
    { "045": 2, "046": 2 },
    [
      { content: "Γεια σου! Τι πήρες σήμερα;" },
      { tools: [["check_stickers", { codes: ["12", "45"] }]] },
      {
        tools: [
          ["propose_change", { kind: "add", codes: ["12"] }],
          ["propose_change", { kind: "remove", codes: ["45"] }],
        ],
      },
      { tools: [["find_collectors", {}]] },
      // An unusable answer is asked for once more before giving up.
      { tools: [["delete_everything", {}]] },
      { tools: [["delete_everything", {}]] },
      { content: "Καλή συνέχεια!" },
      { tools: [["open_screen", { screen: "settings" }]] },
    ],
    "full",
  );
  await launcher(page).click();
  const message = page.getByLabel("Μήνυμα", { exact: true });
  const say = async (text: string) => {
    await message.fill(text);
    await message.press("Enter");
    await expect(message).toHaveValue("");
  };
  await say("γεια");
  await expect(page.getByText("Τι πήρες σήμερα;")).toBeVisible();
  await say("έχω τα 12 και 45;");
  await expect(page.getByText(/έχεις 1 και σου λείπουν 1/)).toBeVisible();
  await say("πήρα το πρώτο και έδωσα το άλλο");
  await expect(
    page.getByRole("listitem", { name: /^012, .*από 0 σε 1 αντίτυπα/ }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/collector-agent-chat-proposal.png",
    animations: "disabled",
  });
  expect(writes).toHaveLength(0);
  // The second change waits for the answer to the first.
  await say("Ναι!");
  await expect(
    page.getByRole("listitem", { name: /^045, .*από 2 σε 1 αντίτυπα/ }),
  ).toBeVisible();
  expect(writes).toHaveLength(1);
  await say("όχι");
  await expect(page.getByText(/δεν άλλαξα τίποτα/)).toBeVisible();
  expect(writes).toHaveLength(1);
  await say("ποιος έχει αυτά που μου λείπουν;");
  await expect(page.getByText("SecretName", { exact: true })).toBeVisible();
  await page.screenshot({
    path: "test-results/collector-agent-chat.png",
    animations: "disabled",
  });
  await say("σβήσ' τα όλα");
  await expect(page.getByText(/Δεν το κατάλαβα/)).toBeVisible();
  await say("ευχαριστώ");
  await expect(page.getByText("Καλή συνέχεια!")).toBeVisible();
  // Answers to the sheets came from the app; no name reached the model.
  expect(prompts).toHaveLength(7);
  expect(prompts.join()).not.toContain("SecretName");
  expect(prompts[1]).toContain("Τι πήρες σήμερα;");
  for (const prompt of prompts) {
    const roles = JSON.parse(prompt)
      .messages.slice(1)
      .map(({ role }: { role: string }) => role);
    expect(roles).toEqual(
      roles.map((_: string, i: number) => (i % 2 ? "assistant" : "user")),
    );
  }
  // A phone closes the window on the screen it was asked for.
  await say("πήγαινέ με στις ρυθμίσεις").catch(() => {});
  await expect(page).toHaveURL(/#settings/);
  await expect(launcher(page)).toBeVisible();
  await launcher(page).click();
  await expect(page.getByText("Καλή συνέχεια!")).toBeVisible();
});

test("the whole album is completed after one confirmation and undone in words", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 844 });
  const { writes, prompts } = await open(
    page,
    "el",
    { "045": 2 },
    [
      { tools: [["change_all", { action: "complete" }]] },
      // A team in the tool for single stickers offers the whole team.
      { tools: [["propose_change", { kind: "add", names: ["Ολυμπιακός"] }]] },
    ],
    "full",
  );
  await launcher(page).click();
  const message = page.getByLabel("Μήνυμα", { exact: true });
  const say = async (text: string) => {
    await message.fill(text);
    await message.press("Enter");
  };
  await say("συμπλήρωσέ τα όλα");
  // The question and its answer are on screen together.
  await expect(page.getByText(/και τα 467 αυτοκόλλητα/)).toBeInViewport({
    ratio: 1,
  });
  await expect(button(page, "Επιβεβαίωση")).toBeInViewport({ ratio: 1 });
  await page.screenshot({
    path: "test-results/collector-agent-complete.png",
    animations: "disabled",
  });
  expect(writes).toHaveLength(0);
  await say("ναι");
  await expect(page.getByText(/Έχεις πλέον 468 από 468/)).toBeVisible();
  expect(writes).toHaveLength(1);
  await say("αναίρεσέ το");
  await expect(page.getByText(/το έφερα όπως ήταν/)).toBeVisible();
  expect(writes).toHaveLength(2);
  await say("τι μπορείς να κάνεις;");
  await expect(page.getByText(/Μπορείς να μου πεις/)).toBeVisible();
  await page.screenshot({
    path: "test-results/collector-agent-help.png",
    animations: "disabled",
  });
  expect(prompts).toHaveLength(1);
  await say("πήρα όλο τον Ολυμπιακό");
  await button(page, "Όλα για «Ολυμπιακός»").click();
  await expect(
    page.getByText(/που σου λείπουν για «Ολυμπιακός»/),
  ).toBeVisible();
  await expect(button(page, "Επιβεβαίωση")).toBeVisible();
  expect(writes).toHaveLength(2);
});

for (const width of [320, 1280])
  test(`minimising keeps the conversation and closing ends it at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await open(page, "el", { "045": 2 }, [], "full");
    await launcher(page).click();
    await button(page, "Τα διπλά μου").click();
    const answer = page.getByText(/Έχεις διπλά σε 1 αυτοκόλλητο/);
    await expect(answer).toBeVisible();
    await page.getByLabel("Μήνυμα", { exact: true }).fill("πρόχειρο");
    const minimize = button(page, /^Ελαχιστοποίηση/);
    await expect(minimize).toBeInViewport({ ratio: 1 });
    await page.screenshot({
      path: `test-results/collector-agent-minimize-${width}.png`,
      animations: "disabled",
    });
    await minimize.click();
    await expect(answer).toHaveCount(0);
    await expect(launcher(page)).toBeFocused();
    await launcher(page).click();
    await expect(answer).toBeVisible();
    await expect(page.getByLabel("Μήνυμα", { exact: true })).toHaveValue(
      "πρόχειρο",
    );
    await button(page, /^Κλείσιμο και τέλος/).click();
    await launcher(page).click();
    await expect(answer).toHaveCount(0);
    await expect(page.getByLabel("Μήνυμα", { exact: true })).toHaveValue("");
  });

test("one album needs no question", async ({ page }) => {
  await open(page, "el", { "045": 2 }, [], "full");
  await launcher(page).click();
  await expect(page.getByText(/Με ποιο άλμπουμ/)).toHaveCount(0);
  await expect(button(page, "Τι μου λείπει;")).toBeVisible();
});

for (const width of [320, 1280])
  test(`with two albums the assistant asks which one at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    const { writes, prompts } = await open(
      page,
      "el",
      { "045": 2 },
      [{ tools: [["propose_change", { kind: "add", codes: ["FWC 3"] }]] }],
      "full",
      [album, worldCup],
    );
    await launcher(page).click();
    const chat = page.getByRole("dialog");
    const choice = (name: string) =>
      chat.getByRole("button", { name, exact: true });
    await expect(chat.getByText(/Με ποιο άλμπουμ/)).toBeVisible();
    await expect(chat.getByRole("combobox")).toHaveCount(0);
    await expect(choice(album.el)).toBeInViewport({ ratio: 1 });
    await expect(choice(worldCup.el)).toBeInViewport({ ratio: 1 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.screenshot({
      path: `test-results/collector-agent-albums-${width}.png`,
      animations: "disabled",
    });
    // A request made before the choice waits for it.
    const message = page.getByLabel("Μήνυμα", { exact: true });
    await message.fill("πήρα το FWC 3");
    await message.press("Enter");
    await expect(chat.getByText(/Με ποιο άλμπουμ/)).toHaveCount(2);
    expect(prompts).toHaveLength(0);
    await choice(worldCup.el).click();
    await expect(
      page.getByRole("listitem", { name: /^FWC 3, .*από 0 σε 1/ }),
    ).toBeVisible();
    expect(prompts).toHaveLength(1);
    await page.screenshot({
      path: `test-results/collector-agent-album-chosen-${width}.png`,
      animations: "disabled",
    });
    await choice("Ακύρωση").click();
    // Changing album in words, answered in words.
    await message.fill("άλλαξε άλμπουμ");
    await message.press("Enter");
    await expect(chat.getByText(/Με ποιο άλμπουμ/)).toHaveCount(3);
    await message.fill("euroleague");
    await message.press("Enter");
    await expect(chat.getByText(/Έχεις 1 από τα 468/)).toBeVisible();
    await expect(choice("Άλλο άλμπουμ")).toBeVisible();
    expect(prompts).toHaveLength(1);
    expect(writes).toHaveLength(0);
  });

test("a conversation left for half an hour starts afresh", async ({ page }) => {
  await page.clock.install();
  await page.setViewportSize({ width: 1280, height: 844 });
  await open(page, "el", { "045": 2 }, [], "full", [album, worldCup]);
  await launcher(page).click();
  const chat = page.getByRole("dialog");
  await chat.getByRole("button", { name: album.el, exact: true }).click();
  const answer = chat.getByText(/Έχεις 1 από τα 468/);
  await expect(answer).toBeVisible();
  await page.clock.fastForward("20:00");
  await expect(answer).toBeVisible();
  // Typing keeps it alive, and an unsent draft outlives the conversation.
  const message = page.getByLabel("Μήνυμα", { exact: true });
  await message.fill("πρόχειρο");
  await page.clock.fastForward("20:00");
  await expect(answer).toBeVisible();
  await page.clock.fastForward("11:00");
  await expect(answer).toHaveCount(0);
  await expect(chat.getByText(/Με ποιο άλμπουμ/)).toHaveCount(1);
  await expect(message).toHaveValue("πρόχειρο");
});

for (const width of [320, 1280])
  test(`the assistant offers help once a day at ${width}`, async ({ page }) => {
    await page.clock.install();
    await page.setViewportSize({ width, height: 844 });
    await open(page, "el", { "045": 2 }, [], "full");
    await expect(launcher(page)).toBeVisible();
    const offer = page.getByRole("status").filter({
      has: page.getByRole("button", { name: "Απόκρυψη μηνύματος" }),
    });
    await expect(offer).toHaveCount(0);
    await page.clock.fastForward("00:26");
    await expect(offer).toBeInViewport({ ratio: 1 });
    await page.screenshot({
      path: `test-results/collector-agent-nudge-${width}.png`,
      animations: "disabled",
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    // It leaves by itself and does not come back the same day.
    await page.clock.fastForward("00:13");
    await expect(offer).toHaveCount(0);
    await page.reload();
    await expect(launcher(page)).toBeVisible();
    await page.clock.fastForward("00:30");
    await expect(offer).toHaveCount(0);
    // The next day a tap on it opens the chat.
    await page.evaluate(() =>
      localStorage.removeItem("tradio:assistant-nudge"),
    );
    await page.reload();
    await expect(launcher(page)).toBeVisible();
    await page.clock.fastForward("00:26");
    await offer.getByRole("button").first().click();
    await expect(page.getByLabel("Μήνυμα", { exact: true })).toBeVisible();
    await expect(offer).toHaveCount(0);
  });

test("a failed access check is tried again on the next screen", async ({
  page,
}) => {
  await open(page, "en");
  await expect(launcher(page)).toBeVisible();
  let failures = 0;
  await page.route("**/functions/v1/collector-agent", (route) => {
    if (route.request().method() === "OPTIONS" || failures++)
      return route.fallback();
    return route.fulfill({ status: 503, headers: cors, json: {} });
  });
  const failed = page.waitForResponse(
    (response) =>
      response.url().endsWith("/collector-agent") && response.status() === 503,
  );
  await page.reload();
  await failed;
  await expect(page.getByText("My Albums").first()).toBeVisible();
  await expect(launcher(page)).toHaveCount(0);
  await page.evaluate(() => (location.hash = "#home"));
  await expect(launcher(page)).toBeVisible();
});

test("an unclear name becomes a choice", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const star = album.sticker("233")!.name;
  const { writes } = await open(
    page,
    "el",
    { "045": 2 },
    [{ tools: [["propose_change", { kind: "add", names: [star] }]] }],
    "full",
  );
  await launcher(page).click();
  const message = page.getByLabel("Μήνυμα", { exact: true });
  await message.fill("πήρα τον " + star);
  await message.press("Enter");
  await expect(page.getByText(`Ποιο «${star}» εννοείς;`)).toBeVisible();
  await page.screenshot({
    path: "test-results/collector-agent-pick.png",
    animations: "disabled",
  });
  await button(page, "233 " + star).click();
  await expect(page.getByRole("listitem", { name: /^233, / })).toBeVisible();
  await button(page, "Επιβεβαίωση").click();
  await expect(page.getByText(/Αποθηκεύτηκε! Έχεις πλέον 2/)).toBeVisible();
  expect(writes).toHaveLength(1);
});

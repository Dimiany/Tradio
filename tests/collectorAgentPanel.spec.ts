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
const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
};

type Reply = { content?: string; tool?: string; input?: object };
async function open(
  page: Page,
  lang: "el" | "en",
  spares = {},
  replies: Reply[] = [],
  mode?: "full",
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
  const names = { id: album.id, en: album.en, el: album.el };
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
                  message: next.tool
                    ? {
                        tool_calls: [
                          {
                            function: {
                              name: next.tool,
                              arguments: JSON.stringify(next.input ?? {}),
                            },
                          },
                        ],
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
            albums: [names],
            album: JSON.parse(String(options?.body)).p_album
              ? {
                  ...names,
                  codes: album.codes.map((code) => ({
                    code,
                    printed: extraVariant(album, code)?.displayCode ?? null,
                  })),
                }
              : null,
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
    album_follows: () => ({ owner, revision: 1, ids: [album.id] }),
    collector_matches: () => ({
      canEnable: true,
      maxBand: 1,
      fresh: true,
      matches: [
        {
          id: "20000000-0000-4000-8000-000000000002",
          alias: "SecretName",
          band: 1,
          pairs: 2,
          give: ["045", "046"],
          receive: ["012", "013"],
        },
      ],
    }),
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

for (const lang of ["el", "en"] as const)
  for (const width of [320, 390, 1280])
    test(`proposal sheet fits and confirms in ${lang} at ${width}`, async ({
      page,
    }) => {
      const en = lang === "en";
      await page.setViewportSize({ width, height: 844 });
      const { writes } = await open(page, lang, { "012": 4, "014": 2 });
      await button(
        page,
        en ? "Collection assistant" : "Βοηθός συλλογής",
      ).click();
      await page
        .getByLabel(en ? "Message" : "Μήνυμα", { exact: true })
        .fill((en ? "Duplicates" : "Διπλά") + " S250 x2, SR236, 12, 14, 233");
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
      await expect(
        page.getByText(en ? "No change" : "Χωρίς αλλαγή"),
      ).toHaveCount(1);

      // The sheet scrolls itself into view, clear of the phone navigation.
      const confirm = button(page, en ? "Confirm" : "Επιβεβαίωση");
      await expect(confirm).toBeInViewport({ ratio: 1 });
      const box = (await confirm.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(
        await page.evaluate(
          ([x, y]) =>
            document
              .elementFromPoint(x!, y!)
              ?.closest("[role=button],button")
              ?.getAttribute("aria-label"),
          [box.x + box.width / 2, box.y + box.height - 3],
        ),
      ).toBe(en ? "Confirm" : "Επιβεβαίωση");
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
        page.getByText(en ? "List saved." : "Η λίστα αποθηκεύτηκε."),
      ).toBeVisible();
      expect(writes).toHaveLength(1);
    });

test("a long list folds and unknown codes block the write", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { writes } = await open(page, "en");
  await button(page, "Collection assistant").click();
  const message = page.getByLabel("Message", { exact: true });
  await message.fill("Missing 12-40");
  await button(page, "Send").click();
  const lines = page.getByRole("listitem");
  await expect(lines).toHaveCount(6);
  await expect(button(page, "Confirm")).toBeInViewport({ ratio: 1 });
  await page.screenshot({
    path: "test-results/collector-agent-sheet-folded.png",
    animations: "disabled",
  });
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
  await button(page, "Cancel").click();
  await expect(lines).toHaveCount(0);
  expect(writes).toHaveLength(0);
});

test("a conversation adds a pack, answers from the collection and hides names from the model", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { writes, prompts } = await open(
    page,
    "el",
    { "045": 2, "046": 2 },
    [
      { content: "Γεια σου! Τι πήρες σήμερα;" },
      { tool: "check_stickers", input: { codes: ["12", "45"] } },
      { tool: "propose_change", input: { kind: "add", codes: ["12", "45"] } },
      { tool: "find_collectors" },
      { content: "Καλή συνέχεια!" },
    ],
    "full",
  );
  await button(page, "Βοηθός συλλογής").click();
  const message = page.getByLabel("Μήνυμα", { exact: true });
  const say = async (text: string) => {
    await message.fill(text);
    await message.press("Enter");
    await expect(message).toHaveValue("");
  };
  await say("γεια");
  await expect(page.getByText("Τι πήρες σήμερα;")).toBeVisible();
  await say("έχω τα 12 και 45;");
  await expect(page.getByText(/012 · .*: σου λείπει/)).toBeVisible();
  await expect(page.getByText(/045 · .*: το έχεις, 1 διπλό/)).toBeVisible();
  await say("τα πήρα σήμερα, βάλ' τα");
  await expect(
    page.getByRole("listitem", { name: /^045, .*από 2 σε 3 αντίτυπα/ }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/collector-agent-chat-proposal.png",
    animations: "disabled",
  });
  expect(writes).toHaveLength(0);
  await say("Ναι!");
  await expect(page.getByText(/Η λίστα αποθηκεύτηκε/)).toBeVisible();
  expect(writes).toHaveLength(1);
  await say("ποιος έχει αυτά που μου λείπουν;");
  await expect(page.getByText("SecretName · 2 αυτοκόλλητα")).toBeVisible();
  await page.screenshot({
    path: "test-results/collector-agent-chat.png",
    animations: "disabled",
  });
  await say("ευχαριστώ");
  await expect(page.getByText("Καλή συνέχεια!")).toBeVisible();
  // "Yes" was answered by the app; the model saw five messages and no name.
  expect(prompts).toHaveLength(5);
  expect(prompts.join()).not.toContain("SecretName");
  expect(prompts[4]).toContain("Τι πήρες σήμερα;");
  // Out of free quota: say so and keep the text for another try.
  await message.fill("μία ακόμη");
  await message.press("Enter");
  await expect(page.getByText(/έφτασε το όριο/)).toBeVisible();
  await expect(message).toHaveValue("μία ακόμη");
});

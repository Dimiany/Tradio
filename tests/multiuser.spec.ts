import { test, expect, type Browser, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { createCollectorAgent } from "../supabase/functions/collector-agent/handler.ts";

// Four collectors signed in at the same time, in separate browser contexts,
// against the disposable local Supabase stack only. This covers what the
// sequential account test cannot: match direction for the simple modes,
// a proposal answered by its recipient, and chat seen from both sides
// (and not seen by a third collector).

const suffix = randomUUID().replaceAll("-", "").slice(0, 6);
const alias = (name: string) => name + suffix;

type Collector = { page: Page; alias: string };

const btn = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).first();
const field = (page: Page, name: string) =>
  page.getByLabel(name, { exact: true }).first();

async function confirmationLink(recipient: string) {
  let code = "";
  await expect
    .poll(
      async () => {
        const inbox = await fetch(
          "http://127.0.0.1:54324/api/v1/messages",
        ).then((r) => r.json());
        for (const m of inbox.messages) {
          if (
            !m.To.some((x: { Address: string }) => x.Address === recipient) ||
            !m.Subject.includes("Confirm")
          )
            continue;
          const message = await fetch(
            "http://127.0.0.1:54324/api/v1/message/" + m.ID,
          ).then((r) => r.json());
          code = message.HTML.match(/href="([^"]*#confirm\/[^"]+)"/)?.[1] ?? "";
          return !!code;
        }
        return false;
      },
      { timeout: 15000 },
    )
    .toBeTruthy();
  return code;
}

async function signUp(browser: Browser, name: string): Promise<Collector> {
  const context = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1280, height: 800 },
  });
  // Fail within seconds on a missing control, not at the test timeout.
  context.setDefaultTimeout(15000);
  const page = await context.newPage();
  const email = randomUUID() + "@example.com";
  const password = randomUUID() + "Aa1!";
  await page.goto("/en/#albums");
  await page.getByRole("tab", { name: "Create account" }).click();
  await field(page, "Email").fill(email);
  await field(page, "Password").fill(password);
  await field(page, "Confirm password").fill(password);
  await page
    .getByRole("checkbox", { name: /I accept the terms of use/ })
    .click();
  await btn(page, "Create account").click();
  // The inbox can receive the link before the browser records the pending signup.
  await expect(page.getByText(/Check your email/)).toBeVisible({
    timeout: 15000,
  });
  const link = new URL(await confirmationLink(email));
  if (link.origin !== new URL(page.url()).origin)
    throw Error("Expected local confirmation");
  await page.goto(link.href);
  // Wizard: username, albums (none preselected), area and
  // notifications skipped.
  await field(page, "Username").fill(name);
  await btn(page, "Next").click();
  await page
    .getByRole("checkbox", { name: "Panini FIFA World Cup 2026" })
    .click();
  await btn(page, "Next").click();
  await btn(page, "Next").click();
  await btn(page, "Not now").click();
  await btn(page, "Let's go!").click();
  await expect(btn(page, "Account menu")).toBeVisible();
  // An optional swap area, saved with consent, adds distances.
  await btn(page, "Account menu").click();
  await page.getByRole("menuitem", { name: "My profile" }).click();
  await field(page, "Country").selectOption("gr");
  // Thessaloniki, not Athens: these collectors stay on the shared stack and
  // must never appear in the other account tests, which match in Athens.
  await field(page, "City").selectOption("thessaloniki");
  await page.getByRole("checkbox").first().click();
  await btn(page, "Save profile").click();
  await expect(page.getByText("Profile saved")).toBeVisible();
  await btn(page, "Trades").click();
  // Suggestions need no opt-in; distance is only a filter.
  await expect(btn(page, "Same city")).toBeVisible();
  return { page, alias: name };
}

/** Answers the question of the first entry in an album, when it appears. */
async function firstEntry(page: Page, answer: string) {
  await btn(page, answer)
    .click({ timeout: 1500 })
    .catch(() => {});
}

async function quickAdd(page: Page, code: string, times: number) {
  await btn(page, "My Albums").click();
  for (let i = 0; i < times; i++) {
    await page.getByLabel("Find or add").fill(code);
    // One write at a time: a tap during a pending save is ignored, so wait
    // for each commit before the next tap (and before any reload).
    const saved = page.waitForResponse("**/rpc/commit_inventory*");
    await btn(page, "+1").click();
    if (!i) await firstEntry(page, "Yes, I am missing the rest");
    expect((await saved).ok()).toBeTruthy();
    await expect(field(page, "Find or add")).toHaveValue("");
  }
}

async function simpleEntry(
  page: Page,
  tab: "Duplicates" | "Missing",
  codes: string,
) {
  await btn(page, "My Albums").click();
  await page
    .getByRole("button", { name: /Duplicates \/ missing|Enter duplicates/ })
    .first()
    .click();
  await page.getByRole("tab", { name: tab, exact: true }).click();
  await field(
    page,
    tab === "Duplicates" ? "Duplicate codes" : "Needed codes",
  ).fill(codes);
  await btn(page, "Add").click();
  if (tab === "Duplicates") await firstEntry(page, "No, only what I enter");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await btn(page, "Back").click();
}

async function assistantEntry(pilot: Page, other: Page) {
  const url = "http://127.0.0.1:54321";
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!key) throw Error("Missing local publishable key");
  let handler: ReturnType<typeof createCollectorAgent> | undefined;
  let pilotHeaders: Record<string, string> | undefined;
  let owner = "";
  const register = (page: Page) =>
    page.route("**/functions/v1/collector-agent", async (route) => {
      const request = route.request();
      const headers = await request.allHeaders();
      if (page === pilot && request.method() === "POST" && !handler) {
        const auth = headers.authorization ?? "";
        const user = await fetch(url + "/auth/v1/user", {
          headers: { Authorization: auth, apikey: key },
        });
        if (!user.ok) return route.abort();
        owner = (await user.json()).id;
        pilotHeaders = {
          Authorization: auth,
          apikey: key,
          "Content-Type": "application/json",
        };
        handler = createCollectorAgent({
          supabaseUrl: url,
          publishableKey: key,
          pilotOwner: owner,
          cloudflareAccount: "",
          cloudflareToken: "",
          budgetUrl: "",
          budgetToken: "",
          subjectKey: "",
        });
      }
      const upstream = new Request(request.url(), {
        method: request.method(),
        headers,
        body: request.postData() ?? undefined,
      });
      const response = handler
        ? await handler(upstream)
        : new Response(null, {
            status: 204,
            headers: {
              "Access-Control-Allow-Origin": "*",
              "Access-Control-Allow-Headers":
                "authorization, apikey, content-type, x-client-info",
              "Access-Control-Allow-Methods": "POST, OPTIONS",
            },
          });
      await route.fulfill({
        status: response.status,
        headers: Object.fromEntries(response.headers),
        body: await response.text(),
      });
    });
  await register(pilot);
  await register(other);
  await btn(pilot, "My Albums").click();
  await btn(pilot, "Open AI Collector Assistant").click();
  const snapshot = async () => {
    const response = await fetch(url + "/rest/v1/rpc/inventory_snapshot", {
      method: "POST",
      headers: pilotHeaders,
      body: "{}",
    });
    expect(response.ok).toBeTruthy();
    return response.json();
  };
  const before = await snapshot();
  const rejected = other.waitForResponse(
    (response) =>
      response.url().endsWith("/functions/v1/collector-agent") &&
      response.request().method() === "POST",
  );
  await btn(other, "My Albums").click();
  expect((await rejected).status()).toBe(403);
  await expect(btn(other, "Open AI Collector Assistant")).toHaveCount(0);

  for (const language of ["en", "el"] as const) {
    const en = language === "en";
    if (!en) await btn(pilot, "Ελληνικά").click();
    await field(pilot, en ? "Message" : "Μήνυμα").fill(
      en ? "Duplicates FWC 3" : "Διπλά FWC 3",
    );
    await btn(pilot, en ? "Send" : "Αποστολή").click();
    await expect(
      pilot.getByRole("listitem", { name: /^FWC 3,.* 0 (to|σε) 1 / }),
    ).toBeVisible();
    for (const width of [390, 1280]) {
      await pilot.setViewportSize({ width, height: 900 });
      await expect
        .poll(() => pilot.evaluate(() => document.documentElement.scrollWidth))
        .toBeLessThanOrEqual(width + 1);
      // The window becomes a full screen on a phone, so wait for the new one.
      await expect(
        pilot.getByRole("listitem", { name: /^FWC 3,/ }),
      ).toBeInViewport();
      await pilot.screenshot({
        path: `test-results/collector-agent-${language}-${width}.png`,
        animations: "disabled",
      });
    }
    expect(await snapshot()).toEqual(before);
    await btn(pilot, en ? "Cancel" : "Ακύρωση").click();
    expect(await snapshot()).toEqual(before);
  }
  await btn(pilot, "English").click();
  await field(pilot, "Message").fill("Duplicates FWC 3");
  await btn(pilot, "Send").click();
  const committed = pilot.waitForResponse("**/rpc/commit_collection*");
  await btn(pilot, "Confirm").click();
  expect((await committed).ok()).toBeTruthy();
  await expect(pilot.getByText("Saved!")).toBeVisible();
  const after = await snapshot();
  expect(after.revision).toBe(before.revision + 1);
  expect(after.modes["fifa-world-cup-2026"]).toBe("duplicates");
  expect(after.library["fifa-world-cup-2026"]["FWC 3"]).toBe(2);
  await btn(pilot, "Close and end the conversation").click();

  // Euroleague Extras appear by their printed codes (S250), never as 486, and
  // the album counts its base and Extra stickers separately.
  const euroleague = "Panini Euroleague 2026-2027";
  await btn(pilot, "Change album").click();
  await btn(pilot, "Add album").click();
  await btn(pilot, "Follow " + euroleague).click();
  await btn(pilot, euroleague).click();
  await expect(
    pilot.getByText(/^0 \/ 468 \+ 0\/40 Extra/).first(),
  ).toBeVisible();
  await btn(pilot, "Open AI Collector Assistant").click();
  // With two albums the assistant asks which one first.
  await pilot
    .getByRole("dialog")
    .getByRole("button", { name: euroleague, exact: true })
    .click();
  const followed = await snapshot();
  await field(pilot, "Message").fill("Duplicates S250 x2, 233-234");
  await btn(pilot, "Send").click();
  const card = pilot.getByRole("listitem", { name: /^S250,.* 0 to 2 / });
  await expect(card).toBeVisible();
  await expect(pilot.getByText(/\b486\b/)).toHaveCount(0);
  for (const width of [390, 1280]) {
    await pilot.setViewportSize({ width, height: 900 });
    await expect
      .poll(() => pilot.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width + 1);
    await expect(card).toBeInViewport();
    await pilot.screenshot({
      path: `test-results/collector-agent-euroleague-en-${width}.png`,
      animations: "disabled",
    });
  }
  await btn(pilot, "Cancel").click();
  expect(await snapshot()).toEqual(followed);
  await btn(pilot, "Close and end the conversation").click();
  // The rest of the scenario reads the World Cup album.
  await btn(pilot, "Change album").click();
  await pilot
    .getByRole("menu", { name: "Change album" })
    .getByRole("menuitem", { name: "Panini FIFA World Cup 2026" })
    .click();
  await expect(
    pilot.getByText("Panini FIFA World Cup 2026").first(),
  ).toBeVisible();
}

// Desktop shows the collector search inline on Trades; only phones have a
// "Find collectors" button. Results load on mount, so reload for fresh ones.
// Opens Trades with fresh results and returns the aliases the server sent.
// Search shares a 30-per-minute limit with the other match requests, and every
// reload makes several; a person never taps this fast, so on PT429 wait for
// the window to move on and try again. Search is not limited to an area, so
// assert on named collectors, never on an empty list.
async function findCollectors(page: Page): Promise<string[]> {
  await page.goto(new URL("#trades", page.url()).href);
  for (let attempt = 0; ; attempt++) {
    const search = page.waitForResponse("**/rpc/search_collectors*");
    await page.reload();
    const response = await search;
    if (response.status() === 429 && attempt < 6) {
      await page.waitForTimeout(10000);
      continue;
    }
    expect(
      response.ok(),
      `search_collectors ${response.status()} ${await response.text()}`,
    ).toBeTruthy();
    const { results } = (await response.json()) as {
      results: { alias: string }[];
    };
    await expect(
      page.getByText("Find collectors", { exact: true }).first(),
    ).toBeVisible();
    return results.map((r) => r.alias);
  }
}

const viewButton = (page: Page, name: string) =>
  page
    .getByRole("button", { name: "View · " + name, exact: true })
    // Trade suggestions have a button with the same name.
    .and(page.locator(':not([data-testid="trade-match"] *)'));

// A sticker tile reads "<code>, <name>, <team>. <n copies|Missing>. Add one".
async function expectCopies(page: Page, code: string, state: string) {
  await btn(page, "My Albums").click();
  await field(page, "Find or add").fill(code);
  await expect(
    page.getByRole("button", {
      name: new RegExp("^" + code + ",.*\\. " + state + "\\. Add one$"),
    }),
  ).toBeVisible();
  await field(page, "Find or add").fill("");
}

async function openHistory(page: Page) {
  await page.goto(new URL("#trades", page.url()).href);
  await page.reload();
  await btn(page, "History").click();
}

async function expectNoOverflow(page: Page, width: number) {
  // Right after a resize the old layout can still be measured for a frame.
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(width + 1);
}

test("four collectors: match, reserve, trade to completion, rate, chat and block", async ({
  browser,
}) => {
  test.skip(
    process.env.LOCAL_ACCOUNTS_TEST !== "1",
    "Requires a disposable Supabase stack",
  );
  test.setTimeout(300000);
  if (process.env.EXPO_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321")
    throw Error("Local Supabase only");

  // Alpha and Beta track the full album and can swap with each other.
  // Gamma declares duplicates only, Delta declares missing only.
  const alpha = await signUp(browser, alias("Alpha"));
  const beta = await signUp(browser, alias("Beta"));
  const gamma = await signUp(browser, alias("Gamma"));
  const delta = await signUp(browser, alias("Delta"));

  await quickAdd(alpha.page, "FWC 3", 2); // one spare FWC 3, FWC 4 missing
  await quickAdd(beta.page, "FWC 4", 2); // one spare FWC 4, FWC 3 missing
  if (process.env.EXPO_PUBLIC_COLLECTOR_AGENT === "1")
    await assistantEntry(gamma.page, delta.page);
  else await simpleEntry(gamma.page, "Duplicates", "FWC 3");
  await simpleEntry(delta.page, "Missing", "FWC 3, FWC 4");

  // Simple modes show only what was declared: no completion percentage and
  // no invented owned/missing totals on the album shelf.
  for (const collector of [gamma, delta]) {
    await btn(collector.page, "My Albums").click();
    await expect(collector.page.getByRole("progressbar")).toHaveCount(0);
    await expect(collector.page.getByText(/0%/)).toHaveCount(0);
  }
  await expect(
    gamma.page.getByText(/1 duplicate code · 1 spare copy/),
  ).toBeVisible();
  await expect(delta.page.getByText(/2 needed codes/)).toBeVisible();

  // Match direction: Delta (missing only) can receive from all three and
  // gives nothing back; Alpha does not match Gamma, whose spare Alpha does
  // not need and whose needs are unknown.
  await findCollectors(delta.page);
  for (const other of [alpha, beta, gamma])
    await expect(viewButton(delta.page, other.alias)).toBeVisible({
      timeout: 15000,
    });
  await viewButton(delta.page, alpha.alias).click();
  await btn(delta.page, "Propose a trade").click();
  await expect(
    delta.page.getByText("You have no spares this collector needs."),
  ).toBeVisible();
  await btn(delta.page, "Add a copy of #FWC 3").click();
  await expect(btn(delta.page, "Send proposal")).toBeDisabled();

  await findCollectors(alpha.page);
  await expect(viewButton(alpha.page, beta.alias)).toBeVisible({
    timeout: 15000,
  });
  await expect(viewButton(alpha.page, delta.alias)).toBeVisible();
  await expect(viewButton(alpha.page, gamma.alias)).toHaveCount(0);

  // Alpha proposes to Beta; Beta declines. Alpha proposes again; Beta
  // accepts and the trade reserves both spares.
  const propose = async () => {
    await findCollectors(alpha.page);
    await viewButton(alpha.page, beta.alias).click();
    await btn(alpha.page, "Propose a trade").click();
    await btn(alpha.page, "Add a copy of #FWC 3").click();
    await expect(btn(alpha.page, "Send proposal")).toBeDisabled();
    await btn(alpha.page, "Add a copy of #FWC 4").click();
    await expect(btn(alpha.page, "Send proposal")).toBeEnabled();
    await btn(alpha.page, "Send proposal").click();
    await expect(
      alpha.page.getByText("Proposal sent. It expires in 24 hours."),
    ).toBeVisible();
  };
  // Trade buttons are named "<action> · <partner>" for screen readers.
  // A declined trade leaves Active at once and is listed under History.
  const answer = async (action: "Accept" | "Decline", state: string) => {
    await beta.page.goto(new URL("#trades", beta.page.url()).href);
    await beta.page.reload();
    await expect(
      beta.page.getByText(alpha.alias + " proposed this trade."),
    ).toBeVisible({ timeout: 15000 });
    await btn(beta.page, action + " · " + alpha.alias).click();
    await btn(beta.page, "Yes").click();
    await expect(
      beta.page.getByText(alpha.alias + " proposed this trade."),
    ).toHaveCount(0, { timeout: 15000 });
    if (action === "Decline") await btn(beta.page, "History").click();
    await expect(
      beta.page.getByText(state, { exact: true }).first(),
    ).toBeVisible({ timeout: 15000 });
  };
  await propose();
  await answer("Decline", "Declined");
  await propose();
  await answer("Accept", "Accepted");
  await alpha.page.goto(new URL("#trades", alpha.page.url()).href);
  await alpha.page.reload();
  await expect(
    alpha.page.getByText("Accepted", { exact: true }).first(),
  ).toBeVisible({ timeout: 15000 });

  // Accepting reserves the only spare on each side (spares = quantity - 1 -
  // reserved), so Delta no longer finds Alpha or Beta; Gamma's spare is free.
  {
    const found = await findCollectors(delta.page);
    expect(found).toContain(gamma.alias);
    expect(found).not.toContain(alpha.alias);
    expect(found).not.toContain(beta.alias);
    await expect(viewButton(delta.page, gamma.alias)).toBeVisible();
  }

  // Chat: both parties exchange messages; Gamma, a third collector, has no
  // conversation with either and cannot see the text.
  const openChat = async (collector: Collector, other: string) => {
    await collector.page.goto(new URL("#chat", collector.page.url()).href);
    await collector.page.reload();
    const conversation = collector.page.getByRole("button", {
      name: new RegExp("^" + other + "(,|$)"),
    });
    await expect(conversation).toBeVisible({ timeout: 15000 });
    await conversation.click();
  };
  const sendChat = async (collector: Collector, body: string) => {
    await field(collector.page, "Write a message").fill(body);
    const sent = collector.page.waitForResponse("**/rpc/send_message*");
    await btn(collector.page, "Send").click();
    expect((await sent).ok()).toBeTruthy();
    await expect(collector.page.getByText(body, { exact: true })).toBeVisible();
  };
  const fromAlpha = "Hello from Alpha " + suffix;
  const fromBeta = "Hello from Beta " + suffix;
  await openChat(alpha, beta.alias);
  await sendChat(alpha, fromAlpha);
  await openChat(beta, alpha.alias);
  await expect(beta.page.getByText(fromAlpha, { exact: true })).toBeVisible({
    timeout: 15000,
  });
  await sendChat(beta, fromBeta);
  await alpha.page.bringToFront();
  await expect(alpha.page.getByText(fromBeta, { exact: true })).toBeVisible({
    timeout: 15000,
  });

  await gamma.page.goto(new URL("#chat", gamma.page.url()).href);
  await expect(
    gamma.page.getByRole("button", {
      name: new RegExp("^(" + alpha.alias + "|" + beta.alias + ")(,|$)"),
    }),
  ).toHaveCount(0);
  await expect(gamma.page.getByText(fromAlpha)).toHaveCount(0);
  await expect(gamma.page.getByText(fromBeta)).toHaveCount(0);

  // Handover: each side confirms; when both have, the trade completes and the
  // copies move. Alpha had FWC 3 x2 and Beta FWC 4 x2; each ends with one of
  // both, so neither has a spare left.
  const confirm = async (collector: Collector, partner: string) => {
    await collector.page.goto(new URL("#trades", collector.page.url()).href);
    await collector.page.reload();
    await btn(collector.page, "I got my stickers · " + partner).click();
    await btn(collector.page, "Yes").click();
  };
  await confirm(alpha, beta.alias);
  await expect(
    alpha.page.getByText("You confirmed the handover."),
  ).toBeVisible();
  await beta.page.goto(new URL("#trades", beta.page.url()).href);
  await beta.page.reload();
  await expect(
    beta.page.getByText("Your partner confirmed the handover."),
  ).toBeVisible();
  await confirm(beta, alpha.alias);
  for (const collector of [alpha, beta]) {
    await openHistory(collector.page);
    await expect(
      collector.page.getByText("Completed", { exact: true }).first(),
    ).toBeVisible();
    for (const code of ["FWC 3", "FWC 4"])
      await expectCopies(collector.page, code, "1 copy");
  }
  {
    const found = await findCollectors(delta.page);
    expect(found).toContain(gamma.alias);
    expect(found).not.toContain(alpha.alias);
    expect(found).not.toContain(beta.alias);
    await expect(viewButton(delta.page, gamma.alias)).toBeVisible();
  }

  // Rating: once, from the completed trade in History.
  await openHistory(alpha.page);
  await btn(alpha.page, "Rate this trade · " + beta.alias).click();
  await btn(alpha.page, "5 stars").click();
  await btn(alpha.page, "Friendly").click();
  await btn(alpha.page, "Send rating").click();
  await expect(alpha.page.getByText("Thanks for rating.")).toBeVisible();
  await expect(btn(alpha.page, "Rate this trade · " + beta.alias)).toHaveCount(
    0,
  );

  // Block: give Alpha a spare Beta needs so they match again, then Beta
  // blocks Alpha from the chat. Neither finds the other any more, Beta's
  // inbox drops the conversation and Alpha's thread is closed for sending.
  await quickAdd(alpha.page, "FWC 5", 2);
  expect(await findCollectors(alpha.page)).toContain(beta.alias);
  await expect(viewButton(alpha.page, beta.alias)).toBeVisible();
  await openChat(beta, alpha.alias);
  await btn(beta.page, "Block").click();
  await expect(
    beta.page.getByText(
      "Block this collector? They will not be able to message you.",
    ),
  ).toBeVisible();
  const blocked = beta.page.waitForResponse("**/rpc/block_collector*");
  await btn(beta.page, "Block").click();
  expect((await blocked).ok()).toBeTruthy();
  expect(await findCollectors(alpha.page)).not.toContain(beta.alias);
  await expect(viewButton(alpha.page, beta.alias)).toHaveCount(0);
  await beta.page.goto(new URL("#chat", beta.page.url()).href);
  await beta.page.reload();
  await expect(
    beta.page.getByRole("button", {
      name: new RegExp("^" + alpha.alias + "(,|$)"),
    }),
  ).toHaveCount(0);
  await openChat(alpha, beta.alias);
  await expect(
    alpha.page.getByText("You cannot send messages to this collector."),
  ).toBeVisible();
  await expect(field(alpha.page, "Write a message")).toHaveCount(0);

  // Quick repeated taps on a tile all count: taps made while a save is
  // pending queue and are written next, so three taps are three copies, also
  // after a reload (the server's state).
  await btn(alpha.page, "My Albums").click();
  await field(alpha.page, "Find or add").fill("FWC 7");
  const tile = alpha.page.getByRole("button", { name: /^FWC 7,/ });
  for (let i = 0; i < 3; i++) await tile.click();
  await expectCopies(alpha.page, "FWC 7", "3 copies \\(2\\sspares\\)");
  await alpha.page.reload();
  await expectCopies(alpha.page, "FWC 7", "3 copies \\(2\\sspares\\)");

  // Signed-in screens fit a phone and a desktop width without sideways
  // scrolling, and the primary navigation stays reachable.
  for (const size of [
    { width: 390, height: 844 },
    { width: 1280, height: 800 },
  ]) {
    await alpha.page.setViewportSize(size);
    for (const hash of ["albums", "trades", "chat"]) {
      await alpha.page.goto(new URL("#" + hash, alpha.page.url()).href);
      await expect(btn(alpha.page, "Home")).toBeVisible();
      await expectNoOverflow(alpha.page, size.width);
    }
  }
});

test("welcome page becomes interactive within a generous budget", async ({
  page,
}) => {
  test.skip(
    process.env.LOCAL_ACCOUNTS_TEST !== "1",
    "Requires the local build served by the account workflow",
  );
  const started = Date.now();
  await page.goto("/en/");
  await expect(
    page.getByRole("heading", { name: /Find and trade/ }),
  ).toBeVisible();
  const elapsed = Date.now() - started;
  console.log(`welcome heading visible after ${elapsed}ms`);
  // Loose on purpose: this catches a broken or hanging bundle, not CI noise.
  expect(elapsed).toBeLessThan(20000);
});

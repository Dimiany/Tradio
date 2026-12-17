import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";

// Sync trace for the cross-device steps, printed only when the test fails.
// Tokens are stripped; the stack is disposable and the account is random.
const trace: string[] = [];
const started = Date.now();
function record(tab: string, page: Page) {
  const note = (line: string) =>
    trace.push(
      `${((Date.now() - started) / 1000).toFixed(2)} ${tab} ${line
        .replace(/"access_token":"[^"]+"/g, '"access_token":"…"')
        .slice(0, 300)}`,
    );
  page.on("websocket", (socket) => {
    note("ws open");
    socket.on("framesent", (f) => {
      const text = String(f.payload);
      if (!text.includes("phoenix")) note("ws > " + text);
    });
    socket.on("framereceived", (f) => {
      const text = String(f.payload);
      if (!text.includes('"heartbeat"') && !text.includes("phoenix"))
        note("ws < " + text);
    });
    socket.on("close", () => note("ws closed"));
  });
  page.on("response", async (r) => {
    if (/inventory_snapshot|commit_inventory/.test(r.url()))
      note(
        `${r.status()} ${r.url().split("/").pop()} ${await r.text().then(
          (t) => t.slice(0, 120),
          () => "",
        )}`,
      );
  });
  page.on("console", (m) => note("console " + m.type() + " " + m.text()));
}
test.afterEach(async ({}, info) => {
  if (info.status !== info.expectedStatus) console.log(trace.join("\n"));
});

test("welcome gate, verified account, profile, withdrawal and sign-out isolation", async ({
  page,
  browser,
  request,
}) => {
  test.skip(
    process.env.LOCAL_ACCOUNTS_TEST !== "1",
    "Requires a disposable Supabase stack",
  );
  test.setTimeout(60000);
  record("first", page);
  if (process.env.EXPO_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321")
    throw Error("Local Supabase only");
  const email = randomUUID() + "@example.com";
  // Auth requires lower and upper case letters and a digit.
  const password = randomUUID() + "Aa1!";
  const links = process.env.EXPO_PUBLIC_AUTH_EMAIL_MODE === "link";
  const alias = links ? "AthenaLinks" : "Athena";
  const btn = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  const field = (name: string) =>
    page.getByLabel(name, { exact: true }).first();
  // Signed-out visitors only see the welcome page: no tabs, no collection.
  const welcome = async () => {
    await expect(page.getByText("Welcome to Tradio")).toBeVisible();
    await expect(btn("My Albums")).toHaveCount(0);
    await expect(page.getByText(/ \/ 980/)).toHaveCount(0);
  };
  const menu = async (item: string) => {
    await btn("Account menu").click();
    await page.getByRole("menuitem", { name: item }).click();
  };
  async function getCode(subject: string, recipient = email) {
    let code = "";
    await expect
      .poll(
        async () => {
          const inbox = await (
            await request.get("http://127.0.0.1:54324/api/v1/messages")
          ).json();
          for (const m of inbox.messages) {
            if (
              !m.To.some((x: { Address: string }) => x.Address === recipient) ||
              !m.Subject.includes(subject)
            )
              continue;
            const message = await (
              await request.get("http://127.0.0.1:54324/api/v1/message/" + m.ID)
            ).json();
            code = links
              ? (message.HTML.match(/href="([^"]+)"/)?.[1]?.replaceAll(
                  "&amp;",
                  "&",
                ) ?? "")
              : (message.HTML.match(/\b[0-9]{8}\b/)?.[0] ?? "");
            return !!code;
          }
          return false;
        },
        { timeout: 10000 },
      )
      .toBeTruthy();
    if (links) {
      await expect(page.getByText(/Check your email/)).toBeVisible();
      const link = new URL(code);
      if (link.origin !== "http://127.0.0.1:54321")
        throw Error("Expected local email link");
      await page.goto(link.href);
    } else {
      await field("Email code").fill(code);
      await btn("Verify email").click();
    }
    // New accounts land on the username step, returning ones on the app.
    await expect(
      page.getByRole("button", { name: /^(Sign out|Account menu)$/ }).first(),
    ).toBeVisible();
  }
  await page.goto("/en/#albums");
  await welcome();
  if (process.env.EXPO_PUBLIC_AUTH_GOOGLE === "1") {
    // The local stack has no Google provider: check only that the button
    // starts a PKCE authorization, then come back.
    const authorize = page.waitForRequest(/\/auth\/v1\/authorize\?/);
    await btn("Continue with Google").click();
    const started = new URL((await authorize).url());
    expect(started.searchParams.get("provider")).toBe("google");
    expect(started.searchParams.get("code_challenge")).toBeTruthy();
    await page.goto("/en/#albums");
    await welcome();
  }
  await page.getByRole("tab", { name: "Create account" }).click();
  await field("Email").fill(email);
  await field("Password").fill(password);
  // The terms open over the form without losing what was typed.
  await btn("Terms of use").click();
  await btn("Close").click();
  await expect(field("Email")).toHaveValue(email);
  // Sign-up waits for a matching confirmation and accepted terms.
  await field("Confirm password").fill(password + "x");
  await expect(page.getByText("The passwords do not match.")).toBeVisible();
  await expect(btn("Create account")).toBeDisabled();
  await field("Confirm password").fill(password);
  await expect(btn("Create account")).toBeDisabled();
  await page
    .getByRole("checkbox", { name: /I accept the terms of use/ })
    .click();
  await expect(btn("Create account")).toBeEnabled();
  await btn("Create account").click();
  await getCode("Confirm");
  // First sign-in wizard: username, albums, optional area, welcome. Terms were
  // accepted at sign-up, so there is no terms step.
  await expect(page.getByText("Step 1 of 3")).toBeVisible();
  await expect(btn("Next")).toBeDisabled();
  await field("Username").fill(alias);
  await btn("Next").click();
  await expect(page.getByText("Which albums do you collect?")).toBeVisible();
  const firstAlbum = page.getByRole("checkbox", {
    name: "Panini FIFA World Cup 2026",
  });
  const secondAlbum = page.getByRole("checkbox", {
    name: "Panini Euroleague 2025-2026",
  });
  await expect(firstAlbum).toBeChecked();
  await firstAlbum.click();
  await expect(firstAlbum).not.toBeChecked();
  await expect(btn("Next")).toBeDisabled();
  await firstAlbum.click();
  await secondAlbum.press("Space");
  await expect(firstAlbum).toBeChecked();
  await expect(secondAlbum).toBeChecked();
  await page.setViewportSize({ width: 320, height: 780 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await btn("Ελληνικά").click();
  await expect(
    page.getByRole("checkbox", { name: "Panini Παγκόσμιο Κύπελλο FIFA 2026" }),
  ).toBeChecked();
  await expect(secondAlbum).toBeChecked();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await btn("English").click();
  await page.setViewportSize({ width: 1280, height: 720 });
  // The request route unmounts the wizard before the picks have been saved.
  await field("Search albums").fill("Missing edition");
  await page
    .getByRole("link", { name: "Can't find your album?" })
    .press("Enter");
  await expect(field("Album name")).toHaveValue("Missing edition");
  await btn("Back").click();
  await expect(firstAlbum).toBeChecked();
  await expect(secondAlbum).toBeChecked();
  await btn("Next").click();
  await field("Country").selectOption("cy");
  await field("City").selectOption("limassol");
  await expect(
    page.getByText("Members near Limassol will find you."),
  ).toBeVisible();
  await btn("Back").click();
  await expect(firstAlbum).toBeChecked();
  await expect(secondAlbum).toBeChecked();
  await btn("Back").click();
  await expect(field("Username")).toHaveValue(alias);
  await btn("Next").click();
  await expect(firstAlbum).toBeChecked();
  await expect(secondAlbum).toBeChecked();
  await btn("Next").click();
  await btn("Next").click();
  await expect(
    page.getByText("Welcome to the biggest and most modern swap community!"),
  ).toBeVisible();
  await btn("Let's go!").click();
  await expect(btn("Account menu")).toBeVisible();
  await btn("Home").click();
  const shelf = page.getByRole("button", { name: /^Unfollow / });
  await expect(shelf).toHaveCount(2);
  await expect(btn("Unfollow Panini FIFA World Cup 2026")).toBeVisible();
  await expect(btn("Unfollow Panini Euroleague 2025-2026")).toBeVisible();
  await menu("My profile");
  await expect(field("Username")).toHaveValue(alias);
  await field("Country").selectOption("gr");
  await field("City").selectOption("athens");
  await expect(btn("Save profile")).toBeDisabled();
  await page.getByRole("checkbox").click();
  await btn("Save profile").click();
  await expect(page.getByText("Profile saved")).toBeVisible();
  await expect(btn("Copy guest collection")).toHaveCount(0);
  await btn("Trades").click();
  await expect(page.getByText("My trades")).toBeVisible();
  await expect(page.getByText("Find collectors")).toBeVisible();
  await btn("Match in my area").click();
  await expect(btn("Turn off matching")).toBeVisible();
  await expect(
    page.getByText("No reciprocal trades for this album yet."),
  ).toBeVisible();
  await expect(page.getByText("Demo", { exact: true })).toHaveCount(0);
  await btn("My Albums").click();
  await expect(page.getByText("0 / 980")).toBeVisible();
  // Quick add works whatever section is open.
  const quick = async (target: Page, code: string) => {
    await target.getByLabel("Quick add").fill(code);
    await target
      .getByRole("button", { name: "Add 1 sticker", exact: true })
      .click();
  };
  await quick(page, "00");
  await expect(page.getByText("1 / 980")).toBeVisible();
  const second = await browser.newPage({ locale: "en-US" });
  record("second", second);
  await second.goto("http://127.0.0.1:4173/en/#profile");
  await second.getByLabel("Email", { exact: true }).fill(email);
  await second.getByLabel("Password", { exact: true }).fill(password);
  // The form's button comes first; the spares section has its own link.
  await second
    .getByRole("button", { name: "Sign in", exact: true })
    .first()
    .click();
  await expect(
    second.getByRole("button", { name: "Account menu" }),
  ).toBeVisible();
  const other = (name: string) =>
    second.getByRole("button", { name, exact: true }).first();
  await other("My Albums").click();
  await expect(second.getByText("1 / 980")).toBeVisible();
  await quick(page, "FWC 1");
  await expect(page.getByText("2 / 980")).toBeVisible();
  await expect(second.getByText("2 / 980")).toBeVisible({ timeout: 10000 });
  await quick(second, "FWC 2");
  await expect(second.getByText("3 / 980")).toBeVisible();
  // Chromium throttles background pages, so Realtime delivery there can take
  // longer than the timeout. Coming back to the page refetches, as on a phone.
  await page.bringToFront();
  await expect(page.getByText("3 / 980")).toBeVisible({ timeout: 10000 });
  await second.bringToFront();
  // A correction from the other page reaches this one too.
  await second.getByLabel("Quick add").fill("FWC 2");
  await other("Remove these").click();
  await page.bringToFront();
  await expect(page.getByText("2 / 980")).toBeVisible({ timeout: 10000 });
  await second.close();
  await menu("Sign out");
  await welcome();
  await field("Email").fill(email);
  await field("Password").fill(password);
  await btn("Sign in").click();
  await expect(btn("Account menu")).toBeVisible();
  await menu("My profile");
  await expect(field("Username")).toHaveValue(alias);
  await field("Country").selectOption("");
  await expect(field("City")).toHaveCount(0);
  await btn("Save profile").click();
  await expect(page.getByText("Profile saved")).toBeVisible();
  await btn("Trades").click();
  await expect(
    page.getByText(
      "Save an alias and a swap area in Profile to enable matching.",
    ),
  ).toBeVisible();
  await btn("My Albums").click();
  await expect(page.getByText("2 / 980")).toBeVisible();
  // The session survives a reload. Signing out returns to the welcome page.
  await page.reload();
  await expect(page.getByText("2 / 980")).toBeVisible();
  await menu("Sign out");
  await welcome();
  await btn("Forgot password?").click();
  await field("Email").fill(email);
  await btn(links ? "Send reset link" : "Send reset code").click();
  await getCode("Reset");
  await menu("Settings");
  const next = randomUUID() + "Aa1!";
  await field("New password").fill(next);
  await expect(btn("Change password")).toBeDisabled();
  await field("Confirm password").fill(next);
  await btn("Change password").click();
  await expect(page.getByText("Password updated")).toBeVisible();
  // Reuse the same browser storage with a different verified collector.
  await menu("Sign out");
  await welcome();
  const another = randomUUID() + "@example.com";
  await page.getByRole("tab", { name: "Create account" }).click();
  await field("Email").fill(another);
  await field("Password").fill(password);
  await field("Confirm password").fill(password);
  await page
    .getByRole("checkbox", { name: /I accept the terms of use/ })
    .click();
  await btn("Create account").click();
  await getCode("Confirm", another);
  await expect(field("Username")).toHaveValue("");
  await field("Username").fill(links ? "IrisLinks" : "Iris");
  await btn("Next").click();
  await expect(firstAlbum).toBeChecked();
  await expect(secondAlbum).not.toBeChecked();
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(1);
  await btn("Skip").click();
  await btn("Next").click();
  await btn("Let's go!").click();
  await btn("Home").click();
  await expect(shelf).toHaveCount(1);
  await expect(btn("Unfollow Panini FIFA World Cup 2026")).toBeVisible();
});

test("public contact preserves a rate-limited message and sends only the three fields", async ({
  page,
}) => {
  test.skip(
    process.env.LOCAL_ACCOUNTS_TEST !== "1" && process.env.CONTACT_TEST !== "1",
    "Needs a welcome build with a configured client",
  );
  await page.setViewportSize({ width: 320, height: 680 });
  const calls: unknown[] = [];
  await page.route("**/rest/v1/rpc/submit_contact*", async (route) => {
    calls.push(route.request().postDataJSON());
    await route.fulfill(
      calls.length === 1
        ? { status: 429, json: { code: "PT429", message: "Request limit" } }
        : { json: "10000000-0000-0000-0000-000000000001" },
    );
  });
  await page.goto("/en/");
  // The form's link comes first; the footer repeats it.
  await page
    .getByRole("button", { name: "Contact", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/#contact$/);
  const email = page.getByLabel("Email", { exact: true });
  const body = page.getByLabel("Message", { exact: true });
  const send = page.getByRole("button", { name: "Send message" });
  await email.fill("demo@example.org");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Subject", { exact: true })).toBeFocused();
  await expect(page.getByLabel("Subject", { exact: true })).toHaveCSS(
    "border-top-color",
    "rgb(255, 197, 61)",
  );
  await page.keyboard.type("Catalogue");
  await body.fill("a".repeat(2001));
  await send.click();
  await expect(page.getByText(/Please shorten/)).toBeVisible();
  expect(calls).toHaveLength(0);
  await body.fill("Demo question");
  await send.click();
  await expect(page.getByText(/try again in an hour/)).toBeVisible();
  await expect(body).toHaveValue("Demo question");
  await send.click();
  await expect(page.getByText("Message sent. Thank you!")).toBeVisible();
  await expect(body).toHaveValue("");
  const payload = {
    p_email: "demo@example.org",
    p_subject: "Catalogue",
    p_body: "Demo question",
  };
  expect(calls).toEqual([payload, payload]);
  await page.goto("/#contact");
  await expect(page.getByLabel("Μήνυμα", { exact: true })).toBeVisible();
});

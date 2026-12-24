import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { layout, phones, languages, phoneInsets } from "./socialLayout";
import { copy } from "../src/copy";
import { accountCopy } from "../src/accountCopy";
import { tradeCopy } from "../src/tradeCopy";
import { chatCopy } from "../src/chatCopy";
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
  test.setTimeout(180000);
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
  // First sign-in wizard: username, albums, optional area, notifications (the
  // build has a VAPID key), welcome. Terms were accepted at sign-up, so there
  // is no terms step.
  await expect(page.getByText("Step 1 of 4")).toBeVisible();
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
  // Nothing is chosen for a new collector.
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0);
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
    page.getByText(/They will see your area: Limassol/),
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
  await expect(page.getByText("Can we notify you?")).toBeVisible();
  await expect(btn("Enable notifications")).toBeEnabled();
  // Not now: Settings later checks that nothing asked for permission yet.
  await btn("Not now").click();
  await expect(
    page.getByText("Welcome to the biggest and most modern swap community!"),
  ).toBeVisible();
  await btn("Let's go!").click();
  await expect(btn("Account menu")).toBeVisible();
  await btn("Home").click();
  await btn("Help & support").press("Enter");
  await field("Subject").fill("Synthetic case");
  await field("Message").fill("Sample description");
  const attach = async (buffer: Buffer) => {
    const picker = page.waitForEvent("filechooser");
    await btn("Add attachment").click();
    await (
      await picker
    ).setFiles({ name: "sample.pdf", mimeType: "application/pdf", buffer });
  };
  await attach(Buffer.from("invalid file"));
  await expect(
    page.getByRole("alert").filter({ hasText: "Choose a valid" }),
  ).toBeVisible();
  const pdf = Buffer.from("%PDF-1.4\n%%EOF");
  await attach(pdf);
  await btn("Remove attachment").click();
  await expect(field("Message")).toHaveValue("Sample description");
  await attach(pdf);
  await expect(btn("Remove attachment")).toBeVisible();
  await btn("Send message").click();
  await expect(page.getByText("Attachment included")).toBeVisible();
  await expect(field("Message")).toHaveValue("");
  await expect(btn("Add attachment")).toBeVisible();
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
  // Find or add works whatever section is open.
  const quick = async (target: Page, code: string) => {
    await target.getByLabel("Find or add").fill(code);
    await target.getByRole("button", { name: "+1", exact: true }).click();
  };
  await quick(page, "00");
  await expect(page.getByText("1 / 980")).toBeVisible();
  const second = await browser.newPage({ locale: "en-US" });
  record("second", second);
  await second.goto(new URL("/en/#profile", page.url()).href);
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
  await second.getByLabel("Find or add").fill("FWC 2");
  await other("Remove one FWC 2").click();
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
  // Give each disposable account two spare copies of a different sticker.
  for (let i = 0; i < 2; i++) {
    await quick(page, "00");
    await expect(field("Find or add")).toHaveValue("");
  }
  await menu("Sign out");
  await welcome();
  await btn("Forgot password?").click();
  await field("Email").fill(email);
  await btn("Send reset link").click();
  await expect(page.getByText(/If this email belongs/)).toBeVisible();
  // The email carries only a link to #reset/<token>, in either email mode.
  let resetLink = "";
  await expect
    .poll(
      async () => {
        const inbox = await (
          await request.get("http://127.0.0.1:54324/api/v1/messages")
        ).json();
        const m = inbox.messages.find(
          (x: { To: { Address: string }[]; Subject: string }) =>
            x.To.some((to) => to.Address === email) &&
            x.Subject.includes("Reset"),
        );
        if (!m) return false;
        const message = await (
          await request.get("http://127.0.0.1:54324/api/v1/message/" + m.ID)
        ).json();
        expect(message.HTML).not.toMatch(/\b[0-9]{8}\b/);
        resetLink =
          message.HTML.match(/href="([^"]*#reset\/[^"]+)"/)?.[1] ?? "";
        return !!resetLink;
      },
      { timeout: 10000 },
    )
    .toBeTruthy();
  const target = new URL(resetLink);
  await page.goto((target.pathname || "/") + target.hash);
  const renewed = randomUUID() + "Aa1!";
  await field("New password").fill(renewed);
  await field("Confirm password").fill(renewed);
  await btn("Save new password").click();
  await expect(page.getByText(/reset successfully/)).toBeVisible();
  await btn("Go to sign in").click();
  await field("Email").fill(email);
  await field("Password").fill(renewed);
  await btn("Sign in").click();
  await expect(
    page.getByRole("button", { name: /^(Sign out|Account menu)$/ }).first(),
  ).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    let subscription: PushSubscription | null = null;
    Object.defineProperty(Notification, "requestPermission", {
      value: async () => {
        sessionStorage.setItem("prompted", "yes");
        return "granted";
      },
    });
    Object.defineProperty(PushManager.prototype, "getSubscription", {
      value: async () => subscription,
    });
    Object.defineProperty(PushManager.prototype, "subscribe", {
      value: async () => {
        const device = Object.create(PushSubscription.prototype, {
          endpoint: { value: "https://fcm.googleapis.com/send/mock" },
          toJSON: {
            value: () => ({
              keys: { p256dh: "B" + "A".repeat(86), auth: "A".repeat(22) },
            }),
          },
          unsubscribe: {
            value: async () => {
              subscription = null;
              sessionStorage.setItem("unsubscribed", "yes");
              return true;
            },
          },
        });
        subscription = device;
        return device;
      },
    });
  });
  await menu("Settings");
  const push = page.getByRole("switch", {
    name: "Notifications on this device",
  });
  await expect(push).toBeEnabled();
  await expect(push).not.toBeChecked();
  expect(
    await page.evaluate(() => sessionStorage.getItem("prompted")),
  ).toBeNull();
  await push.click();
  await expect(push).toBeChecked();
  // The bell shows the same setting.
  await btn("Notifications").click();
  await expect(push.last()).toBeChecked();
  await btn("Close").click();
  expect(await page.evaluate(() => sessionStorage.getItem("prompted"))).toBe(
    "yes",
  );

  const next = randomUUID() + "Aa1!";
  await btn("Password").click();
  await field("New password").fill(next);
  await expect(btn("Change password")).toBeDisabled();
  await field("Confirm password").fill(next);
  await btn("Change password").click();
  await expect(page.getByText("Password updated")).toBeVisible();
  // Reuse the same browser storage with a different verified collector.
  const removal = page.waitForResponse(
    (r) =>
      r.url().endsWith("/rpc/delete_push_subscription") &&
      r.request().method() === "POST",
  );
  await menu("Sign out");
  await welcome();
  expect((await removal).ok()).toBeTruthy();
  expect(
    await page.evaluate(() => sessionStorage.getItem("unsubscribed")),
  ).toBe("yes");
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
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await btn("Skip").click();
  await btn("Next").click();
  await btn("Not now").click();
  await btn("Let's go!").click();
  await btn("Home").click();
  // Skipping leaves the shelf empty until an album is followed.
  await expect(shelf).toHaveCount(0);
  await btn("Add album").click();
  await btn("Follow Panini FIFA World Cup 2026").click();
  await expect(shelf).toHaveCount(1);
  await btn("My Albums").click();
  for (let i = 0; i < 3; i++) {
    await quick(page, "FWC 2");
    await expect(field("Find or add")).toHaveValue("");
  }
  await phoneInsets(page);
  for (const hash of ["albums", "search", "trades", "chat"]) {
    await page.goto(new URL("#" + hash, page.url()).href);
    await expect(
      page.getByRole("button", { name: "Back", exact: true }),
    ).toHaveCount(1);
  }
  await btn("Home").click();
  await btn("My Albums").click();
  await btn("Back").click();
  await expect(page).toHaveURL(/#home$/);
  const route = async (hash: string) => {
    await page.goto(new URL("#" + hash, page.url()).href);
  };
  for (const lang of languages) {
    const t = copy[lang],
      a = accountCopy[lang],
      tr = tradeCopy[lang];
    if (lang === "el") await btn("Ελληνικά").click();
    const { screen, tabTo, visible } = layout(page, lang);
    for (const phone of phones) {
      await test.step(`signed-in profile, settings and proposal ${lang} ${phone.width}`, async () => {
        await page.setViewportSize(phone);
        await route("profile");
        await expect(field(a.username)).toBeVisible();
        await btn(t.back).focus();
        await tabTo(field(a.username));
        await page.keyboard.press("Control+a");
        await page.keyboard.type("X");
        await expect(page.getByRole("alert")).toBeVisible();
        await expect(btn(t.apply)).toBeDisabled();
        await page.keyboard.press("Control+a");
        await page.keyboard.type(links ? "IrisLinks" : "Iris");
        await tabTo(field(a.country));
        await tabTo(btn(t.apply));
        await page.keyboard.press("Enter");
        await expect(page.getByText(t.updated, { exact: true })).toBeVisible();

        await route("settings");
        await btn(a.password).click();
        await field(a.newPassword).fill("Example8!");
        await field(a.repeat).fill("Example9!");
        await expect(page.getByText(a.mismatch)).toBeVisible();
        await screen(btn(a.change));
        await btn(a.deleteTitle).click();
        await screen(btn(a.deleteButton));

        await route("trades");
        // The translated empty state replaces a shorter loading line.
        await expect(
          page.getByText(tr.noActive, { exact: true }),
        ).toBeVisible();
        await visible(btn(tr.find));
        await btn(tr.find).click();
        const view = btn(tr.view + " · " + alias);
        await expect(view).toBeVisible();
        await screen(view);
        await view.click();
        await visible(btn(tr.propose));
        await btn(tr.propose).press("Enter");
        await visible(btn(tr.send));
        await expect(btn(tr.send)).toBeDisabled();
        await btn(t.back).focus();
        for (const code of ["FWC 2", "00"]) {
          const plus = btn(tr.add(code));
          await tabTo(plus);
          await page.keyboard.press("Enter");
          for (const step of [plus, btn(tr.remove(code))]) {
            const box = (await step.boundingBox())!;
            expect(box.width).toBeGreaterThanOrEqual(44);
            expect(box.height).toBeGreaterThanOrEqual(44);
          }
        }
        await expect(btn(tr.send)).toBeEnabled();
        await screen(btn(tr.add("00")));
        await tabTo(btn(tr.send), true);
        if (lang === "el" && phone.width === 320) {
          await page.keyboard.press("Enter");
          await expect(page.getByText(tr.sent, { exact: true })).toBeVisible();
        }
      });
    }
  }
  for (const lang of languages) {
    const t = copy[lang],
      chat = chatCopy[lang];
    await btn(lang === "el" ? "Ελληνικά" : "English").click();
    const { screen, visible } = layout(page, lang);
    for (const phone of phones) {
      await test.step(`signed-in chat ${lang} ${phone.width}`, async () => {
        await page.setViewportSize(phone);
        await route("chat");
        const conversation = page.getByRole("button", {
          name: new RegExp("^" + alias + "(,|$)"),
        });
        await screen(conversation);
        await conversation.click();
        const box = field(chat.placeholder);
        await visible(box);
        await box.focus();
        // Simulate reduced usable height, without assuming the keyboard size on a device.
        await page.setViewportSize({
          width: phone.width,
          height: phone.height - 250,
        });
        await visible(box);
        const body = lang + phone.width + "x".repeat(165);
        await box.fill(body);
        const sent = page.waitForResponse("**/rpc/send_message*");
        await btn(chat.send).click();
        expect((await sent).ok()).toBeTruthy();
        await expect(box).toBeFocused();
        await expect(box).toHaveValue("");
        await visible(box);
        const bubble = page.getByText(body, { exact: true });
        await expect(bubble).toBeVisible();
        expect(
          await bubble.evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
        ).toBeTruthy();
        await screen(btn(chat.send));
        await visible(box);
        await page.setViewportSize(phone);
        await expect(box).toBeFocused();
        await visible(box);
      });
    }
  }
});

test("access starts empty and masks the next password after clearing or switching tabs", async ({
  page,
}) => {
  test.skip(
    process.env.LOCAL_ACCOUNTS_TEST !== "1" && process.env.CONTACT_TEST !== "1",
    "Needs a configured client",
  );
  await page.goto("/en/#login");
  const password = page.getByLabel("Password", { exact: true });
  const show = page.getByRole("button", { name: "Show password" });
  await expect(password).toBeVisible();
  await expect(page.getByLabel("Email", { exact: true })).toHaveAttribute(
    "placeholder",
    "e.g. name@example.com",
  );
  await expect(password).toHaveAttribute("placeholder", "Enter your password");
  if (process.env.EXPO_PUBLIC_AUTH_GOOGLE === "1") {
    const google = page.getByRole("button", { name: "Continue with Google" });
    const divider = page.getByText("or", { exact: true });
    const tabs = page.getByRole("tablist", { name: accountCopy.en.modes });
    await expect(google).toBeVisible();
    await expect(divider).toBeVisible();
    await expect(tabs).toBeVisible();
    const top = (element: typeof google) =>
      element.evaluate((node) => node.getBoundingClientRect().top);
    expect(await top(google)).toBeLessThan(await top(divider));
    expect(await top(divider)).toBeLessThan(await top(tabs));
  }
  await expect(show).toHaveCount(0);
  await password.fill("sample");
  await show.click();
  await expect(password).toHaveJSProperty("type", "text");
  await password.clear();
  await expect(show).toHaveCount(0);
  await password.fill("next");
  await expect(password).toHaveAttribute("type", "password");
  await show.click();
  await page.getByRole("tab", { name: "Create account" }).click();
  await expect(password).toHaveValue("");
  await expect(password).toHaveAttribute("type", "password");
  await expect(show).toHaveCount(0);
  await expect(password).toHaveAttribute("placeholder", "Create a password");
  await expect(
    page.getByLabel("Confirm password", { exact: true }),
  ).toHaveAttribute("placeholder", "Enter your password again");
});

test("the embedded Google button waits for consent and respects withdrawal", async ({
  page,
}) => {
  test.skip(
    process.env.COOKIE_TEST !== "1",
    "Requires Google Identity configured on localhost:8081",
  );
  let requests = 0;
  await page.route("https://accounts.google.com/**", (route) => {
    requests++;
    return route.abort();
  });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  await page.goto("http://localhost:8081/en/#login");
  await button("Necessary only").click();
  await page.reload();
  await expect(button("Continue with Google")).toBeVisible();
  await expect(button("Necessary only")).toHaveCount(0);
  expect(requests).toBe(0);
  await button("Cookie settings").click();
  await button("Accept all").click();
  await expect.poll(() => requests).toBeGreaterThan(0);
  await button("Cookie settings").click();
  await button("Necessary only").click();
  requests = 0;
  await page.reload();
  await expect(button("Continue with Google")).toBeVisible();
  expect(requests).toBe(0);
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
  await expect(page.getByText(/We’ll reply as soon as we can/)).toBeVisible();
  await expect(page.getByPlaceholder("e.g. name@example.com")).toBeVisible();
  await expect(
    page.getByPlaceholder("e.g. A question about my album"),
  ).toBeVisible();
  await expect(page.getByPlaceholder("Write your message here…")).toBeVisible();
  await expect(page.getByText("0/1500", { exact: true })).toBeVisible();
  await expect(page.getByText(/^0\/(254|120)$/)).toHaveCount(0);
  const email = page.getByLabel("Email", { exact: true });
  const body = page.getByLabel("Message", { exact: true });
  const send = page.getByRole("button", { name: "Send message" });
  await email.fill("demo@example.org");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Subject", { exact: true })).toBeFocused();
  await expect(page.getByLabel("Subject", { exact: true })).toHaveCSS(
    "border-top-color",
    "rgb(255, 255, 255)",
  );
  await page.keyboard.type("Catalogue");
  await body.fill("α".repeat(1501));
  await send.click();
  await expect(page.getByText(/Please shorten/)).toBeVisible();
  expect(calls).toHaveLength(0);
  const question = "α".repeat(1499) + "🙂";
  await body.fill(question);
  await expect(page.getByText("1500/1500")).toBeVisible();
  await send.click();
  await expect(page.getByText(/try again in an hour/)).toBeVisible();
  await expect(body).toHaveValue(question);
  await send.click();
  await expect(page.getByText("Message sent. Thank you!")).toBeVisible();
  await expect(body).toHaveValue("");
  const payload = {
    p_email: "demo@example.org",
    p_subject: "Catalogue",
    p_body: question,
  };
  expect(calls).toEqual([payload, payload]);
  // A first visit to / can redirect an English browser back to /en/.
  // Choose Greek explicitly and verify that the contact route survives.
  await page.getByRole("button", { name: "Ελληνικά", exact: true }).click();
  await expect(page).toHaveURL(new URL("/#contact", page.url()).href);
  await expect(
    page.getByText(/θα σου απαντήσουμε το συντομότερο/),
  ).toBeVisible();
  await expect(page.getByPlaceholder("π.χ. onoma@example.com")).toBeVisible();
  await expect(
    page.getByPlaceholder("π.χ. Ερώτηση για το άλμπουμ μου"),
  ).toBeVisible();
  await expect(page.getByPlaceholder("Γράψε μας το μήνυμά σου…")).toBeVisible();
  await expect(page.getByLabel("Μήνυμα", { exact: true })).toBeVisible();
});

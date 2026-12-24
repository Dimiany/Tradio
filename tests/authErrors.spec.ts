import { test, expect, type BrowserContext } from "@playwright/test";
import { accountCopy } from "../src/accountCopy";
import { copy } from "../src/copy";

test.skip(
  process.env.LOCAL_ACCOUNTS_TEST !== "1",
  "Requires the account build with email links",
);
test.use({ locale: "el-GR", viewport: { width: 320, height: 800 } });
for (const lang of ["el", "en"] as const) {
  test(`email errors and recovery in ${lang}`, async ({ page }, info) => {
    const t = accountCopy[lang];
    let status = 400,
      errorCode = "invalid_credentials";
    let endpoint = "";
    await page.route("**/auth/v1/**", (route) => {
      const headers = {
        "access-control-allow-origin": "*",
        "access-control-allow-headers": "*",
        "access-control-allow-methods": "POST, OPTIONS",
      };
      if (route.request().method() === "OPTIONS")
        return route.fulfill({ status: 204, headers });
      endpoint = new URL(route.request().url()).pathname;
      if (!status) return route.abort("internetdisconnected");
      return route.fulfill({
        status,
        headers,
        json:
          status === 200
            ? {}
            : {
                code: errorCode,
                error_code: errorCode,
                msg: "Private server detail",
              },
      });
    });
    await page.goto(lang === "el" ? "/#login" : "/en/#login");
    const field = (name: string) =>
      page.getByLabel(name, { exact: true }).first();
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true }).last();
    const alert = page.getByRole("alert");
    const password = "Sample123!";
    await field(t.email).fill("collector@example.invalid");
    await field(t.password).fill(password);
    async function check(
      action: string,
      http: number,
      code: string,
      message: string,
    ) {
      status = http;
      errorCode = code;
      await button(action).click();
      await expect(alert).toHaveText(message);
    }
    async function capture(name: string, action: string) {
      const target = button(action);
      // Polled: the button is scaled down for a moment while it is pressed.
      await expect
        .poll(async () => (await target.boundingBox())?.height)
        .toBeGreaterThanOrEqual(44);
      await alert.evaluate((el) =>
        el.scrollIntoView({ block: "center", behavior: "instant" }),
      );
      await expect(target).toBeInViewport();
      await expect
        .poll(() =>
          alert.evaluate((node) => {
            for (let el: Element | null = node; el; el = el.parentElement) {
              if (Number(getComputedStyle(el).opacity) < 1) return false;
            }
            return true;
          }),
        )
        .toBe(true);
      await page.screenshot({
        path: info.outputPath(lang + "-" + name + ".png"),
        mask: [field(t.email)],
        animations: "disabled",
        maskColor: "#23334a",
      });
    }
    await check(t.login, 400, "invalid_credentials", t.errors.credentials);
    await capture("credentials", t.reset);
    await expect(field(t.password)).toHaveValue(password);
    await field(t.password).fill(password + "2");
    await expect(alert).toHaveCount(0);
    await check(t.login, 429, "over_request_rate_limit", t.errors.rateLimit);
    await capture("limit", t.login);
    await check(t.login, 0, "", t.errors.offline);
    await check(t.login, 400, "email_not_confirmed", t.errors.unconfirmed);
    // Emails cost quota: nothing on the page sends the link again.
    expect(endpoint).toBe("/auth/v1/token");
    await field(t.password).fill(password);
    await check(t.login, 400, "unknown", t.failure);
    await button(t.reset).click();
    await expect(alert).toHaveCount(0);
    // Only a known address can hit the per-address limit, so it must read as
    // sent: the answer never tells whether an account exists.
    status = 429;
    errorCode = "over_email_send_rate_limit";
    await button(t.sendLink).click();
    await expect(page.getByText(t.resetSent)).toBeVisible();
    await expect(alert).toHaveCount(0);
    expect(endpoint).toBe("/auth/v1/recover");
    await expect(field(t.email)).not.toBeEditable();
    await button(lang === "el" ? "Πίσω" : "Back").click();
    await button(t.reset).click();
    await expect(field(t.email)).toBeEditable();
    await check(t.sendLink, 0, "", t.errors.offline);
    await capture("reset-offline", t.sendLink);
  });
}
test("signup errors remain private", async ({ page }) => {
  const t = accountCopy.en;
  let code = "weak_password";
  await page.route("**/auth/v1/**", (route) =>
    route.fulfill({
      status: 422,
      json: { code, error_code: code, msg: "Private server detail" },
    }),
  );
  await page.goto("/en/#signup");
  await page
    .getByLabel(t.email, { exact: true })
    .fill("collector@example.invalid");
  await page.locator("#access-password").fill("Sample123!");
  await page.locator("#access-repeat").fill("Sample123!");
  await page.getByRole("checkbox", { name: t.terms }).click();
  for (const [error, message] of [
    ["weak_password", t.errors.weakPassword],
    ["email_address_invalid", t.errors.email],
    ["user_already_exists", t.failure],
  ] as const) {
    code = error;
    await page
      .getByRole("button", { name: t.signup, exact: true })
      .last()
      .click();
    await expect(page.getByRole("alert")).toHaveText(message);
  }
  await page.getByRole("tab", { name: t.login }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

for (const status of [200, 403, 429]) {
  test("confirm link from another browser " + status, async ({ page }) => {
    const t = accountCopy.en;
    let calls = 0;
    await page.route("**/auth/v1/**", (route) => {
      const req = route.request();
      if (req.method() === "OPTIONS")
        return route.fulfill({
          status: 204,
          headers: {
            "access-control-allow-origin": "*",
            "access-control-allow-headers": "*",
            "access-control-allow-methods": "POST, OPTIONS",
          },
        });
      if (!req.url().endsWith("/verify")) return route.fulfill({ status: 204 });
      calls++;
      expect(req.postDataJSON().type).toBe("signup");
      return route.fulfill({
        status,
        headers: { "access-control-allow-origin": "*" },
        json:
          status === 200
            ? {
                user: { id: "other" },
                access_token: "test-only",
                refresh_token: "sample",
                expires_in: 3600,
              }
            : {
                error_code:
                  status === 403 ? "otp_expired" : "over_request_rate_limit",
              },
      });
    });
    await page.goto("/en/#confirm/test-only-placeholder");
    await expect(
      page.getByText(
        status === 200
          ? t.confirmed
          : status === 403
            ? t.expired
            : t.errors.rateLimit,
      ),
    ).toBeVisible();
    await expect(page).toHaveURL(/#confirm$/);
    expect(calls).toBe(1);
    expect(
      await page.evaluate(() =>
        Object.keys(localStorage).some((k) => k.endsWith("-auth-token")),
      ),
    ).toBe(false);
  });
}

const newcomer = "10000000-0000-4000-8000-000000000001";
const link = "test-only-placeholder";
function fakeSession(id: string) {
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const expires = Math.floor(Date.now() / 1000) + 10800;
  return {
    access_token: [
      encode({ alg: "HS256", typ: "JWT" }),
      encode({ sub: id, exp: expires, role: "authenticated" }),
      "synthetic0", // must be valid base64url
    ].join("."),
    refresh_token: "synthetic",
    token_type: "bearer",
    expires_in: 10800,
    expires_at: expires,
    user: {
      id,
      aud: "authenticated",
      role: "authenticated",
      email: "collector@example.invalid",
      app_metadata: {},
      user_metadata: {},
      created_at: "2026-01-01T00:00:00Z",
    },
  };
}
/** Auth and the RPCs of an account that has no username yet. */
async function mockSignup(context: BrowserContext, lang: "el" | "en") {
  const session = fakeSession(newcomer);
  const answers: Record<string, unknown> = {
    signup: session.user,
    resend: {},
    verify: session,
    token: session,
    user: session.user,
    collector_profile: {
      alias: null,
      language: lang,
      area: null,
      avatar: null,
      termsAccepted: true,
      emailVerified: true,
    },
    inventory_snapshot: {
      owner: newcomer,
      revision: 0,
      library: {},
      modes: {},
      missing: {},
    },
    album_follows: { owner: newcomer, revision: 0, ids: [] },
  };
  const calls: string[] = [];
  const headers = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
    "access-control-allow-methods": "GET, POST, OPTIONS",
  };
  await context.route(process.env.EXPO_PUBLIC_SUPABASE_URL + "/**", (route) => {
    if (route.request().method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    const name = new URL(route.request().url()).pathname.split("/").pop()!;
    calls.push(name);
    return name in answers
      ? route.fulfill({ headers, json: answers[name] })
      : route.fulfill({ status: 404, headers, json: {} });
  });
  return calls;
}
const sessionKey = () =>
  `sb-${new URL(process.env.EXPO_PUBLIC_SUPABASE_URL!).hostname.split(".")[0]}-auth-token`;
const storedOwner = () => {
  const key = Object.keys(localStorage).find((k) => k.endsWith("-auth-token"));
  return key ? JSON.parse(localStorage.getItem(key)!).user.id : null;
};

for (const lang of ["el", "en"] as const) {
  test(`one tap opens profile setup hours later in ${lang}`, async ({
    page,
    context,
  }) => {
    const t = accountCopy[lang];
    const calls = await mockSignup(context, lang);
    await context.clock.install();
    const root = lang === "el" ? "/" : "/en/";
    await page.goto(root + "#signup");
    const field = (name: string) =>
      page.getByLabel(name, { exact: true }).first();
    await field(t.email).fill("collector@example.invalid");
    await field(t.password).fill("Sample123!");
    await field(t.repeat).fill("Sample123!");
    await page.getByRole("checkbox").first().click();
    await page.getByRole("button", { name: t.signup, exact: true }).click();
    await expect(page.getByText(t.checkInbox)).toBeVisible();
    // Only the next step is left: no form and no invitation to sign up.
    await expect(page.getByText("collector@example.invalid")).toBeVisible();
    await expect(page.getByRole("textbox")).toHaveCount(0);
    await expect(page.getByText(copy[lang].welcomeAccount)).toHaveCount(0);
    await page.screenshot({
      path: `test-results/signup-waiting-${lang}.png`,
      animations: "disabled",
    });
    // One way forward, and no button that sends another email.
    await expect(page.getByRole("button", { name: t.login })).toHaveCount(1);
    await context.clock.fastForward("23:00:00");
    const tab = await context.newPage();
    await tab.goto(root + "#confirm/" + link);
    await expect(
      tab.getByLabel(t.username, { exact: true }).first(),
    ).toBeVisible();
    expect(await tab.evaluate(storedOwner)).toBe(newcomer);
    expect(tab.url()).not.toContain(link);
    expect(calls.filter((name) => name === "verify")).toHaveLength(1);
    // The server refuses these until the wizard ends; asking early left
    // "could not load" in Messages on the first visit.
    for (const early of [
      "chat_conversations",
      "my_friends",
      "my_notifications",
    ])
      expect(calls).not.toContain(early);
  });
}

// A stored session that has to be renewed loads after the page opens and
// remounts the app; the result must survive that.
for (const expired of [false, true])
  test(`a confirmation link keeps another account signed in (expired: ${expired})`, async ({
    page,
    context,
  }) => {
    const t = accountCopy.en;
    const calls = await mockSignup(context, "en");
    const other = "20000000-0000-4000-8000-000000000002";
    const session = fakeSession(other);
    await context.route("**/auth/v1/token?grant_type=refresh_token", (route) =>
      route.fulfill({
        headers: { "access-control-allow-origin": "*" },
        json: session,
      }),
    );
    await page.addInitScript(
      ([key, session, id]) => {
        if (sessionStorage.getItem("seeded")) return;
        sessionStorage.setItem("seeded", "1");
        localStorage.setItem(key!, session!);
        localStorage.setItem("tradio-pending-signup", id + ":" + Date.now());
      },
      [
        sessionKey(),
        JSON.stringify(
          expired ? { ...session, expires_at: 1_700_000_000 } : session,
        ),
        newcomer,
      ],
    );
    await page.goto("/en/#confirm/" + link);
    const notice = page.getByText(t.confirmedOther);
    await expect(notice).toBeVisible();
    await page.waitForTimeout(500);
    await expect(notice).toBeVisible();
    expect(await page.evaluate(storedOwner)).toBe(other);
    expect(calls.filter((name) => name === "verify")).toHaveLength(1);
    await page.getByRole("button", { name: t.switchAccount }).click();
    await expect(page.locator("#access-password")).toBeVisible();
    await expect(page).toHaveURL(/#login$/);
    expect(await page.evaluate(storedOwner)).toBe(null);
  });

test("a misspelt email provider is caught before sign-up", async ({
  page,
  context,
}) => {
  const t = accountCopy.el;
  const calls = await mockSignup(context, "el");
  await page.goto("/#signup");
  const email = page.getByLabel(t.email, { exact: true }).first();
  const submit = page
    .getByRole("button", { name: t.signup, exact: true })
    .last();
  await email.fill("onoma@gmial.com");
  await page.locator("#access-password").fill("Sample123!");
  await page.locator("#access-repeat").fill("Sample123!");
  await page.getByRole("checkbox").first().click();
  await expect(
    page.getByText(t.emailTypo.replace("{mail}", "onoma@gmail.com")),
  ).toBeVisible();
  await expect(submit).toBeDisabled();
  await page.getByRole("button", { name: t.fixEmail }).click();
  await expect(email).toHaveValue("onoma@gmail.com");
  await expect(submit).toBeEnabled();
  await email.fill("onoma@gmail .com");
  await page.locator("#access-password").focus();
  await expect(page.getByText(t.errors.email)).toBeVisible();
  await expect(submit).toBeDisabled();
  expect(calls).not.toContain("signup");
});

for (const [name, hash] of [
  ["a confirmation link", "#confirm/" + link],
  ["a spent reset link", "#reset"],
] as const) {
  test(`signing in after ${name} opens the app, not the link again`, async ({
    page,
    context,
  }) => {
    const t = accountCopy.en;
    await mockSignup(context, "en");
    await page.goto("/en/" + hash);
    await page
      .getByRole("button", { name: hash === "#reset" ? t.toLogin : t.login })
      .click();
    await page
      .getByLabel(t.email, { exact: true })
      .fill("collector@example.invalid");
    await page.locator("#access-password").fill("Sample123!");
    await page.getByRole("button", { name: t.login, exact: true }).click();
    await expect(
      page.getByLabel(t.username, { exact: true }).first(),
    ).toBeVisible();
  });
}

test("Enter signs in once both fields are filled", async ({
  page,
  context,
}) => {
  const t = accountCopy.en;
  const calls = await mockSignup(context, "en");
  await page.goto("/en/#login");
  const email = page.getByLabel(t.email, { exact: true });
  await email.fill("collector@example.invalid");
  await email.press("Enter");
  await page.locator("#access-password").fill("Sample123!");
  expect(calls).not.toContain("token");
  await page.locator("#access-password").press("Enter");
  await expect(
    page.getByLabel(t.username, { exact: true }).first(),
  ).toBeVisible();
  expect(calls.filter((name) => name === "token")).toHaveLength(1);
});

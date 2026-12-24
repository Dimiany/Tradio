import { test, expect, type Page } from "@playwright/test";
import { accountCopy } from "../src/accountCopy";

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

test("deleting the account confirms it on the welcome page", async ({
  page,
}) => {
  await mockAuth(page, { verify: [200], update: [] });
  const deleted: string[] = [];
  await page.route("**/rest/v1/rpc/**", (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    if (request.url().endsWith("/delete_account")) {
      deleted.push(request.postDataJSON().p_owner);
      return route.fulfill({ status: 204, headers });
    }
    const answers: Record<string, object> = {
      collector_profile: {
        alias: "Collector",
        language: "en",
        area: null,
        avatar: null,
        termsAccepted: true,
        emailVerified: true,
      },
      inventory_snapshot: {
        owner: user.id,
        revision: 0,
        library: {},
        wants: {},
      },
      album_follows: { owner: user.id, revision: 1, ids: [] },
    };
    const json = answers[request.url().split("/").pop()!];
    return json
      ? route.fulfill({ status: 200, headers, json })
      : route.fulfill({ status: 500, headers, json: {} });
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

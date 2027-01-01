import { expect, test } from "@playwright/test";

// Needs a build with accounts and Google on, served on a registered origin:
// GOOGLE_RETURN_TEST=1 PORT=8081.
const site = "http://localhost:8081";

test.beforeEach(() => {
  test.skip(
    process.env.GOOGLE_RETURN_TEST !== "1",
    "Needs Google Identity configured on localhost:8081",
  );
});

test("without cookie consent Google returns to this site, not to Supabase", async ({
  page,
}) => {
  let sent: URL | undefined;
  let body: Record<string, unknown> | undefined;
  await page.route("https://accounts.google.com/**", (route) => {
    sent = new URL(route.request().url());
    return route.fulfill({
      status: 302,
      headers: {
        location: `${site}/#state=${sent.searchParams.get("state")}&id_token=a.b.c&authuser=0`,
      },
    });
  });
  await page.route("**/auth/v1/**", (route) => {
    if (route.request().url().includes("grant_type=id_token"))
      body = route.request().postDataJSON();
    return route.fulfill({
      status: 400,
      headers: { "access-control-allow-origin": "*" },
      json: { error_code: "bad_jwt", msg: "test" },
    });
  });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  await page.goto(site + "/en/#login");
  await button("Necessary only").click();
  await button("Continue with Google").click();
  await expect.poll(() => body).toBeTruthy();
  expect(sent!.pathname).toBe("/o/oauth2/v2/auth");
  expect(sent!.searchParams.get("redirect_uri")).toBe(site + "/");
  expect(body!.id_token).toBe("a.b.c");
  // Google signs the digest; Supabase receives the value behind it.
  const digest = await page.evaluate(async (raw) => {
    const bytes = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(raw),
    );
    return Array.from(new Uint8Array(bytes), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
  }, String(body!.nonce));
  expect(sent!.searchParams.get("nonce")).toBe(digest);
  expect(page.url()).not.toContain("id_token");
  // The return lands on the Greek root.
  await expect(
    page.getByText(/Η σύνδεση με Google δεν ολοκληρώθηκε/).first(),
  ).toBeVisible();
  await expect(button("Συνέχεια με Google")).toBeEnabled();
});

test("an ID token this browser did not ask for is refused", async ({
  page,
}) => {
  let exchanged = false;
  await page.route("**/auth/v1/token*", (route) => {
    exchanged = true;
    return route.abort();
  });
  await page.goto(site + "/en/#state=forged&id_token=a.b.c");
  await page.getByRole("button", { name: "Necessary only" }).click();
  await expect(
    page.getByText(/Google sign-in did not finish/).first(),
  ).toBeVisible();
  expect(page.url()).not.toContain("id_token");
  expect(exchanged).toBe(false);
});

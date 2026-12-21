import { test, expect } from "@playwright/test";

test.use({ locale: "el-GR" });

test("consent documents have separate 44px targets and leave consent unchecked", async ({
  page,
}) => {
  test.skip(
    process.env.LOCAL_ACCOUNTS_TEST !== "1",
    "Requires the public sign-up form",
  );
  await page.setViewportSize({ width: 320, height: 850 });
  await page.goto("/en/#signup");
  const box = page.getByRole("checkbox", { name: /I accept/ });
  await expect(box).toBeVisible();
  await expect(box.getByRole("link")).toHaveCount(0);
  for (const name of ["Terms of use", "Privacy notice"]) {
    const doc = page.getByRole("button", { name, exact: true }).first();
    expect((await doc.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await doc.click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Close", exact: true })
      .first()
      .click();
    await expect(box).not.toBeChecked();
  }
});

test("Greek password hints fit before the reveal control appears", async ({
  page,
}) => {
  test.skip(
    process.env.LOCAL_ACCOUNTS_TEST !== "1",
    "Requires the public account form",
  );
  await page.setViewportSize({ width: 320, height: 800 });
  for (const mode of ["signup", "login"]) {
    await page.goto("/#" + mode);
    await page.evaluate(() => document.fonts.ready);
    const hint = page.locator("#access-password");
    await expect(hint).toHaveAttribute("placeholder", /κωδικό/);
    await expect(hint).toBeVisible();
    const overflow = await hint.evaluate((field: HTMLInputElement) => {
      const style = getComputedStyle(field);
      const ctx = document.createElement("canvas").getContext("2d")!;
      ctx.font =
        style.fontWeight + " " + style.fontSize + " " + style.fontFamily;
      return (
        ctx.measureText(field.placeholder).width +
        parseFloat(style.paddingLeft) +
        parseFloat(style.paddingRight) -
        field.clientWidth
      );
    });
    expect.soft(overflow).toBeLessThanOrEqual(0);
  }
});

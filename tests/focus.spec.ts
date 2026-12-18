import { test, expect, type Locator } from "@playwright/test";

// Keyboard focus must be clearly visible on every kind of button, including
// white ones, so check the computed ring rather than a screenshot.
async function ring(button: Locator) {
  return button.evaluate((el) => {
    const css = getComputedStyle(el);
    return {
      width: parseFloat(css.outlineWidth),
      style: css.outlineStyle,
      color: css.outlineColor,
      offset: parseFloat(css.outlineOffset),
      // The ring is drawn 3px off the control, so the colour it must stand out
      // from is the first opaque background behind the control.
      around: (() => {
        for (let n = el.parentElement; n; n = n.parentElement) {
          const bg = getComputedStyle(n).backgroundColor;
          if (bg !== "rgba(0, 0, 0, 0)" && !/, 0\)$/.test(bg)) return bg;
        }
        return "rgb(255, 255, 255)";
      })(),
    };
  });
}

function expectVisibleRing(r: Awaited<ReturnType<typeof ring>>) {
  expect(r.style).toBe("solid");
  expect(r.width).toBeGreaterThanOrEqual(2);
  expect(r.offset).toBe(3);
  expect(r.color).not.toBe(r.around);
  expect(r.color).toBe("rgb(255, 255, 255)");
}

test("the burnt-orange CTA and a white button show a focus ring on Tab", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  const white = page.getByRole("button", { name: "Νέο πακετάκι" }).first();
  await white.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(white).toBeFocused();
  expectVisibleRing(await ring(white));
  if (process.env.FOCUS_SHOT_WHITE)
    await page.screenshot({ path: process.env.FOCUS_SHOT_WHITE });

  await page.getByRole("button", { name: "Άνοιγμα άλμπουμ" }).first().click();
  await page.getByLabel("Βρες ή πρόσθεσε").fill("bra 1");
  await page.keyboard.press("Tab");
  const cta = page.getByRole("button", { name: "+1", exact: true });
  await expect(cta).toBeFocused();
  expectVisibleRing(await ring(cta));
  if (process.env.FOCUS_SHOT_CTA)
    await page.screenshot({ path: process.env.FOCUS_SHOT_CTA });
});

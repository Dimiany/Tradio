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
      shadow: css.boxShadow,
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

function luminance(rgb: string) {
  const [r = 0, g = 0, b = 0] = rgb.match(/\d+/g)!.slice(0, 3).map(Number);
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}
function contrast(a: string, b: string) {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
// Dual ring: burnt-orange outline plus a white outer shadow, so at least one
// of the two clears 3:1 against whatever surface surrounds the control
// (navy frame or paper sheet).
function expectVisibleRing(r: Awaited<ReturnType<typeof ring>>) {
  expect(r.style).toBe("solid");
  expect(r.width).toBeGreaterThanOrEqual(2);
  expect(r.offset).toBe(2);
  expect(r.color).toBe("rgb(168, 78, 20)");
  expect(r.shadow).toContain("rgb(255, 255, 255)");
  expect(
    Math.max(
      contrast(r.color, r.around),
      contrast("rgb(255, 255, 255)", r.around),
    ),
  ).toBeGreaterThanOrEqual(3);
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

test("paper-surface controls show the dual focus ring", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Άνοιγμα άλμπουμ" }).first().click();
  // Share button sits on the paper sheet.
  const share = page
    .getByRole("button", { name: /Κοινοποίηση ελλείψεων/ })
    .first();
  await share.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(share).toBeFocused();
  expectVisibleRing(await ring(share));
  // Section select is a native <select> on paper.
  const select = page.locator("select").first();
  await select.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(select).toBeFocused();
  const selectRing = await ring(select);
  expect(selectRing.color).toBe("rgb(168, 78, 20)");
  expect(contrast(selectRing.color, selectRing.around)).toBeGreaterThanOrEqual(
    3,
  );
  // A sticker tile on the paper sheet.
  const tile = page.getByRole("button", { name: /^\d+,/ }).first();
  await tile.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(tile).toBeFocused();
  expectVisibleRing(await ring(tile));
});

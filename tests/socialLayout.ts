import { expect, type Page, type Locator } from "@playwright/test";
import { copy, type Language } from "../src/copy";

export const phones = [
  { width: 390, height: 844 },
  { width: 320, height: 640 },
] as const;
export const languages = ["en", "el"] as const;

export async function phoneInsets(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", {
    insets: { bottom: 34 },
  });
}

export function layout(page: Page, lang: Language) {
  const t = copy[lang];
  const bar = page
    .getByRole("button", { name: t.home, exact: true })
    .locator("..");
  const bounds = async (item: Locator) => {
    await expect(item).toBeVisible();
    return (await item.boundingBox())!;
  };
  async function visible(item: Locator) {
    await expect(item).toBeInViewport({ ratio: 0.99 });
    const box = await bounds(item);
    expect(box.y + box.height).toBeLessThanOrEqual((await bounds(bar)).y);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(
      page.viewportSize()!.width + 1,
    );
  }
  async function screen(last: Locator) {
    // Panels can grow after the first paint (for example the profile's local
    // stock section), so scroll again until the layout settles.
    await expect(async () => {
      await last.evaluate((e) => e.scrollIntoView({ block: "end" }));
      await visible(last);
    }).toPass({ timeout: 15_000 });
    // The bar fills the home-indicator area; its buttons stay above it.
    const box = await bounds(bar);
    expect(box.y + box.height).toBeLessThanOrEqual(
      page.viewportSize()!.height + 1,
    );
    const home = await bounds(
      page.getByRole("button", { name: t.home, exact: true }),
    );
    expect(home.y + home.height).toBeLessThanOrEqual(
      page.viewportSize()!.height - 34,
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(page.viewportSize()!.width);
    for (const input of await page
      .locator("input:visible,select:visible,textarea:visible")
      .all()) {
      expect(
        await input.evaluate((e) => parseFloat(getComputedStyle(e).fontSize)),
      ).toBeGreaterThanOrEqual(16);
    }
  }
  async function tabTo(item: Locator, reverse = false) {
    await expect(item).toBeVisible();
    for (
      let i = 0;
      i < 32 && !(await item.evaluate((e) => document.activeElement === e));
      i++
    )
      await page.keyboard.press(reverse ? "Shift+Tab" : "Tab");
    await expect(item).toBeFocused();
    await expect(item).toHaveCSS("outline-style", "solid");
    await visible(item);
  }
  return { screen, visible, tabTo, bar };
}

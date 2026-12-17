import { test, expect } from "@playwright/test";
import { languages, phones, layout, phoneInsets } from "./socialLayout";
import { copy } from "../src/copy";

for (const lang of languages)
  for (const phone of phones) {
    test(`social tabs and settings above safe area ${lang} ${phone.width}`, async ({
      page,
    }) => {
      await page.setViewportSize(phone);
      await phoneInsets(page);
      const { screen, bar } = layout(page, lang);
      const path = lang === "el" ? "/" : "/en/";
      const t = copy[lang];
      for (const tab of ["trades", "chat", "profile", "settings"]) {
        await page.goto(path + "#" + tab);
        await expect(
          page
            .getByRole("heading", {
              name:
                tab === "profile"
                  ? t.account
                  : tab === "chat"
                    ? t.chat
                    : tab === "trades"
                      ? t.trades
                      : t.settings,
              exact: true,
            })
            .first(),
        ).toBeVisible();
        await screen(page.getByText(t.localOnly, { exact: true }));
      }
      const sizes = await bar.evaluate((e) =>
        Array.from(e.querySelectorAll("*"))
          .filter(
            (n) =>
              n.childNodes.length === 1 &&
              n.firstChild?.nodeType === Node.TEXT_NODE,
          )
          .map((n) => parseFloat(getComputedStyle(n).fontSize)),
      );
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(12);
    });
  }

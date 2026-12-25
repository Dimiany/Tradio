// Renders the social share images (public/og-el.png and og-en.png) from the
// PackMark SVG and the site's own font. Give the files a new name when the
// artwork changes: Facebook, Viber and others cache images by address.
// Run: node scripts/share-image.mjs
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { markBody } from "./mark-svg.mjs";

const font = (script) =>
  `url(data:font/woff2;base64,${readFileSync(`public/fonts/commissioner-${script}.woff2`).toString("base64")}) format("woff2")`;

const text = {
  el: [
    "Βρες και αντάλλαξε",
    "τα αυτοκόλλητα που σου λείπουν.",
    "Διπλά · Ελλείψεις · Ανταλλαγές",
  ],
  en: [
    "Find and trade",
    "the stickers you're missing.",
    "Duplicates · Missing · Swaps",
  ],
};

const html = (lang) => `<!doctype html><html lang="${lang}"><style>
@font-face{font-family:Share;src:${font("latin")};font-weight:100 900;unicode-range:U+0000-02FF,U+2000-206F}
@font-face{font-family:Share;src:${font("greek")};font-weight:100 900;unicode-range:U+0370-03FF}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;font-family:Share,sans-serif;color:#fff4e4;background:radial-gradient(ellipse 560px 460px at 82% 45%,#6b2fb5b0,transparent),radial-gradient(ellipse 600px 420px at 0 100%,#451489a0,transparent),#17102b}
main{position:absolute;left:76px;top:0;width:690px;height:630px;display:flex;flex-direction:column;justify-content:center}
b{font-size:104px;font-weight:800;letter-spacing:-4px;line-height:1}
h1{font-size:43px;font-weight:700;line-height:1.24;margin-top:34px;letter-spacing:-.8px}
h1 span{color:#dac3ff}
p{font-size:27px;font-weight:600;color:#d3c6e6;margin-top:30px}
i{font-style:normal;font-size:27px;font-weight:700;color:#dac3ff;margin-top:44px}
svg{position:absolute;right:30px;top:80px;width:470px;height:470px}
</style><main><b>Tradio</b><h1>${text[lang][0]}<br><span>${text[lang][1]}</span></h1><p>${text[lang][2]}</p><i>tradio.gr</i></main>
<svg viewBox="68 98 220 220">${markBody}</svg></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const lang of ["el", "en"]) {
  await page.setContent(html(lang));
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `public/og-${lang}.png` });
}
await browser.close();

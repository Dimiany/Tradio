// Renders the favicon and web app icons from the PackMark SVG with
// Playwright's Chromium (already a dev dependency). Maskable icons keep the
// mark inside the 80 % safe zone on the welcome background.
// Run after scripts/mark-svg.mjs: node scripts/icons.mjs
import { chromium } from "@playwright/test";
import { markBody } from "./mark-svg.mjs";

const svg = (size, inset) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${68 - inset} ${98 - inset} ${220 + 2 * inset} ${220 + 2 * inset}">${markBody}</svg>`;

const jobs = [
  ["assets/favicon.png", 512, 0, null],
  ["public/tradio-192.png", 192, 8, "#17102b"],
  ["public/tradio-512.png", 512, 8, "#17102b"],
  // 220 / (220 + 2 * 50) ≈ 69 %, inside the maskable safe circle.
  ["public/tradio-maskable-192.png", 192, 50, "#17102b"],
  ["public/tradio-maskable-512.png", 512, 50, "#17102b"],
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [file, size, inset, bg] of jobs) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<html><body style="margin:0;background:${bg ?? "transparent"}">${svg(size, inset)}</body></html>`,
  );
  await page.screenshot({ path: file, omitBackground: !bg });
}
await browser.close();

// Captures the real app screens shown on the welcome page.
// Usage: EXPO_PUBLIC_GUEST_MODE=1 npm run build:web && node scripts/app-screens.mjs
// The collection is synthetic and generated deterministically from the catalogue.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import { chromium } from "playwright";

const out = process.argv[2] ?? "assets/screens";
mkdirSync(out, { recursive: true });
const root = resolve("dist") + sep;
const server = createServer(async (req, res) => {
  const pathname = new URL(req.url, "http://127.0.0.1").pathname;
  const path = resolve(
    root,
    "." + (pathname.endsWith("/") ? pathname + "index.html" : pathname),
  );
  try {
    const data = await readFile(path);
    res
      .writeHead(200, {
        "Content-Type": path.endsWith(".js")
          ? "application/javascript"
          : path.endsWith(".html")
            ? "text/html; charset=utf-8"
            : "application/octet-stream",
      })
      .end(data);
  } catch {
    res.writeHead(404).end();
  }
}).listen(0, "127.0.0.1");
await new Promise((ok) => server.once("listening", ok));
const base = `http://127.0.0.1:${server.address().port}`;

// About two thirds of the World Cup album, with a few spares.
const album = "fifa-world-cup-2026";
const codes = readFileSync(`catalogue/${album}.csv`, "utf8")
  .split(/\r?\n/)
  .slice(1)
  .filter(Boolean)
  .map((line) => line.split(",")[0]);
let seed = 7;
const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const stock = {};
codes.forEach((code, i) => {
  // Open the first team sections almost complete, as a real collector would.
  const own = i < 120 ? random() < 0.9 : random() < 0.6;
  if (own) stock[code] = random() < 0.18 ? 2 + Math.floor(random() * 2) : 1;
});

const browser = await chromium.launch();
const text = {
  el: { mexico: /^Μεξικό, /, codes: "Κωδικοί" },
  en: { mexico: /^Mexico, /, codes: "Sticker codes" },
};
for (const lang of ["el", "en"]) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 780 },
    deviceScaleFactor: 2,
    locale: lang === "el" ? "el-GR" : "en-US",
  });
  await page.addInitScript(
    ([lang, album, stock]) => {
      localStorage.setItem("preferences-v1", JSON.stringify({ lang, album }));
      localStorage.setItem("inventory-v1", JSON.stringify({ [album]: stock }));
    },
    [lang, album, stock],
  );
  const open = async (hash) => {
    await page.goto(base + (lang === "en" ? "/en/" : "/") + hash);
    await page.waitForTimeout(1200);
  };
  const shot = (name) =>
    page.screenshot({
      path: `${out}/${name}-${lang}.jpg`,
      type: "jpeg",
      quality: 82,
    });

  // Album: the first team section (Mexico) opens by default; scroll it up.
  await open("#albums");
  const mexico = page.getByRole("button", { name: text[lang].mexico }).first();
  await mexico.evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.mouse.wheel(0, -90);
  await page.waitForTimeout(500);
  await shot("album");

  // New pack: printed codes with a range, and the preview before saving.
  await open("#scan");
  await page
    .getByLabel(text[lang].codes, { exact: true })
    .first()
    .fill("MEX 3-7, BRA 10, ARG 1, ARG 1");
  await page.waitForTimeout(500);
  await shot("pack");

  await open("#home");
  await shot("home");
  await page.close();
}
await browser.close();
server.close();

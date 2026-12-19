// Only exported web builds include the registration script.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

for (const file of ["dist/index.html", "dist/en/index.html"]) {
  if (!existsSync(file) && file.includes("/en/")) continue;
  const html = readFileSync(file, "utf8");
  if (!html.includes("</head>")) throw Error("Missing Expo document head");
  const viewport =
    '<meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />';
  if (!html.includes(viewport)) throw Error("Missing Expo viewport");
  writeFileSync(
    file,
    // viewport-fit=cover reports the notch and home bar as safe-area insets,
    // which the layout already pads for, instead of iOS leaving bars blank.
    html
      .replace(
        viewport,
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />',
      )
      .replace(
        "</head>",
        `
<style>@media(display-mode:standalone){html,body,#root{height:100dvh;background:#17102b}}</style>
<link rel="apple-touch-icon" href="/tradio-192.png?v=2">
<link rel="manifest" href="/manifest.webmanifest">
<meta name="theme-color" content="#17102b">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Tradio">
<link rel="preload" href="/fonts/commissioner-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/commissioner-greek.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/fonts/fonts.css">
<script defer src="/register-worker.js"></script>
</head>`,
      ),
  );
}

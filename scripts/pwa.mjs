// Only exported web builds include the registration script.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

for (const file of ["dist/index.html", "dist/en/index.html"]) {
  if (!existsSync(file) && file.includes("/en/")) continue;
  const html = readFileSync(file, "utf8");
  if (!html.includes("</head>")) throw Error("Missing Expo document head");
  writeFileSync(
    file,
    html.replace(
      "</head>",
      `
<link rel="apple-touch-icon" href="/tradio-192.png">
<link rel="manifest" href="/manifest.webmanifest">
<meta name="theme-color" content="#0a1424">
<link rel="preload" href="/fonts/commissioner-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/commissioner-greek.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/fonts/fonts.css">
<script defer src="/register-worker.js"></script>
</head>`,
    ),
  );
}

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
<meta name="theme-color" content="#0f1b3d">
<script defer src="/register-worker.js"></script>
</head>`,
    ),
  );
}

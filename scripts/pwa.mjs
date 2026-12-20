// Only exported web builds include the registration script.
import { stripTypeScriptTypes } from "node:module";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

// Cloudflare Web Analytics (cookieless). The token is public by design.
// Skipped for guest/test builds so automated runs are not counted.
const beacon =
  process.env.EXPO_PUBLIC_GUEST_MODE === "1"
    ? ""
    : `
<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "f5f516b7196c45db99628af271438d71"}'></script>`;

// First-visit language redirect (see public/lang-redirect.js), Greek home page
// only. Skipped for guest/test builds so automated runs keep their language.
const redirect =
  process.env.EXPO_PUBLIC_GUEST_MODE === "1"
    ? ""
    : '\n<script src="/lang-redirect.js"></script>';

for (const file of ["dist/index.html", "dist/en/index.html"]) {
  if (!existsSync(file) && file.includes("/en/")) continue;
  const html = readFileSync(file, "utf8");
  if (!html.includes("</head>")) throw Error("Missing Expo document head");
  const viewport =
    '<meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />';
  if (!html.includes(viewport)) throw Error("Missing Expo viewport");
  writeFileSync(
    file,
    // Use the default iOS status bar. A translucent bar can leave a strip
    // below the standalone viewport (WebKit 313800). Keep viewport-fit=cover
    // so the navigation still receives the home indicator inset.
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
<meta name="theme-color" content="#17102b">${file === "dist/index.html" ? redirect : ""}
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Tradio">
<link rel="preload" href="/fonts/commissioner-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/commissioner-greek.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/fonts/fonts.css">
<script defer src="/register-worker.js"></script>${beacon}
</head>`,
      ),
  );
}

async function pureModule(file) {
  const code = stripTypeScriptTypes(readFileSync(file, "utf8"));
  return import(
    "data:text/javascript;base64," + Buffer.from(code).toString("base64")
  );
}
const { pushCopy } = await pureModule("src/pushCopy.ts");
const { parsePushPayload } = await pureModule(
  "supabase/functions/push-deliveries/payload.ts",
);
const table = { el: pushCopy.el.events, en: pushCopy.en.events };
writeFileSync(
  "dist/sw.js",
  "const pushText = " +
    JSON.stringify(table) +
    ";\n" +
    parsePushPayload.toString() +
    "\n" +
    readFileSync("public/sw.js", "utf8"),
);

// Metro single-page export generates the document and hashed bundle URL.
// Preserve Expo's reset and scripts in both static entry points.
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";

const template = readFileSync("dist/index.html", "utf8");
if (!template.includes("<title>Tradio</title>"))
  throw Error("Unexpected Expo title");
const home = "https://tradio.gr/";
const pages = {
  el: [
    "Tradio | Ανταλλαγές αυτοκόλλητων και καρτών",
    "Οργάνωσε τη συλλογή σου, βρες ποιος έχει τα αυτοκόλλητα που σου λείπουν και πρότεινε ανταλλαγές με άλλους συλλέκτες.",
  ],
  en: [
    "Tradio | Sticker and card swaps",
    "Track your collection, find collectors with the stickers you need and propose swaps for your spares.",
  ],
};
mkdirSync("dist/en", { recursive: true });
for (const [lang, [title, description]] of Object.entries(pages)) {
  const english = lang === "en";
  const url = english ? home + "en/" : home;
  const head = `<title>${title}</title>
    <meta name="description" content="${description}">
    <link rel="canonical" href="${url}">
    <link rel="alternate" hreflang="el" href="${home}">
    <link rel="alternate" hreflang="en" href="${home}en/">
    <link rel="alternate" hreflang="x-default" href="${home}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Tradio">
    <meta property="og:locale" content="${english ? "en_GB" : "el_GR"}">
    <meta property="og:url" content="${url}">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:image" content="${home}og.png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${title}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${title}">
    <meta name="twitter:description" content="${description}">
    <meta name="twitter:image" content="${home}og.png">
    <meta name="twitter:image:alt" content="${title}">`;
  writeFileSync(
    english ? "dist/en/index.html" : "dist/index.html",
    template
      .replace('<html lang="en">', '<html lang="' + lang + '">')
      .replace("<title>Tradio</title>", head),
  );
}

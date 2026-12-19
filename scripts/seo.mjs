// Metro single-page export generates the document and hashed bundle URL.
// Preserve Expo's reset and scripts in both static entry points.
import {
  readFileSync,
  mkdirSync,
  writeFileSync,
  existsSync,
  readdirSync,
} from "node:fs";
import { require as load } from "tsx/cjs/api";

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

const { legalCopy } = load("../src/legalCopy.ts", import.meta.url);
const { loadCatalogue } = load("./catalogue.ts", import.meta.url);
const albums = loadCatalogue().filter((a) => a.status !== "demo");

// Euroleague 2026-27 Extra variants print as S233-S252 (Rare, physically
// confirmed on S250) and SR233-SR252 (Super-Rare, listings SR236/SR244/SR250);
// internal catalogue codes 469-508 never show to collectors.
function displayCode(album, code) {
  if (album.id !== "euroleague-2026-27") return code;
  const n = Number(code);
  if (n >= 469 && n <= 488) return `S${233 + (n - 469)}`;
  if (n >= 489 && n <= 508) return `SR${233 + (n - 489)}`;
  return code;
}
const extraInfo = {
  el: "40 Έξτρα αυτοκόλλητα: καθένας από τους 20 Toon Stars (233-252) έχει παραλλαγή Rare S233-S252 και Super-Rare SR233-SR252. Δεν χρειάζονται για να ολοκληρωθούν τα 468 και μπορούν να κολληθούν αντί για το κανονικό Toon Star. Rare κατά μέσο όρο 1 στα 50 πακετάκια, Super-Rare 1 στα 150· το πακετάκι με Extra έχει 5 κανονικά και 1 Extra.",
  en: "40 Extra Stickers: each of the 20 Toon Stars (233-252) has a Rare S233-S252 and a Super-Rare SR233-SR252 variant. They are not needed to complete the 468 and may be stuck in place of the regular Toon Star. Rare averages 1 in 50 packets, Super-Rare 1 in 150; a packet with an Extra holds 5 regular stickers plus 1 Extra.",
};

const labels = {
  el: {
    albums: "Άλμπουμ",
    soon: "Σύντομα διαθέσιμο",
    sections: "Ενότητες",
    checklist: "Λίστα συλλογής",
    code: "Κωδικός",
    name: "Όνομα",
    team: "Ομάδα",
    track: "Συνδέσου για να παρακολουθείς τη συλλογή σου",
    list: "Λίστα αυτοκόλλητων",
    back: "Πίσω στο άλμπουμ",
    faq: "Συχνές ερωτήσεις",
    js: "Ενεργοποίησε τη JavaScript για να χρησιμοποιήσεις την εφαρμογή.",
    disclaimer:
      "Το Tradio είναι ανεξάρτητο εργαλείο συλλεκτών. Δεν συνδέεται με τον εκδότη του άλμπουμ, τη διοργανώτρια ή τις ομάδες και δεν είναι επίσημη εφαρμογή τους.",
  },
  en: {
    albums: "Albums",
    soon: "Coming soon",
    sections: "Sections",
    checklist: "Checklist",
    code: "Code",
    name: "Name",
    team: "Team",
    track: "Sign in to track your album",
    list: "Sticker list",
    back: "Back to the album",
    faq: "Frequently asked questions",
    js: "Enable JavaScript to use the app.",
    disclaimer:
      "Tradio is an independent collector tool. It is not affiliated with the album publisher, the league or the teams, and it is not their official app.",
  },
};

function escape(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const styles = `<style>
body{background:#0a1424;color:#fff;font:1.15rem/1.5 system-ui;margin:0;overflow-wrap:anywhere}
header{border-bottom:1px solid rgba(255,255,255,.12);padding:1rem 5%;font-size:1.6rem;font-weight:bold}
main{margin:2rem auto;padding:0 1rem;max-width:42rem}
p,li,td{color:#a9b6cc}a{color:#fff;font-weight:bold}
a:focus-visible{outline:3px solid white;outline-offset:3px}
li{margin-block:.5rem}
table{width:100%;border-collapse:collapse;text-align:left;font-size:1rem}
th,td{padding:.5rem .3rem;border-bottom:1px solid #43526a}
</style>`;

function legalPage(lang, key) {
  const copy = legalCopy[lang];
  const doc = copy[key];
  return {
    title: doc.title,
    description: [
      doc.title,
      ...doc.sections.slice(0, 3).map((s) => s.title),
    ].join(" · "),
    body: `<p>${escape(doc.updated)}</p><p>${escape(copy.draft)}</p>
 ${doc.sections.map((s) => `<h2>${escape(s.title)}</h2>${s.body.map((p) => `<p>${escape(p)}</p>`).join("")}`).join("\n")}
 <a href="${root(lang)}">${escape(copy.back)} · Tradio</a>`,
  };
}

function albumPage(lang, album) {
  const l = labels[lang];
  const title = album.title[lang];
  if (album.status === "coming-soon")
    return {
      title,
      description: `${title} · ${l.soon}`,
      body: `<p>${l.soon}</p><p>${l.disclaimer}</p>`,
    };
  const edition = [album.publisher, album.season].filter(Boolean).join(" · ");
  const counts = new Map();
  for (const { section } of album.stickers)
    counts.set(section, (counts.get(section) ?? 0) + 1);
  const sections = album.sections.map((s) => {
    const n = counts.get(s.key) ?? 0;
    const text = `${escape(s.title[lang])} (${n})`;
    return n && album.status === "live"
      ? `<li><a href="${root(lang)}albums/${album.id}/${s.key}/">${text}</a></li>`
      : `<li>${text}</li>`;
  });
  if (counts.has(""))
    sections.push(`<li>${l.checklist} (${counts.get("")})</li>`);
  const rows = album.stickers.map(
    ({ code, name, team }) =>
      `<tr><th scope="row">${escape(displayCode(album, code))}</th><td>${escape(name)}</td><td>${escape(team)}</td></tr>`,
  );
  const faq = albumFaq(lang, album, rows.length);
  return {
    title,
    description: `${title} · ${edition} · ${l.checklist} (${rows.length})`,
    schema: {
      "@context": "https://schema.org",
      "@graph": [
        breadcrumbs(lang, [[title]]),
        {
          "@type": "FAQPage",
          mainEntity: faq.map(([q, a]) => ({
            "@type": "Question",
            name: q,
            acceptedAnswer: { "@type": "Answer", text: a },
          })),
        },
      ],
    },
    body: `<p>${escape(edition)}</p><p>${l.disclaimer}</p><a href="${root(lang)}">${l.track}</a>
 <h2>${l.sections}</h2><ul>${sections.join("")}</ul>
 <table><caption><h2>${l.checklist} (${rows.length})</h2></caption>
 <thead><tr><th scope="col">${l.code}</th><th scope="col">${l.name}</th><th scope="col">${l.team}</th></tr></thead>
 <tbody>${rows.join("\n")}</tbody></table>
 <h2>${l.faq}</h2>${faq.map(([q, a]) => `<h3>${escape(q)}</h3><p>${escape(a)}</p>`).join("")}`,
  };
}

// Only claims that hold today: signed-in collectors track albums and propose
// swaps; visitors never see collectors, inventories or aliases.
function albumFaq(lang, album, count) {
  const title = album.title[lang];
  return lang === "el"
    ? [
        [
          `Πόσα αυτοκόλλητα έχει το ${title};`,
          `Η λίστα του Tradio έχει ${count} αυτοκόλλητα.`,
        ],
        [
          "Πώς σημειώνω τι έχω;",
          "Συνδέσου στο Tradio, άνοιξε το άλμπουμ και πάτα σε κάθε αυτοκόλλητο που βρίσκεις.",
        ],
        [
          "Μπορώ να ανταλλάξω διπλά;",
          "Οι συνδεδεμένοι χρήστες μπορούν να προτείνουν ανταλλαγές για τα διπλά τους.",
        ],
      ]
    : [
        [
          `How many stickers does ${title} have?`,
          `The Tradio list has ${count} stickers.`,
        ],
        [
          "How do I mark what I own?",
          "Sign in to Tradio, open the album and tap each sticker you find.",
        ],
        [
          "Can I swap my duplicates?",
          "Signed-in users can propose swaps for their spares.",
        ],
      ];
}

function breadcrumbs(lang, trail) {
  const items = [["Tradio", home.slice(0, -1) + root(lang)], ...trail];
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, item], i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      ...(item ? { item } : {}),
    })),
  };
}

// One static page per album section, with the full code list.
export function sectionSlug(section) {
  const slug = section.key;
  if (!/^[a-z0-9-]+$/i.test(slug)) throw Error("Non-ASCII section key");
  return slug;
}

function sectionPage(lang, album, section) {
  const l = labels[lang];
  const albumTitle = album.title[lang];
  const name = section.title[lang];
  const stickers = album.stickers.filter((s) => s.section === section.key);
  const albumUrl = `${home.slice(0, -1)}${root(lang)}albums/${album.id}/`;
  const title = `${l.list} ${name} – ${albumTitle}`;
  const rows = stickers.map(
    ({ code, name: n, team }) =>
      `<tr><th scope="row">${escape(displayCode(album, code))}</th><td>${escape(n)}</td><td>${escape(team)}</td></tr>`,
  );
  return {
    title,
    description: `${title} · ${l.checklist} (${stickers.length}): ${l.code}, ${l.name}, ${l.team}`,
    schema: {
      "@context": "https://schema.org",
      "@graph": [breadcrumbs(lang, [[albumTitle, albumUrl], [name]])],
    },
    body: `<p><a href="${root(lang)}albums/${album.id}/">${l.back}: ${escape(albumTitle)}</a></p>
 <p>${l.disclaimer}</p>
 ${section.key === "extra" && album.id === "euroleague-2026-27" ? `<p>${extraInfo[lang]}</p>` : ""}
 <table><caption><h2>${l.checklist} (${stickers.length})</h2></caption>
 <thead><tr><th scope="col">${l.code}</th><th scope="col">${l.name}</th><th scope="col">${l.team}</th></tr></thead>
 <tbody>${rows.join("\n")}</tbody></table>
 <p><a href="${root(lang)}">${l.track}</a></p>`,
  };
}

const root = (lang) => (lang === "en" ? "/en/" : "/");
const sitemap = [];
// Per-page images are optional: fall back to the shared og.png when absent.
function ogImage(candidate) {
  return candidate && existsSync("dist/" + candidate) ? candidate : "og.png";
}
function metadata(lang, path, titleText, descriptionText, image) {
  const og = home + ogImage(image);
  const english = lang === "en";
  const address = (code) => new URL(root(code) + path, home).href;
  const url = address(lang);
  const alternates = ["el", "en", "x-default"].map(
    (code) => `rel="alternate" hreflang="${code}" href="${address(code)}"`,
  );
  sitemap.push(
    `<url><loc>${url}</loc>${alternates.map((a) => `<xhtml:link ${a}/>`).join("")}</url>`,
  );
  const title = escape(titleText);
  const description = escape(descriptionText);
  return `<title>${title}</title>
    <meta name="description" content="${description}">
    <link rel="canonical" href="${url}">
    ${alternates.map((a) => `<link ${a}>`).join("\n    ")}
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Tradio">
    <meta property="og:locale" content="${english ? "en_GB" : "el_GR"}">
    <meta property="og:url" content="${url}">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:image" content="${og}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${title}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${title}">
    <meta name="twitter:description" content="${description}">
    <meta name="twitter:image" content="${og}">
    <meta name="twitter:image:alt" content="${title}">`;
}
// "<" is escaped so no text can close the script element.
const json = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");
const schema = json({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      name: "Tradio",
      url: home,
      publisher: { "@id": home + "#organization" },
    },
    {
      "@type": "Organization",
      "@id": home + "#organization",
      name: "Tradio",
      url: home,
      logo: home + "tradio-512.png",
    },
  ],
});

if (!template.includes("<noscript>")) throw Error("Missing Expo fallback");
for (const [lang, [title, description]] of Object.entries(pages)) {
  const prefix = root(lang);
  const l = labels[lang];
  function write(path, html) {
    const dir = "dist" + prefix + path;
    mkdirSync(dir, { recursive: true });
    writeFileSync(dir + "index.html", html);
  }
  function publish(path, { title, description, body, schema: ld, image }) {
    write(
      path,
      `<!doctype html>
<html lang="${lang}">
<head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${metadata(lang, path, title + " | Tradio", description, image)}
${ld ? `<script type="application/ld+json">${json(ld)}</script>` : ""}
${styles}</head>
<body><header><a href="${prefix}">Tradio</a></header>
<main><h1>${escape(title)}</h1>${body}</main></body></html>`,
    );
  }
  const links = [];
  for (const key of ["terms", "privacy"]) {
    const doc = legalPage(lang, key);
    publish(key + "/", doc);
    links.push(`<a href="${prefix}${key}/">${escape(doc.title)}</a>`);
  }
  const items = albums.map((album) => {
    const path = `albums/${album.id}/`;
    const page = albumPage(lang, album);
    publish(path, { ...page, image: `og-${album.id}-${lang}.png` });
    if (album.status === "live")
      for (const section of album.sections)
        if (album.stickers.some((s) => s.section === section.key))
          publish(
            `${path}${sectionSlug(section)}/`,
            sectionPage(lang, album, section),
          );
    return `<li><a href="${prefix}${path}">${escape(page.title)}</a></li>`;
  });
  publish("albums/", {
    title: l.albums,
    description: `${l.albums} · ${albums.map((a) => a.title[lang]).join(" · ")}`,
    body: `<ul>${items.join("")}</ul>`,
  });
  const fallback = `<noscript><main><h1>${escape(title)}</h1>
 <p>${escape(description)} ${l.js}</p><h2>${l.albums}</h2>
 <ul>${items.join("")}</ul>${links.join(" · ")}</main></noscript>`;
  const head = `${metadata(lang, "", title, description)}
 <script type="application/ld+json">${schema}</script>
 <noscript>${styles}<style>body{overflow:auto}#root{display:none}</style></noscript>`;
  write(
    "",
    template
      .replace('<html lang="en">', '<html lang="' + lang + '">')
      .replace(/<noscript>.*?<\/noscript>/s, () => fallback)
      .replace("<title>Tradio</title>", () => head),
  );
}

writeFileSync(
  "dist/sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemap.join("\n")}
</urlset>
`,
);

// Dist guard: every sitemap URL must exist as a page, and the export must
// stay far below the host file limit. A missing page or a runaway export
// (for example a section per sticker) fails the build instead of shipping.
function countFiles(dir) {
  let total = 0;
  let html = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      const nested = countFiles(dir + "/" + entry.name);
      total += nested.total;
      html += nested.html;
    } else {
      total++;
      if (entry.name.endsWith(".html")) html++;
    }
  }
  return { total, html };
}
const expectedPages =
  2 *
  (1 + // home
    2 + // terms, privacy
    1 + // albums index
    albums.reduce(
      (sum, album) =>
        sum +
        1 +
        (album.status === "live"
          ? album.sections.filter((section) =>
              album.stickers.some((s) => s.section === section.key),
            ).length
          : 0),
      0,
    ));
if (sitemap.length !== expectedPages)
  throw Error(
    `SEO page count ${sitemap.length} does not match expected ${expectedPages}`,
  );
const dist = countFiles("dist");
if (dist.html < sitemap.length)
  throw Error(
    `dist has ${dist.html} HTML files for ${sitemap.length} sitemap URLs`,
  );
if (dist.total > 5000)
  throw Error(`dist has ${dist.total} files; the guard limit is 5000`);
if (dist.total > 1000)
  console.warn(
    `warning: dist has ${dist.total} files (${dist.html} HTML); check the export size`,
  );
console.log(
  `seo: ${sitemap.length} pages, dist ${dist.total} files (${dist.html} HTML)`,
);

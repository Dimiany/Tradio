// Metro single-page export generates the document and hashed bundle URL.
// Preserve Expo's reset and scripts in both static entry points.
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { require as load } from "tsx/cjs/api";

const template = readFileSync("dist/index.html", "utf8");
if (!template.includes("<title>Tradio</title>"))
  throw Error("Unexpected Expo title");
const home = "https://tradio.gr/";
const pages = {
  el: [
    "Tradio | Ανταλλαγές αυτοκόλλητων Panini & λίστες συλλογής",
    "Βρες και αντάλλαξε τα αυτοκόλλητα που σου λείπουν. Οργάνωσε τη συλλογή σου, σημείωσε διπλά και ελλείψεις και βρες συλλέκτες για ανταλλαγές Panini.",
  ],
  en: [
    "Tradio | Panini sticker swaps, checklists & trades",
    "Find and trade the stickers you're missing. Track your collection, mark duplicates and gaps, and find collectors to swap Panini stickers with.",
  ],
};

const { legalCopy } = load("../src/legalCopy.ts", import.meta.url);
const { loadCatalogue } = load("./catalogue.ts", import.meta.url);
const albums = loadCatalogue().filter((a) => a.status !== "demo");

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
    find: "Βρες αυτοκόλλητο",
    sticker: "Αυτοκόλλητο",
    faq: "Συχνές ερωτήσεις",
    js: "Ενεργοποίησε τη JavaScript για να χρησιμοποιήσεις την εφαρμογή.",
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
    find: "Find a sticker",
    sticker: "Sticker",
    faq: "Frequently asked questions",
    js: "Enable JavaScript to use the app.",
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

const ogByAlbum = {
  "euroleague-2026-27": { el: "og-el2627-el.png", en: "og-el2627-en.png" },
  "euroleague-2025-26": { el: "og-el2526-el.png", en: "og-el2526-el.png" },
  "fifa-world-cup-2026": { el: "og-fifa-el.png", en: "og-fifa-el.png" },
};
const baseCount = (album) =>
  album.stickers.filter((s) => s.section !== "extra").length;
const extraCount = (album) =>
  album.stickers.filter((s) => s.section === "extra").length;
const countLabel = (album) =>
  extraCount(album)
    ? `${baseCount(album)} + ${extraCount(album)} Extra`
    : `${baseCount(album)}`;

function albumFaq(lang, album) {
  const title = album.title[lang];
  const n = countLabel(album);
  return lang === "el"
    ? [
        [
          `Πόσα αυτοκόλλητα έχει το ${title};`,
          `Το άλμπουμ έχει ${n} αυτοκόλλητα στη λίστα του Tradio.`,
        ],
        [
          "Πώς σημειώνω τι έχω και τι μου λείπει;",
          "Φτιάξε δωρεάν λογαριασμό στο Tradio, διάλεξε το άλμπουμ και σημείωσε κάθε αυτοκόλλητο ως το έχω, λείπει ή διπλό.",
        ],
        [
          "Πώς βρίσκω ανταλλαγές;",
          "Το Tradio βρίσκει συλλέκτες που έχουν διπλά τα αυτοκόλλητα που σου λείπουν και τους προτείνεις ανταλλαγή.",
        ],
      ]
    : [
        [
          `How many stickers does ${title} have?`,
          `The album has ${n} stickers on the Tradio checklist.`,
        ],
        [
          "How do I mark what I own and what is missing?",
          "Create a free Tradio account, pick the album and mark each sticker as owned, missing or duplicate.",
        ],
        [
          "How do I find swaps?",
          "Tradio finds collectors whose spares fill your gaps so you can propose a trade.",
        ],
      ];
}

function albumPage(lang, album) {
  const l = labels[lang];
  const title = album.title[lang];
  if (album.status === "coming-soon")
    return {
      title,
      description: `${title} · ${l.soon}`,
      body: `<p>${l.soon}</p>`,
    };
  const edition = [album.publisher, album.season].filter(Boolean).join(" · ");
  const counts = new Map();
  for (const { section } of album.stickers)
    counts.set(section, (counts.get(section) ?? 0) + 1);
  const sections = album.sections.map(
    (s) => `<li>${escape(s.title[lang])} (${counts.get(s.key) ?? 0})</li>`,
  );
  if (counts.has(""))
    sections.push(`<li>${l.checklist} (${counts.get("")})</li>`);
  const rows = album.stickers.map(
    ({ code, name, team }) =>
      `<tr><th scope="row"><a href="stickers/${encodeURIComponent(code)}/">${escape(code)}</a></th><td>${escape(name)}</td><td>${escape(team)}</td></tr>`,
  );
  const faq = albumFaq(lang, album);
  const intro =
    lang === "el"
      ? `Πλήρης λίστα ${title}: ${countLabel(album)} αυτοκόλλητα. Σημείωσε τι έχεις, τα διπλά σου και αυτά που σου λείπουν, δες την πρόοδό σου ανά ενότητα και βρες συλλέκτες για ανταλλαγές στο Tradio.`
      : `Full ${title} checklist: ${countLabel(album)} stickers. Mark what you own, your duplicates and your gaps, follow your progress by section and find collectors to swap with on Tradio.`;
  return {
    title: `${title}: ${l.checklist} ${countLabel(album)}`,
    description: intro.slice(0, 160),
    ogImage: ogByAlbum[album.id]?.[lang],
    schema: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            {
              "@type": "ListItem",
              position: 1,
              name: "Tradio",
              item: home + (lang === "en" ? "en/" : ""),
            },
            { "@type": "ListItem", position: 2, name: title },
          ],
        },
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
    body: `<p>${escape(edition)}</p><p>${escape(intro)}</p><a href="${root(lang)}">${l.track}</a>
 <h2>${l.sections}</h2><ul>${sections.join("")}</ul>
 <table><caption><h2>${l.checklist} (${countLabel(album)})</h2></caption>
 <thead><tr><th scope="col">${l.code}</th><th scope="col">${l.name}</th><th scope="col">${l.team}</th></tr></thead>
 <tbody>${rows.join("")}</tbody></table>
 <h2>${l.faq}</h2>${faq.map(([q, a]) => `<h3>${escape(q)}</h3><p>${escape(a)}</p>`).join("")}`,
  };
}

function stickerPage(lang, album, sticker) {
  const l = labels[lang];
  const albumName = album.title[lang];
  const section = album.sections.find((s) => s.key === sticker.section);
  const heading = `${sticker.code} ${sticker.name}`.trim();
  const title = `${heading} · ${albumName}`;
  const description =
    lang === "el"
      ? `Αυτοκόλλητο ${heading}${sticker.team ? ` (${sticker.team})` : ""} από το ${albumName}. Δες ποιοι συλλέκτες το έχουν διπλό και αντάλλαξέ το στο Tradio.`
      : `Sticker ${heading}${sticker.team ? ` (${sticker.team})` : ""} from ${albumName}. See which collectors have it spare and swap it on Tradio.`;
  return {
    title,
    description: description.slice(0, 160),
    ogImage: ogByAlbum[album.id]?.[lang],
    schema: {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Tradio",
          item: home + (lang === "en" ? "en/" : ""),
        },
        {
          "@type": "ListItem",
          position: 2,
          name: albumName,
          item: `${home}${lang === "en" ? "en/" : ""}albums/${album.id}/`,
        },
        { "@type": "ListItem", position: 3, name: heading },
      ],
    },
    body: `<p>${escape(albumName)}${section ? ` · ${escape(section.title[lang])}` : ""}${sticker.team ? ` · ${escape(sticker.team)}` : ""}</p>
 <p>${escape(description)}</p>
 <p><a href="../../">${escape(albumName)} · ${l.checklist}</a> · <a href="${root(lang)}">${l.find} · Tradio</a></p>`,
  };
}

const root = (lang) => (lang === "en" ? "/en/" : "/");
const sitemap = [];
function metadata(
  lang,
  path,
  titleText,
  descriptionText,
  ogImage = "og-generic-el.png",
) {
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
    <meta property="og:image" content="${home}${ogImage}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${title}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${title}">
    <meta name="twitter:description" content="${description}">
    <meta name="twitter:image" content="${home}${ogImage}">
    <meta name="twitter:image:alt" content="${title}">`;
}
const schema = JSON.stringify({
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
  function publish(
    path,
    { title, description, body, schema: pageSchema, ogImage },
  ) {
    write(
      path,
      `<!doctype html>
<html lang="${lang}">
<head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${metadata(lang, path, title + " | Tradio", description, ogImage)}
${pageSchema ? `<script type="application/ld+json">${JSON.stringify(pageSchema)}</script>` : ""}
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
    publish(path, page);
    if (album.status === "live")
      for (const sticker of album.stickers)
        publish(
          `${path}stickers/${encodeURIComponent(sticker.code)}/`,
          stickerPage(lang, album, sticker),
        );
    return `<li><a href="${prefix}${path}">${escape(page.title)}</a></li>`;
  });
  publish("albums/", {
    title: l.albums,
    description:
      lang === "el"
        ? "Όλα τα άλμπουμ αυτοκόλλητων στο Tradio με πλήρεις λίστες, διπλά, ελλείψεις και ανταλλαγές."
        : "Every sticker album on Tradio with full checklists, duplicates, gaps and swaps.",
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

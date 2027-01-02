// Metro single-page export generates the document and hashed bundle URL.
// Preserve Expo's reset and scripts in both static entry points.
//
// SEO model: every public surface is a real crawlable HTML page with the
// same content a visitor reads (no hidden text, no keyword stuffing, no
// doorway pages). Album, section and sticker pages carry the checklist a
// collector searches for by album, team, code or name; guide pages answer
// the long-tail questions. Publisher/league names appear only to identify
// the album a page is about, next to an independence disclaimer.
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
// Versioned icon URLs: the purple pack replaced the orange one at the same
// paths, and search engines kept serving the cached orange favicon. Bump
// the version whenever the mark changes. Sizes are multiples of 48, as
// Google's favicon guidance requires.
const iconLinks = `<link rel="icon" href="/favicon.ico?v=3" sizes="48x48">
    <link rel="icon" type="image/png" href="/tradio-192.png?v=3" sizes="192x192">
    <link rel="apple-touch-icon" href="/tradio-192.png?v=3">
    <link rel="manifest" href="/manifest.webmanifest">`;
const { pages } = load("../src/homeMetadata.ts", import.meta.url);

const { guideLinks, publicLinksCopy } = load(
  "../src/publicLinks.ts",
  import.meta.url,
);
const { publicPagesCopy: content } = load(
  "../src/publicPagesCopy.ts",
  import.meta.url,
);
const { copy: appCopy } = load("../src/copy.ts", import.meta.url);
const { legalCopy } = load("../src/legalCopy.ts", import.meta.url);
const { loadCatalogue } = load("./catalogue.ts", import.meta.url);
const albums = loadCatalogue().filter((a) => a.status !== "demo");
const live = albums.filter((a) => a.status === "live");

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
// URL slug for a printed code: "FWC 1" -> "fwc-1", "SR250" -> "sr250".
function codeSlug(album, code) {
  return displayCode(album, code)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
const extraInfo = {
  el: "40 Έξτρα αυτοκόλλητα: καθένας από τους 20 Toon Stars (233-252) έχει παραλλαγή Rare S233-S252 και Super-Rare SR233-SR252. Δεν χρειάζονται για να ολοκληρωθούν τα 468 και μπορούν να κολληθούν αντί για το κανονικό Toon Star. Rare κατά μέσο όρο 1 στα 50 πακετάκια, Super-Rare 1 στα 150· το πακετάκι με Extra έχει 5 κανονικά και 1 Extra.",
  en: "40 Extra Stickers: each of the 20 Toon Stars (233-252) has a Rare S233-S252 and a Super-Rare SR233-SR252 variant. They are not needed to complete the 468 and may be stuck in place of the regular Toon Star. Rare averages 1 in 50 packets, Super-Rare 1 in 150; a packet with an Extra holds 5 regular stickers plus 1 Extra.",
};

// How a collector counts an album. Euroleague 2026-27 is 468 album
// stickers plus 40 Extra variants, never a bare 508.
function countLabel(lang, album) {
  if (album.id === "euroleague-2026-27")
    return lang === "el" ? "468 + 40 Έξτρα" : "468 + 40 Extra";
  return String(album.stickers.length);
}

const labels = {
  el: {
    albums: "Άλμπουμ αυτοκόλλητων",
    guides: "Οδηγοί συλλεκτών",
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
    prev: "Προηγούμενο",
    next: "Επόμενο",
    sticker: "Αυτοκόλλητο",
    section: "Ενότητα",
    album: "Άλμπουμ",
    swapCta:
      "Έχεις διπλό ή σου λείπει; Σημείωσέ το στο Tradio και βρες συλλέκτες για ανταλλαγή.",
    swapGuide: "Πώς γίνεται η ανταλλαγή",
    js: "Ενεργοποίησε τη JavaScript για να χρησιμοποιήσεις την εφαρμογή.",
    disclaimer:
      "Το Tradio είναι ανεξάρτητο εργαλείο συλλεκτών. Δεν συνδέεται με τον εκδότη του άλμπουμ, τη διοργανώτρια ή τις ομάδες και δεν είναι επίσημη εφαρμογή τους. Τα ονόματα των άλμπουμ αναφέρονται μόνο για αναγνώριση.",
  },
  en: {
    albums: "Sticker albums",
    guides: "Collector guides",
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
    prev: "Previous",
    next: "Next",
    sticker: "Sticker",
    section: "Section",
    album: "Album",
    swapCta:
      "Got a duplicate or missing this one? Mark it on Tradio and find collectors to swap with.",
    swapGuide: "How a swap works",
    js: "Enable JavaScript to use the app.",
    disclaimer:
      "Tradio is an independent collector tool. It is not affiliated with the album publisher, the league or the teams, and it is not their official app. Album names are used only to identify the collection.",
  },
};

function escape(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const root = (lang) => (lang === "en" ? "/en/" : "/");
const abs = (lang, path) => home.slice(0, -1) + root(lang) + path;

// Purple identity, same frame as the signed-in app (#17102b).
const styles = `<style>
body{background:#17102b;color:#fff;font:1.15rem/1.5 system-ui;margin:0;overflow-wrap:anywhere}
header{border-bottom:1px solid rgba(255,255,255,.12);padding:1rem 5%;font-size:1.6rem;font-weight:bold;display:flex;gap:1.5rem;flex-wrap:wrap;align-items:baseline}
.back{display:inline-flex;align-items:center;gap:.4rem;min-height:44px;padding:0 .9rem 0 .7rem;border:1px solid rgba(255,255,255,.28);border-radius:22px;font-size:1rem;color:#fff;text-decoration:none}
.back:hover{background:rgba(255,255,255,.08)}
header nav{font-size:1rem;display:flex;gap:1rem;flex-wrap:wrap}
main{margin:2rem auto;padding:0 1rem;max-width:42rem}
footer{border-top:1px solid rgba(255,255,255,.12);padding:1rem 5% 2rem;font-size:.95rem}
p,li,td{color:#c9c4d2}a{color:#fff;font-weight:bold}
a:focus-visible{outline:3px solid white;outline-offset:3px}
li{margin-block:.5rem}
table{width:100%;border-collapse:collapse;text-align:left;font-size:1rem}
th,td{padding:.5rem .3rem;border-bottom:1px solid #4a3a75}
.cta{display:inline-block;background:#7c3aed;color:#fff;padding:.7rem 1.2rem;border-radius:.8rem;text-decoration:none}
.pager{display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap;margin-top:2rem}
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
    body: `<p>${escape(doc.updated)}</p>
 ${doc.sections.map((s) => `<h2>${escape(s.title)}</h2>${s.body.map((p) => `<p>${escape(p)}</p>`).join("")}`).join("\n")}
 <a href="${root(lang)}">${escape(copy.back)} · Tradio</a>`,
  };
}

function breadcrumbs(lang, trail) {
  const items = [["Tradio", abs(lang, "")], ...trail];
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
const faqSchema = (faq) => ({
  "@type": "FAQPage",
  mainEntity: faq.map(([q, a]) => ({
    "@type": "Question",
    name: q,
    acceptedAnswer: { "@type": "Answer", text: a },
  })),
});
const itemList = (name, items) => ({
  "@type": "ItemList",
  name,
  numberOfItems: items.length,
  itemListElement: items.map(([itemName, url], i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: itemName,
    url,
  })),
});

// Search Console (December 2026): most album queries use the long season
// ("2026-2027") and "album", so titles do too. Headings add the short form.
const shortTitle = (lang, album) =>
  album.title[lang].replace(/\b(20\d\d)-20(\d\d)\b/, "$1-$2");

const guideNav = (lang) =>
  `<p>${labels[lang].guides}: ${guideLinks
    .map(
      (g) => `<a href="${root(lang)}guides/${g.slug}/">${escape(g[lang])}</a>`,
    )
    .join(" · ")}</p>`;

function albumSwaps(lang, album) {
  const name = escape(shortTitle(lang, album));
  return lang === "el"
    ? `<h2>Διπλά και ελλείψεις ${name}</h2><p>Έχεις διπλά ή σου λείπουν λίγα για να κλείσεις το άλμπουμ; Μετά τη σύνδεση δηλώνεις μόνο τους κωδικούς που σε ενδιαφέρουν, χωρίς να περάσεις όλη τη συλλογή. Το Tradio δείχνει συλλέκτες από όλη την Ελλάδα που έχουν όσα ψάχνεις ή ψάχνουν όσα έχεις, και τους προτείνεις ανταλλαγή.</p>${guideNav(lang)}`
    : `<h2>${name} duplicates and missing stickers</h2><p>Holding duplicates, or a few stickers short of a full album? Once signed in, declare only the codes you care about, without entering the whole collection. Tradio shows collectors from all over Greece who have what you need or need what you have, and you propose a swap.</p>${guideNav(lang)}`;
}

function albumIntro(lang, album) {
  const title = album.title[lang];
  const count = countLabel(lang, album);
  if (lang === "el")
    return `Πλήρης λίστα με τα ${count} αυτοκόλλητα του άλμπουμ ${title}: κωδικοί, ονόματα και ομάδες ανά ενότητα. Σημείωσε στο Tradio ποια έχεις, ποια σου λείπουν και ποια έχεις διπλά, και βρες άλλους συλλέκτες για ανταλλαγές αυτοκόλλητων στην Ελλάδα.`;
  return `Full checklist of the ${count} stickers in the ${title} album: codes, names and teams by section. Mark on Tradio what you own, what you are missing and your duplicates, and find other collectors to swap stickers with.`;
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
  const sectionItems = album.sections
    .filter((s) => counts.get(s.key))
    .map((s) => [
      `${s.title[lang]} (${counts.get(s.key)})`,
      abs(lang, `albums/${album.id}/${s.key}/`),
    ]);
  const sections = sectionItems.map(
    ([text, url]) =>
      `<li><a href="${url.slice(home.length - 1)}">${escape(text)}</a></li>`,
  );
  const rows = album.stickers.map(
    (s) =>
      `<tr><th scope="row"><a href="${root(lang)}albums/${album.id}/stickers/${codeSlug(album, s.code)}/">${escape(displayCode(album, s.code))}</a></th><td>${escape(s.name)}</td><td>${escape(s.team)}</td></tr>`,
  );
  const faq = albumFaq(lang, album);
  const count = countLabel(lang, album);
  return {
    title,
    seoTitle:
      lang === "el"
        ? `Άλμπουμ ${title}: ${count} αυτοκόλλητα, λίστα και ελλείψεις`
        : `${title} album: ${count} stickers, checklist and swaps`,
    description:
      lang === "el"
        ? `Λίστα με τα ${count} αυτοκόλλητα ${title}: κωδικοί, ονόματα, ομάδες. Σημείωσε ελλείψεις και διπλά και αντάλλαξε με συλλέκτες στο Tradio.`
        : `Checklist of all ${count} ${title} stickers: codes, names, teams. Track missing stickers and duplicates and swap with collectors on Tradio.`,
    schema: {
      "@context": "https://schema.org",
      "@graph": [
        breadcrumbs(lang, [[l.albums, abs(lang, "albums/")], [title]]),
        itemList(`${title} – ${l.sections}`, sectionItems),
        faqSchema(faq),
      ],
    },
    body: `<p>${escape(edition)}</p><p>${escape(albumIntro(lang, album))}</p>
 ${album.id === "euroleague-2026-27" ? `<p>${extraInfo[lang]}</p><p><a href="${root(lang)}guides/euroleague-extra-stickers/">${lang === "el" ? "Οδηγός: τι είναι τα Extra Rare και Super-Rare" : "Guide: what the Extra Rare and Super-Rare stickers are"}</a></p>` : ""}
 <p><a class="cta" href="${root(lang)}">${l.track}</a></p>
 <h2>${l.sections}</h2><ul>${sections.join("")}</ul>
 ${albumSwaps(lang, album)}
 <table><caption><h2>${l.checklist} (${count})</h2></caption>
 <thead><tr><th scope="col">${l.code}</th><th scope="col">${l.name}</th><th scope="col">${l.team}</th></tr></thead>
 <tbody>${rows.join("\n")}</tbody></table>
 <h2>${l.faq}</h2>${faq.map(([q, a]) => `<h3>${escape(q)}</h3><p>${escape(a)}</p>`).join("")}
 <p>${l.disclaimer}</p>`,
  };
}

// Only claims that hold today: signed-in collectors track albums and propose
// swaps; visitors never see collectors, inventories or aliases.
function albumFaq(lang, album) {
  const title = album.title[lang];
  const count = countLabel(lang, album);
  const extra =
    album.id === "euroleague-2026-27"
      ? lang === "el"
        ? [
            [
              "Χρειάζονται τα Extra για να κλείσει το άλμπουμ;",
              "Όχι. Το άλμπουμ ολοκληρώνεται με τα 468 κανονικά αυτοκόλλητα. Τα 40 Extra (Rare S233-S252 και Super-Rare SR233-SR252) είναι παραλλαγές των 20 Toon Stars και μπορούν να κολληθούν αντί για το κανονικό.",
            ],
            [
              "Πόσο σπάνια είναι τα Extra;",
              "Κατά μέσο όρο Rare 1 στα 50 πακετάκια και Super-Rare 1 στα 150. Το πακετάκι με Extra έχει 5 κανονικά αυτοκόλλητα και 1 Extra.",
            ],
          ]
        : [
            [
              "Are the Extra stickers needed to complete the album?",
              "No. The album completes with the 468 regular stickers. The 40 Extra (Rare S233-S252 and Super-Rare SR233-SR252) are variants of the 20 Toon Stars and may be stuck in place of the regular one.",
            ],
            [
              "How rare are the Extra stickers?",
              "On average Rare 1 in 50 packets and Super-Rare 1 in 150. A packet with an Extra holds 5 regular stickers plus 1 Extra.",
            ],
          ]
      : [];
  return lang === "el"
    ? [
        [
          `Πόσα αυτοκόλλητα έχει το ${title};`,
          `Το άλμπουμ έχει ${count} αυτοκόλλητα στη λίστα του Tradio.`,
        ],
        ...extra,
        [
          "Πώς σημειώνω τι έχω και τι μου λείπει;",
          "Συνδέσου στο Tradio, άνοιξε το άλμπουμ και πάτα σε κάθε αυτοκόλλητο. Αν δεν θες να συμπληρώσεις όλο το άλμπουμ, δήλωσε μόνο τα διπλά σου ή μόνο τις ελλείψεις σου.",
        ],
        [
          "Μπορώ να ανταλλάξω διπλά;",
          "Ναι. Οι συνδεδεμένοι συλλέκτες βλέπουν ποιος έχει τα αυτοκόλλητα που τους λείπουν και προτείνουν ανταλλαγές για τα διπλά τους.",
        ],
      ]
    : [
        [
          `How many stickers does ${title} have?`,
          `The album has ${count} stickers in the Tradio checklist.`,
        ],
        ...extra,
        [
          "How do I mark what I own and what I miss?",
          "Sign in to Tradio, open the album and tap each sticker. If you do not want to fill the whole album, declare only your duplicates or only your missing stickers.",
        ],
        [
          "Can I swap my duplicates?",
          "Yes. Signed-in collectors see who has the stickers they need and propose swaps for their spares.",
        ],
      ];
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
  const albumUrl = abs(lang, `albums/${album.id}/`);
  const title = `${l.list} ${name} – ${albumTitle}`;
  const rows = stickers.map(
    (s) =>
      `<tr><th scope="row"><a href="${root(lang)}albums/${album.id}/stickers/${codeSlug(album, s.code)}/">${escape(displayCode(album, s.code))}</a></th><td>${escape(s.name)}</td><td>${escape(s.team)}</td></tr>`,
  );
  const siblings = album.sections.filter((s) =>
    album.stickers.some((x) => x.section === s.key),
  );
  const at = siblings.findIndex((s) => s.key === section.key);
  const pager = [siblings[at - 1], siblings[at + 1]]
    .map((s, i) =>
      s
        ? `<a href="${root(lang)}albums/${album.id}/${s.key}/">${i ? l.next : l.prev}: ${escape(s.title[lang])}</a>`
        : "<span></span>",
    )
    .join("");
  return {
    title,
    seoTitle: title,
    description:
      lang === "el"
        ? `${name} – ${albumTitle}: ${stickers.length} αυτοκόλλητα με κωδικούς και ονόματα. Δες ποια σου λείπουν και ποια έχεις διπλά στο Tradio.`
        : `${name} – ${albumTitle}: ${stickers.length} stickers with codes and names. See which you miss and which duplicates you hold on Tradio.`,
    schema: {
      "@context": "https://schema.org",
      "@graph": [
        breadcrumbs(lang, [
          [l.albums, abs(lang, "albums/")],
          [albumTitle, albumUrl],
          [name],
        ]),
        itemList(
          title,
          stickers.map((s) => [
            `${displayCode(album, s.code)} ${s.name}`,
            abs(
              lang,
              `albums/${album.id}/stickers/${codeSlug(album, s.code)}/`,
            ),
          ]),
        ),
      ],
    },
    body: `<p><a href="${root(lang)}albums/${album.id}/">${l.back}: ${escape(albumTitle)}</a></p>
 ${section.key === "extra" && album.id === "euroleague-2026-27" ? `<p>${extraInfo[lang]}</p>` : ""}
 <table><caption><h2>${l.checklist} (${stickers.length})</h2></caption>
 <thead><tr><th scope="col">${l.code}</th><th scope="col">${l.name}</th><th scope="col">${l.team}</th></tr></thead>
 <tbody>${rows.join("\n")}</tbody></table>
 <p>${l.swapCta} <a href="${root(lang)}guides/swap-duplicates-missing/">${l.swapGuide}</a></p><p><a class="cta" href="${root(lang)}">${l.track}</a></p>
 <nav class="pager">${pager}</nav>
 <p>${l.disclaimer}</p>`,
  };
}

// One page per sticker: the code + name search a collector actually types
// ("245 Vezenkov", "S250", "ποιος έχει το 271"). Content is the catalogue
// fact set plus album/section context and neighbours, nothing invented.
function stickerPage(lang, album, sticker, index) {
  const l = labels[lang];
  const albumTitle = album.title[lang];
  const code = displayCode(album, sticker.code);
  const section = album.sections.find((s) => s.key === sticker.section);
  const sectionName = section ? section.title[lang] : "";
  const title = `${code} ${sticker.name}`;
  const rarity =
    album.id === "euroleague-2026-27" && /^SR\d+$/.test(code)
      ? lang === "el"
        ? "Super-Rare Extra αυτοκόλλητο (κατά μέσο όρο 1 στα 150 πακετάκια). Δεν χρειάζεται για την ολοκλήρωση των 468."
        : "Super-Rare Extra sticker (on average 1 in 150 packets). Not needed to complete the 468."
      : album.id === "euroleague-2026-27" && /^S\d+$/.test(code)
        ? lang === "el"
          ? "Rare Extra αυτοκόλλητο (κατά μέσο όρο 1 στα 50 πακετάκια). Δεν χρειάζεται για την ολοκλήρωση των 468."
          : "Rare Extra sticker (on average 1 in 50 packets). Not needed to complete the 468."
        : "";
  const neighbours = [album.stickers[index - 1], album.stickers[index + 1]]
    .map((s, i) =>
      s
        ? `<a href="${root(lang)}albums/${album.id}/stickers/${codeSlug(album, s.code)}/">${i ? l.next : l.prev}: ${escape(displayCode(album, s.code))} ${escape(s.name)}</a>`
        : "<span></span>",
    )
    .join("");
  const facts = [
    [l.code, code],
    [l.name, sticker.name],
    ...(sticker.team ? [[l.team, sticker.team]] : []),
    ...(sectionName ? [[l.section, sectionName]] : []),
    [l.album, albumTitle],
  ];
  return {
    title,
    seoTitle:
      lang === "el"
        ? `Αυτοκόλλητο ${code} ${sticker.name} – ${albumTitle}`
        : `Sticker ${code} ${sticker.name} – ${albumTitle}`,
    description:
      lang === "el"
        ? `Αυτοκόλλητο ${code} ${sticker.name}${sticker.team ? ` (${sticker.team})` : ""} από το ${albumTitle}. Σου λείπει ή το έχεις διπλό; Σημείωσέ το και αντάλλαξε στο Tradio.`
        : `Sticker ${code} ${sticker.name}${sticker.team ? ` (${sticker.team})` : ""} from ${albumTitle}. Missing it or holding a duplicate? Mark it and swap on Tradio.`,
    schema: {
      "@context": "https://schema.org",
      "@graph": [
        breadcrumbs(lang, [
          [l.albums, abs(lang, "albums/")],
          [albumTitle, abs(lang, `albums/${album.id}/`)],
          ...(section
            ? [[sectionName, abs(lang, `albums/${album.id}/${section.key}/`)]]
            : []),
          [title],
        ]),
      ],
    },
    body: `<table><tbody>${facts
      .map(
        ([k, v]) =>
          `<tr><th scope="row">${escape(k)}</th><td>${escape(v)}</td></tr>`,
      )
      .join("")}</tbody></table>
 ${rarity ? `<p>${rarity}</p>` : ""}
 <p>${l.swapCta} <a href="${root(lang)}guides/swap-duplicates-missing/">${l.swapGuide}</a></p><p><a class="cta" href="${root(lang)}">${l.track}</a></p>
 <p><a href="${root(lang)}albums/${album.id}/">${l.back}: ${escape(albumTitle)}</a>${
   section
     ? ` · <a href="${root(lang)}albums/${album.id}/${section.key}/">${escape(sectionName)}</a>`
     : ""
 }</p>
 <nav class="pager">${neighbours}</nav>
 <p>${l.disclaimer}</p>`,
  };
}

// Guide pages: the long-tail questions, answered with facts already
// verified for the catalogue. No invented prices, dates or availability.
const guides = [
  {
    slug: "euroleague-extra-stickers",
    el: {
      title: "Euroleague Extra αυτοκόλλητα: Rare S και Super-Rare SR",
      description:
        "Τι είναι τα 40 Extra αυτοκόλλητα Euroleague 2026-27: Rare S233-S252 (1 στα 50) και Super-Rare SR233-SR252 (1 στα 150), αν χρειάζονται για τα 468 και πώς τα σημειώνεις στο Tradio.",
      body: `<p>${extraInfo.el}</p>
 <h2>Πώς τα ξεχωρίζεις</h2>
 <p>Το Rare έχει κωδικό <strong>S</strong> με τον αριθμό του Toon Star, π.χ. S250 για τον T.J. Shorts (κανονικό 250), και πορτοκαλί πλάτη. Το Super-Rare έχει κωδικό <strong>SR</strong>, π.χ. SR250, με ασημί κεφάλι και βαθύ μωβ σώμα. Ο αριθμός είναι πάντα ο ίδιος με το κανονικό αυτοκόλλητο του παίκτη (233-252).</p>
 <h2>Χρειάζονται για να κλείσει το άλμπουμ;</h2>
 <p>Όχι. Η ολοκλήρωση είναι 468/468 με τα κανονικά αυτοκόλλητα. Τα Extra μπορούν να κολληθούν αντί για το κανονικό Toon Star ή να κρατηθούν χωριστά, όπως κάνουν οι περισσότεροι συλλέκτες.</p>
 <h2>Πώς τα παρακολουθείς στο Tradio</h2>
 <p>Στο Tradio τα Extra φαίνονται ως 468 + 40 Έξτρα, με τους τυπωμένους κωδικούς S και SR στην αναζήτηση, στα διπλά, στις ελλείψεις και στις προτάσεις ανταλλαγής. Ψάξε «S250» ή «SR250» και θα βρεις την ίδια κάρτα συλλέκτη.</p>
 <p><a href="/albums/euroleague-2026-27/">Λίστα Euroleague 2026-2027: 468 + 40 Έξτρα</a> · <a href="/albums/euroleague-2026-27/extra/">Ενότητα Extra</a></p>`,
      faq: [
        [
          "Πόσα Extra αυτοκόλλητα έχει το Euroleague 2026-27;",
          "40: 20 Rare S233-S252 και 20 Super-Rare SR233-SR252, ένα ζευγάρι για καθέναν από τους 20 Toon Stars.",
        ],
        [
          "Τι σημαίνει S250 και SR250;",
          "S250 είναι το Rare Extra του T.J. Shorts (κανονικό αυτοκόλλητο 250) και SR250 το Super-Rare Extra του ίδιου παίκτη.",
        ],
      ],
    },
    en: {
      title: "Euroleague Extra stickers: Rare S and Super-Rare SR",
      description:
        "What the 40 Euroleague 2026-27 Extra stickers are: Rare S233-S252 (1 in 50) and Super-Rare SR233-SR252 (1 in 150), whether the 468 need them, and how Tradio tracks them.",
      body: `<p>${extraInfo.en}</p>
 <h2>How to tell them apart</h2>
 <p>Rare carries an <strong>S</strong> code with the Toon Star number, e.g. S250 for T.J. Shorts (regular 250), with an orange back. Super-Rare carries <strong>SR</strong>, e.g. SR250, with a silver head and deep purple body. The number always matches the player's regular sticker (233-252).</p>
 <h2>Are they needed to complete the album?</h2>
 <p>No. Completion is 468/468 with the regular stickers. Extra stickers may be stuck in place of the regular Toon Star or kept separately, as most collectors do.</p>
 <h2>Tracking them on Tradio</h2>
 <p>On Tradio the Extra set shows as 468 + 40 Extra, with printed S and SR codes in search, duplicates, missing lists and swap proposals. Search "S250" or "SR250" to land on the same collector card.</p>
 <p><a href="/en/albums/euroleague-2026-27/">Euroleague 2026-2027 checklist: 468 + 40 Extra</a> · <a href="/en/albums/euroleague-2026-27/extra/">Extra section</a></p>`,
      faq: [
        [
          "How many Extra stickers does Euroleague 2026-27 have?",
          "40: 20 Rare S233-S252 and 20 Super-Rare SR233-SR252, one pair for each of the 20 Toon Stars.",
        ],
        [
          "What do S250 and SR250 mean?",
          "S250 is the Rare Extra of T.J. Shorts (regular sticker 250) and SR250 is the Super-Rare Extra of the same player.",
        ],
      ],
    },
  },
  {
    slug: "swap-duplicates-missing",
    el: {
      title:
        "Ανταλλαγή διπλών αυτοκόλλητων: πώς βρίσκεις ποιος έχει τι σου λείπει",
      description:
        "Πώς δουλεύει η ανταλλαγή αυτοκόλλητων χωρίς να συμπληρώσεις όλο το άλμπουμ: δήλωσε μόνο διπλά ή μόνο ελλείψεις, δες ποιοι συλλέκτες ταιριάζουν και πρότεινε ανταλλαγή στο Tradio.",
      body: `<p>Δεν χρειάζεται να καταχωρήσεις όλο το άλμπουμ για να ανταλλάξεις. Στο Tradio μπορείς να δηλώσεις <strong>μόνο τα διπλά σου</strong> ή <strong>μόνο τις ελλείψεις σου</strong>, με κωδικούς και ποσότητες, και το σύστημα δεν υποθέτει τίποτα για τα υπόλοιπα: κανένα ψεύτικο ποσοστό ολοκλήρωσης.</p>
 <h2>Έχω μόνο διπλά</h2>
 <p>Βάζεις τους κωδικούς των διπλών σου, π.χ. «245 x2, S250, 271». Τα διπλά σου προσφέρονται σε συλλέκτες που τα ψάχνουν, χωρίς να δηλώσεις τι έχεις ή τι σου λείπει.</p>
 <h2>Λίστα με τα αυτοκόλλητα που μου λείπουν</h2>
 <p>Βάζεις μόνο τους κωδικούς που ψάχνεις. Δέχεσαι προτάσεις μόνο για αυτά, χωρίς να θεωρείται ότι έχεις συμπληρώσει όλο το υπόλοιπο άλμπουμ.</p>
 <h2>Αν μετά συμπληρώσεις το άλμπουμ</h2>
 <p>Τα διπλά που είχες δηλώσει χειροκίνητα μένουν ορατά με τις ποσότητές τους όταν πας σε πλήρη συλλογή. Δεν χάνονται και δεν διπλομετριούνται.</p>
 <h2>Πώς γίνεται η ανταλλαγή</h2>
 <ol><li>Βρίσκεις συλλέκτη που έχει όσα σου λείπουν ή ψάχνει τα διπλά σου. Αν θέλεις, φιλτράρεις με βάση την απόσταση.</li>
 <li>Του στέλνεις πρόταση με τους κωδικούς που δίνεις και ζητάς. Δεν χρειάζεται να είναι ένα προς ένα. Η πρόταση λήγει σε 24 ώρες.</li>
 <li>Μόλις τη δεχτεί, τα αυτοκόλλητα δεσμεύονται, ώστε να μην τα υποσχεθείτε και σε άλλον, και συμφωνείτε με μηνύματα πού και πότε θα βρεθείτε.</li>
 <li>Μετά την ανταλλαγή επιβεβαιώνετε και οι δύο, και οι συλλογές σας ενημερώνονται.</li></ol>
 <h2>Πριν συναντηθείτε</h2>
 <p>Ελέγξτε ξανά τους κωδικούς και την κατάσταση των αυτοκόλλητων, και προτιμήστε δημόσιο χώρο. Στα Euroleague 2026-27 προσέξτε το πρόθεμα: το 250, το S250 και το SR250 είναι τρία διαφορετικά αυτοκόλλητα.</p>
 <p><a href="/albums/euroleague-2026-27/">Λίστα Euroleague 2026-27</a> · <a href="/albums/">Όλα τα άλμπουμ στο Tradio</a></p>`,
      faq: [
        [
          "Πρέπει να συμπληρώσω όλο το άλμπουμ για να ανταλλάξω;",
          "Όχι. Μπορείς να δηλώσεις μόνο διπλά ή μόνο ελλείψεις και να βρεις συλλέκτες που ταιριάζουν.",
        ],
      ],
    },
    en: {
      title: "Swapping duplicate stickers: find who has what you miss",
      description:
        "How sticker swaps work without filling the whole album: declare only duplicates or only missing stickers, see matches and propose a swap on Tradio.",
      body: `<p>You do not need to register the whole album to swap. On Tradio you can declare <strong>only your duplicates</strong> or <strong>only your missing stickers</strong>, with codes and quantities, and nothing is assumed about the rest: no false completion percentage.</p>
 <h2>I only have duplicates</h2>
 <p>Enter your duplicate codes, e.g. "245 x2, S250, 271". Your spares are offered to collectors looking for them, without declaring what you own or miss.</p>
 <h2>I am only missing these</h2>
 <p>Enter only the codes you are hunting. You receive proposals for those only, without being treated as if the rest of the album were complete.</p>
 <h2>Filling the album later</h2>
 <p>Duplicates you declared by hand stay visible with their quantities when you move to a full collection. They are not lost or double-counted.</p>
 <h2>How a swap works</h2>
 <ol><li>Find a collector who has what you miss or needs your duplicates. You can filter by distance.</li>
 <li>Send a proposal with the codes you give and the codes you ask for. It does not have to be one for one. A proposal expires after 24 hours.</li>
 <li>Once it is accepted the stickers are reserved, so neither of you promises them to someone else, and you agree by chat where and when to meet.</li>
 <li>After the swap you both confirm, and both collections update.</li></ol>
 <h2>Before you meet</h2>
 <p>Check the codes and the condition of the stickers again, and prefer a public place. In Euroleague 2026-27 mind the prefix: 250, S250 and SR250 are three different stickers.</p>
 <p><a href="/en/albums/euroleague-2026-27/">Euroleague 2026-27 checklist</a> · <a href="/en/albums/">All albums on Tradio</a></p>`,
      faq: [
        [
          "Do I have to fill the whole album to swap?",
          "No. Declare only duplicates or only missing stickers and match with other collectors.",
        ],
      ],
    },
  },
  {
    slug: "complete-sticker-album",
    el: {
      title:
        "Πώς να συμπληρώσεις άλμπουμ αυτοκόλλητων χωρίς να πετάς λεφτά σε φακελάκια",
      description:
        "Στρατηγική ολοκλήρωσης άλμπουμ: σημείωσε συλλογή, διπλά και ελλείψεις, αντάλλαξε πριν αγοράσεις κι άλλα φακελάκια και κλείσε το άλμπουμ φθηνότερα.",
      body: `<p>Κάθε φακελάκι που ανοίγεις προς το τέλος του άλμπουμ έχει όλο και περισσότερα διπλά. Η φθηνή σειρά είναι: σημείωσε τι έχεις, αντάλλαξε τα διπλά, και αγόρασε κι άλλα φακελάκια μόνο όταν οι ανταλλαγές στερέψουν.</p>
 <h2>1. Σημείωσε τη συλλογή σου</h2>
 <p>Άνοιξε το άλμπουμ στο Tradio και πάτα κάθε αυτοκόλλητο που κολλάς. Τα διπλά μετριούνται με ποσότητα, οι ελλείψεις βγαίνουν αυτόματα.</p>
 <h2>2. Αντάλλαξε πριν αγοράσεις</h2>
 <p>Τα διπλά σου είναι οι ελλείψεις κάποιου άλλου. Δες ποιοι ταιριάζουν και πρότεινε ανταλλαγές: ένα διπλό για μία έλλειψη κλείνει δύο άλμπουμ ταυτόχρονα.</p>
 <h2>3. Κράτα τα σπάνια χωριστά</h2>
 <p>Παραλλαγές όπως τα Extra Rare και Super-Rare δεν χρειάζονται για την ολοκλήρωση. Μην τα κολλάς βιαστικά: για άλλους συλλέκτες αξίζουν πολλές κανονικές ανταλλαγές.</p>
 <p><a href="/albums/">Δες τα άλμπουμ και τις λίστες τους</a> · <a href="/guides/swap-duplicates-missing/">Οδηγός ανταλλαγής διπλών</a></p>`,
      faq: [
        [
          "Πόσα φακελάκια χρειάζονται για να κλείσει ένα άλμπουμ;",
          "Χωρίς ανταλλαγές, πολλά περισσότερα από τα αυτοκόλλητα του άλμπουμ, γιατί τα διπλά αυξάνονται όσο γεμίζει. Με ανταλλαγές διπλών, τα φακελάκια που χρειάζεσαι πέφτουν δραστικά.",
        ],
      ],
    },
    en: {
      title: "How to complete a sticker album without wasting money on packets",
      description:
        "Album completion strategy: track your collection, duplicates and missing stickers, swap before buying more packets, and finish the album for less.",
      body: `<p>Every packet you open near the end of an album holds more duplicates. The cheap order is: track what you own, swap your duplicates, and buy more packets only when swaps dry up.</p>
 <h2>1. Track your collection</h2>
 <p>Open the album on Tradio and tap each sticker you stick in. Duplicates count with quantities and missing stickers derive automatically.</p>
 <h2>2. Swap before you buy</h2>
 <p>Your duplicates are someone else's missing stickers. Check your matches and propose swaps: one duplicate for one missing sticker closes two albums at once.</p>
 <h2>3. Keep rare variants separate</h2>
 <p>Variants such as Extra Rare and Super-Rare are not needed for completion. Do not stick them in hastily: to other collectors they are worth many regular swaps.</p>
 <p><a href="/en/albums/">See the albums and their checklists</a> · <a href="/en/guides/swap-duplicates-missing/">Duplicate swapping guide</a></p>`,
      faq: [
        [
          "How many packets does it take to complete an album?",
          "Without swaps, far more than the album's sticker count, because duplicates pile up as it fills. Swapping duplicates cuts the packets you need sharply.",
        ],
      ],
    },
  },
];

// No <lastmod>: the build date would claim that every page changes on every
// deploy, and search engines stop trusting dates that are not accurate.
const sitemap = [];
// Per-page images are optional: fall back to the shared og-<lang>.png when absent.
// Every referenced image is verified to exist in dist before shipping.
function ogImage(lang, candidate) {
  return candidate && existsSync("dist/" + candidate)
    ? candidate
    : `og-${lang}.png`;
}
function metadata(lang, path, titleText, descriptionText, image) {
  const og = home + ogImage(lang, image);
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
    <meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
    <meta name="theme-color" content="#17102b">
    ${iconLinks}
    <link rel="canonical" href="${url}">
    ${alternates.map((a) => `<link ${a}>`).join("\n    ")}
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Tradio">
    <meta property="og:locale" content="${english ? "en_GB" : "el_GR"}">
    <meta property="og:locale:alternate" content="${english ? "el_GR" : "en_GB"}">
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
const definition = {
  el: "Το Tradio (tradio.gr) είναι δωρεάν εφαρμογή στον browser για συλλέκτες αυτοκόλλητων στην Ελλάδα. Καταγράφεις τα άλμπουμ, τα διπλά και τις ελλείψεις σου, βρίσκεις συλλέκτες που ταιριάζουν και κανονίζεις ανταλλαγές με μηνύματα.",
  en: "Tradio (tradio.gr) is a free browser app for sticker collectors in Greece. Track your albums, duplicates and missing stickers, find collectors who match and arrange swaps by chat.",
};
const organization = (lang) => ({
  "@type": "Organization",
  "@id": home + "#organization",
  name: "Tradio",
  alternateName: "tradio.gr",
  url: home,
  logo: home + "tradio-512.png",
  email: "info@tradio.gr",
  description: definition[lang],
});
const homeSchema = (lang) =>
  json({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": home + "#website",
        name: "Tradio",
        alternateName: "tradio.gr",
        url: home,
        description: definition[lang],
        inLanguage: ["el", "en"],
        publisher: { "@id": home + "#organization" },
      },
      organization(lang),
    ],
  });

// What Tradio is, in plain words, then the owner's story from the home page.
function aboutPage(lang) {
  const el = lang === "el";
  const title = publicLinksCopy[lang].about;
  const list = (items) =>
    `<ul>${items.map((i) => `<li>${i}</li>`).join("")}</ul>`;
  return {
    title,
    seoTitle: el
      ? "Τι είναι το Tradio: ανταλλαγές αυτοκόλλητων στην Ελλάδα"
      : "What is Tradio: sticker swaps in Greece",
    description: definition[lang],
    schema: {
      "@context": "https://schema.org",
      "@graph": [
        breadcrumbs(lang, [[title]]),
        {
          "@type": "AboutPage",
          name: title,
          url: abs(lang, "about/"),
          inLanguage: lang,
          about: { "@id": home + "#organization" },
        },
        organization(lang),
      ],
    },
    body: `<p>${definition[lang]}</p>
 <h2>${el ? "Τι κάνεις στο Tradio" : "What you do on Tradio"}</h2>
 ${list(
   el
     ? [
         "Κρατάς ολόκληρο το άλμπουμ, μόνο τα διπλά ή μόνο τις ελλείψεις σου.",
         "Βλέπεις ποιοι συλλέκτες έχουν όσα σου λείπουν και ποιοι ψάχνουν τα διπλά σου.",
         "Προτείνεις ανταλλαγή και συμφωνείτε με μηνύματα πού και πότε.",
       ]
     : [
         "Keep a full album, only your duplicates or only your missing stickers.",
         "See which collectors have what you miss and who needs your duplicates.",
         "Propose a swap and agree by chat where and when.",
       ],
 )}
 <p><a class="cta" href="${root(lang)}">${labels[lang].track}</a></p>
 <h2>${el ? "Τι είναι δημόσιο" : "What is public"}</h2>
 <p>${
   el
     ? "Οι λίστες των άλμπουμ και οι οδηγοί είναι ανοιχτά σε όλους. Οι συλλέκτες και οι συλλογές τους δεν εμφανίζονται σε επισκέπτες ούτε σε μηχανές αναζήτησης."
     : "Album checklists and guides are open to everyone. Collectors and their collections are not shown to visitors or search engines."
 }</p>
 <p><a href="${root(lang)}albums/">${labels[lang].albums}</a></p>
 ${guideNav(lang)}
 <h2>${el ? "Η ιστορία μας" : "Our story"}</h2>
 ${appCopy[lang].aboutBody.map((p) => `<p>${escape(p)}</p>`).join("")}
 <h2>${el ? "Επικοινωνία" : "Contact"}</h2>
 <p><a href="mailto:info@tradio.gr">info@tradio.gr</a></p>`,
  };
}

if (!template.includes("<noscript>")) throw Error("Missing Expo fallback");
for (const [lang, [title, description]] of Object.entries(pages)) {
  const prefix = root(lang);
  const l = labels[lang];
  const other = lang === "el" ? "en" : "el";
  function write(path, html) {
    const dir = "dist" + prefix + path;
    mkdirSync(dir, { recursive: true });
    writeFileSync(dir + "index.html", html);
  }
  function publish(path, page) {
    const { title, seoTitle, description, body, schema: ld, image } = page;
    write(
      path,
      `<!doctype html>
<html lang="${lang}">
<head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${metadata(lang, path, (seoTitle ?? title) + " | Tradio", description, image)}
${ld ? `<script type="application/ld+json">${json(ld)}</script>` : ""}
${styles}</head>
<body><header><a class="back" href="${prefix}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>${content[lang].back}</a><a href="${prefix}">Tradio</a><nav><a href="${prefix}albums/">${l.albums}</a><a href="${prefix}guides/">${l.guides}</a><a href="${root(other)}${path}" hreflang="${other}">${other === "en" ? "English" : "Ελληνικά"}</a></nav></header>
<script defer src="/public-back.js"></script>
<main><h1>${escape(title)}</h1>${body}</main>
<footer><p>${l.disclaimer}</p><p><a href="${prefix}albums/">${l.albums}</a> · <a href="${prefix}guides/">${l.guides}</a> · <a href="${prefix}about/">${publicLinksCopy[lang].about}</a> · <a href="${prefix}terms/">${escape(legalCopy[lang].terms.title)}</a> · <a href="${prefix}privacy/">${escape(legalCopy[lang].privacy.title)}</a></p></footer>
</body></html>`,
    );
  }
  publish("about/", aboutPage(lang));
  const links = [
    `<a href="${prefix}about/">${publicLinksCopy[lang].about}</a>`,
  ];
  for (const key of ["terms", "privacy"]) {
    const doc = legalPage(lang, key);
    publish(key + "/", doc);
    links.push(`<a href="${prefix}${key}/">${escape(doc.title)}</a>`);
  }
  const items = albums.map((album) => {
    const path = `albums/${album.id}/`;
    const page = albumPage(lang, album);
    publish(path, { ...page, image: `og-${album.id}-${lang}.png` });
    if (album.status === "live") {
      for (const section of album.sections)
        if (album.stickers.some((s) => s.section === section.key))
          publish(
            `${path}${sectionSlug(section)}/`,
            sectionPage(lang, album, section),
          );
      album.stickers.forEach((sticker, index) =>
        publish(
          `${path}stickers/${codeSlug(album, sticker.code)}/`,
          stickerPage(lang, album, sticker, index),
        ),
      );
    }
    return `<li><a href="${prefix}${path}">${escape(page.title)}</a> (${countLabel(lang, album)})</li>`;
  });
  publish("albums/", {
    title: l.albums,
    seoTitle:
      lang === "el"
        ? "Άλμπουμ αυτοκόλλητων: λίστες, διπλά και ανταλλαγές"
        : "Sticker albums: checklists, duplicates and swaps",
    description:
      lang === "el"
        ? `Άλμπουμ αυτοκόλλητων στο Tradio: ${albums.map((a) => a.title[lang]).join(", ")}. Πλήρεις λίστες με κωδικούς, ελλείψεις, διπλά και ανταλλαγές συλλεκτών.`
        : `Sticker albums on Tradio: ${albums.map((a) => a.title[lang]).join(", ")}. Full checklists with codes, missing stickers, duplicates and collector swaps.`,
    schema: {
      "@context": "https://schema.org",
      "@graph": [
        breadcrumbs(lang, [[l.albums]]),
        itemList(
          l.albums,
          albums.map((a) => [a.title[lang], abs(lang, `albums/${a.id}/`)]),
        ),
      ],
    },
    body: `<p>${
      lang === "el"
        ? "Διάλεξε άλμπουμ για την πλήρη λίστα αυτοκόλλητων, σημείωσε τι έχεις, τι σου λείπει και τα διπλά σου, και αντάλλαξε με άλλους συλλέκτες."
        : "Pick an album for its full sticker checklist, mark what you own, what you miss and your duplicates, and swap with other collectors."
    }</p><ul>${items.join("")}</ul><p>${l.disclaimer}</p>`,
  });
  const guideItems = guides.map((g) => {
    const copy = g[lang];
    publish(`guides/${g.slug}/`, {
      title: copy.title,
      seoTitle: copy.title,
      description: copy.description,
      schema: {
        "@context": "https://schema.org",
        "@graph": [
          breadcrumbs(lang, [[l.guides, abs(lang, "guides/")], [copy.title]]),
          faqSchema(copy.faq),
        ],
      },
      body:
        copy.body +
        `<h2>${l.faq}</h2>${copy.faq.map(([q, a]) => `<h3>${escape(q)}</h3><p>${escape(a)}</p>`).join("")}<p><a class="cta" href="${prefix}">${l.track}</a></p>`,
    });
    return `<li><a href="${prefix}guides/${g.slug}/">${escape(copy.title)}</a></li>`;
  });
  publish("guides/", {
    title: l.guides,
    seoTitle: l.guides,
    description:
      lang === "el"
        ? "Οδηγοί συλλεκτών Tradio: Extra Rare και Super-Rare αυτοκόλλητα, ανταλλαγή διπλών και ελλείψεων, ολοκλήρωση άλμπουμ με λιγότερα φακελάκια."
        : "Tradio collector guides: Extra Rare and Super-Rare stickers, swapping duplicates and missing stickers, completing an album with fewer packets.",
    schema: {
      "@context": "https://schema.org",
      "@graph": [
        breadcrumbs(lang, [[l.guides]]),
        itemList(
          l.guides,
          guides.map((g) => [g[lang].title, abs(lang, `guides/${g.slug}/`)]),
        ),
      ],
    },
    body: `<ul>${guideItems.join("")}</ul>`,
  });
  const fallback = `<noscript><main><h1>${escape(title)}</h1>
 <p>${escape(description)} ${l.js}</p><h2>${l.albums}</h2>
 <ul>${items.join("")}</ul><h2>${l.guides}</h2><ul>${guideItems.join("")}</ul>${links.join(" · ")}</main></noscript>`;
  const head = `${metadata(lang, "", title, description)}
 <script type="application/ld+json">${homeSchema(lang)}</script>
 <noscript>${styles}<style>body{overflow:auto}#root{display:none}</style></noscript>`;
  write(
    "",
    template
      .replace('<html lang="en">', '<html lang="' + lang + '">')
      .replace(/<noscript>.*?<\/noscript>/s, () => fallback)
      .replace("<title>Tradio</title>", () => head),
  );
}

// Static 404: purple, noindex, links back into the crawlable site.
// Cloudflare Workers static assets serve /404.html for unknown paths when
// assets.not_found_handling is "404-page" (wrangler.jsonc).
writeFileSync(
  "dist/404.html",
  `<!doctype html>
<html lang="el">
<head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Η σελίδα δεν βρέθηκε | Tradio</title>
<meta name="robots" content="noindex,follow">
<meta name="theme-color" content="#17102b">
${iconLinks}
${styles}</head>
<body><header><a href="/">Tradio</a></header>
<main><h1>Η σελίδα δεν βρέθηκε</h1>
<p>Η διεύθυνση άλλαξε ή δεν υπάρχει. Δες τα <a href="/albums/">άλμπουμ αυτοκόλλητων</a> και τους <a href="/guides/">οδηγούς συλλεκτών</a>, ή γύρνα στην <a href="/">αρχική του Tradio</a>.</p>
<p lang="en">Page not found. See the <a href="/en/albums/">sticker albums</a> or go to the <a href="/en/">Tradio home page</a>.</p>
</main></body></html>
`,
);

writeFileSync(
  "dist/sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemap.join("\n")}
</urlset>
`,
);

// Dist guard: every sitemap URL must exist as a page, and the export must
// stay far below the host file limit. Cloudflare Workers static assets
// allow 20,000 files per version on the Free plan (25 MiB per file), so
// the guard trips at 12,000: sticker pages for the current catalogue use
// roughly a fifth of the allowance, and a runaway export fails the build
// instead of breaking the deploy.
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
    3 + // about, terms, privacy
    1 + // albums index
    1 +
    guides.length + // guides index + guides
    albums.reduce(
      (sum, album) =>
        sum +
        1 +
        (album.status === "live"
          ? album.sections.filter((section) =>
              album.stickers.some((s) => s.section === section.key),
            ).length + album.stickers.length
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
if (dist.total > 12000)
  throw Error(
    `dist has ${dist.total} files; the guard limit is 12000 (Cloudflare Free allows 20000)`,
  );
console.log(
  `seo: ${sitemap.length} pages, dist ${dist.total} files (${dist.html} HTML)`,
);

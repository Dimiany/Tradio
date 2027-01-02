import {
  albumTitle,
  displayCode,
  summarizeAlbum,
  type Album,
  type CollectionMode,
  type Stock,
} from "./domain";
import type { Language } from "./copy";

const words = {
  en: {
    invite: "See my duplicates on Tradio!",
    inviteMissing: "Help me find the stickers I need on Tradio!",
    progress: "Progress",
    missing: "Missing",
    duplicates: "Duplicates to swap",
    codes: (n: number) => (n === 1 ? "1 code" : `${n} codes`),
    spareCopies: (n: number) =>
      n === 1 ? "1 spare copy" : `${n} spare copies`,
    none: "none",
    complete: "Album complete",
    duplicatesOnly: "Duplicates only",
    missingOnly: "Only these are missing",
  },
  el: {
    invite: "Δες τα διπλά μου στο Tradio!",
    inviteMissing: "Βοήθησέ με να βρω όσα μου λείπουν στο Tradio!",
    progress: "Πρόοδος",
    missing: "Μου λείπουν",
    duplicates: "Διπλά για ανταλλαγή",
    codes: (n: number) => (n === 1 ? "1 κωδικός" : `${n} κωδικοί`),
    spareCopies: (n: number) =>
      n === 1 ? "1 διπλό αντίτυπο" : `${n} διπλά αντίτυπα`,
    none: "κανένα",
    complete: "Πλήρες άλμπουμ",
    duplicatesOnly: "Μόνο διπλά",
    missingOnly: "Μου λείπουν μόνο αυτά",
  },
};

/** Public album page, the same address the SEO pages are published at. */
export function albumUrl(album: Album, lang: Language) {
  return `https://tradio.gr${lang === "en" ? "/en" : ""}/albums/${album.id}/`;
}

/**
 * The shareable list as plain text, ready to paste into any chat: an invitation,
 * the album link, then the duplicates with their spare copies and the missing
 * stickers. Rare and Super-Rare variants stay out of it (owner, 2 January 2027).
 */
export function shareList(
  album: Album,
  stock: Stock,
  lang: Language,
  url: string = albumUrl(album, lang),
  mode: CollectionMode = "full",
  missingCodes: readonly string[] = [],
) {
  const w = words[lang];
  const spares = (code: string) => Math.max(0, (stock[code] ?? 0) - 1);
  const list = (codes: readonly string[]) =>
    codes.length ? codes.map((c) => displayCode(album, c)).join(", ") : w.none;
  const duplicates = album.baseCodes.filter((c) => spares(c) > 0);
  const copies = duplicates.reduce((sum, c) => sum + spares(c), 0);
  const counts = `${w.codes(duplicates.length)}, ${w.spareCopies(copies)}`;
  const duplicateList = duplicates.length
    ? duplicates.map((c) => `${displayCode(album, c)} ×${spares(c)}`).join(", ")
    : w.none;
  const head = [
    mode === "missing" ? w.inviteMissing : w.invite,
    url,
    `Tradio · ${albumTitle(album, lang)}`,
  ];
  if (mode === "duplicates")
    return [...head, `${w.duplicatesOnly} (${counts}): ${duplicateList}`].join(
      "\n",
    );
  if (mode === "missing") {
    const needed = album.baseCodes.filter((c) => missingCodes.includes(c));
    return [
      ...head,
      `${w.missingOnly} (${needed.length}): ${list(needed)}`,
    ].join("\n");
  }
  const { base, percent, complete } = summarizeAlbum(album, stock);
  const missing = album.baseCodes.filter((c) => !stock[c]);
  return [
    ...head,
    `${w.progress}: ${base.owned}/${base.total} (${percent}%)${complete ? ` · ${w.complete}` : ""}`,
    `${w.duplicates} (${counts}): ${duplicateList}`,
    `${w.missing} (${missing.length}): ${list(missing)}`,
  ].join("\n");
}

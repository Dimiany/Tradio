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
    progress: "Progress",
    missing: "Missing",
    extraRare: "Extra missing · rare",
    extraSuperRare: "Extra missing · super rare",
    extraMissing: "Extra missing",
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
    progress: "Πρόοδος",
    missing: "Μου λείπουν",
    extraRare: "Έξτρα που λείπουν · rare",
    extraSuperRare: "Έξτρα που λείπουν · super rare",
    extraMissing: "Έξτρα που λείπουν",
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

const rarity = (album: Album, code: string) => {
  const name = album.sticker(code)?.name ?? "";
  if (/super rare/i.test(name)) return "superRare";
  if (/rare/i.test(name)) return "rare";
  return "other";
};

/**
 * The shareable missing/duplicates list as plain text, ready to paste into
 * any chat. Missing base stickers, missing Extra variants split by rarity
 * and duplicates with their spare-copy counts stay separate, matching the
 * counts model; the album URL closes the list.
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
  const summary = summarizeAlbum(album, stock);
  const missing = album.baseCodes.filter((c) => !stock[c]);
  const extraMissing = album.extraCodes.filter((c) => !stock[c]);
  const duplicates = album.codes.filter((c) => (stock[c] ?? 0) > 1);
  if (mode !== "full") {
    const list = (codes: readonly string[]) =>
      codes.length
        ? codes.map((c) => displayCode(album, c)).join(", ")
        : w.none;
    const duplicateList = duplicates.length
      ? duplicates
          .map((c) => `${displayCode(album, c)} ×${(stock[c] ?? 1) - 1}`)
          .join(", ")
      : w.none;
    return [
      `Tradio · ${albumTitle(album, lang)}`,
      mode === "duplicates"
        ? `${w.duplicatesOnly} (${w.codes(summary.duplicateCodes)}, ${w.spareCopies(summary.spareCopies)}): ${duplicateList}`
        : `${w.missingOnly} (${missingCodes.length}): ${list(
            album.codes.filter((code) => missingCodes.includes(code)),
          )}`,
      url,
    ].join("\n");
  }
  const extraTag = lang === "el" ? "Έξτρα" : "Extra";
  const progress = summary.extra.total
    ? `${summary.base.owned}/${summary.base.total} + ${summary.extra.owned}/${summary.extra.total} ${extraTag}`
    : `${summary.base.owned}/${summary.base.total}`;
  // Extra variants share by their printed S/SR codes, never 469-508.
  const list = (codes: readonly string[]) =>
    codes.length ? codes.map((c) => displayCode(album, c)).join(", ") : w.none;
  const lines = [
    `Tradio · ${albumTitle(album, lang)}`,
    `${w.progress}: ${progress} (${summary.percent}%)${summary.complete ? ` · ${w.complete}` : ""}`,
    `${w.missing} (${missing.length}): ${list(missing)}`,
  ];
  if (summary.extra.total) {
    const rare = extraMissing.filter((c) => rarity(album, c) === "rare");
    const superRare = extraMissing.filter(
      (c) => rarity(album, c) === "superRare",
    );
    const other = extraMissing.filter((c) => rarity(album, c) === "other");
    if (rare.length || superRare.length) {
      lines.push(`${w.extraRare} (${rare.length}): ${list(rare)}`);
      lines.push(
        `${w.extraSuperRare} (${superRare.length}): ${list(superRare)}`,
      );
    }
    if (other.length)
      lines.push(`${w.extraMissing} (${other.length}): ${list(other)}`);
    if (!extraMissing.length) lines.push(`${w.extraMissing} (0): ${w.none}`);
  }
  lines.push(
    `${w.duplicates} (${w.codes(summary.duplicateCodes)}, ${w.spareCopies(summary.spareCopies)}): ${
      duplicates.length
        ? duplicates
            .map((c) => `${displayCode(album, c)} ×${(stock[c] ?? 1) - 1}`)
            .join(", ")
        : w.none
    }`,
    url,
  );
  return lines.join("\n");
}

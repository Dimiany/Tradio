import { albums, findAlbum, type Album } from "./catalogue";

export {
  albums,
  albumTitle,
  completionLabel,
  completionPercent,
  shelf,
  findAlbum,
  defaultAlbum,
  catalogue,
  upcoming,
} from "./catalogue";
export type { Album, Section, Sticker, Kind } from "./catalogue";
export type Stock = Readonly<Record<string, number>>;
export type Library = Readonly<Record<string, Stock>>;

export function decode(raw: string | null): Library {
  if (raw === null) return {};
  const obj: unknown = JSON.parse(raw);
  if (!obj || typeof obj !== "object" || Array.isArray(obj))
    throw Error("Invalid library");
  for (const [id, stock] of Object.entries(obj)) {
    // Unknown editions are rejected: a client must ship an album before the
    // database can send it.
    const album = findAlbum(id);
    if (!album || !stock || typeof stock !== "object" || Array.isArray(stock))
      throw Error("Invalid album");
    for (const [code, n] of Object.entries(stock)) {
      if (
        !album.sticker(code) ||
        typeof n !== "number" ||
        !Number.isSafeInteger(n) ||
        n < 1
      )
        throw Error("Invalid quantity or code");
    }
  }
  return obj as Library;
}

export function change(
  album: Album,
  stock: Stock,
  codes: string[],
  delta: 1 | -1,
): Stock {
  const next = { ...stock };
  const known = new Set<string>(album.codes);
  for (const code of codes) {
    if (!known.has(code)) throw Error("Unknown sticker");
    const qty = (next[code] ?? 0) + delta;
    if (!Number.isSafeInteger(qty) || qty < 0) throw Error("Invalid quantity");
    if (qty) next[code] = qty;
    else delete next[code];
  }
  return next;
}

export function summarize(stock: Stock) {
  const values = Object.values(stock);
  return {
    owned: values.length,
    spares: values.reduce((sum, n) => sum + n - 1, 0),
  };
}

type Holds = { reserved?: Stock; incoming?: ReadonlySet<string> };

export function reciprocal(a: Stock, b: Stock, aHolds?: Holds, bHolds?: Holds) {
  const offer = (from: Stock, to: Stock, giver?: Holds, receiver?: Holds) =>
    Object.keys(from).filter(
      (code) =>
        (from[code] ?? 0) - (giver?.reserved?.[code] ?? 0) > 1 &&
        !to[code] &&
        !receiver?.incoming?.has(code),
    );
  const give = offer(a, b, aHolds, bHolds),
    receive = offer(b, a, bHolds, aHolds);
  return { give, receive, pairs: Math.min(give.length, receive.length) };
}

const greekToLatin: Record<string, string> = {
  α: "a",
  β: "v",
  γ: "g",
  δ: "d",
  ε: "e",
  ζ: "z",
  η: "i",
  θ: "th",
  ι: "i",
  κ: "k",
  λ: "l",
  μ: "m",
  ν: "n",
  ξ: "x",
  ο: "o",
  π: "p",
  ρ: "r",
  σ: "s",
  ς: "s",
  τ: "t",
  υ: "y",
  φ: "f",
  χ: "ch",
  ψ: "ps",
  ω: "o",
};
// Latin letters that NFD does not decompose into base letter + accent.
const latinLetters: Record<string, string> = {
  đ: "d",
  ł: "l",
  ø: "o",
  ı: "i",
  ß: "ss",
  æ: "ae",
  ð: "d",
  þ: "th",
  œ: "oe",
};
const latinLetterPattern = /[đłøıßæðþœ]/g;

/**
 * Accent-insensitive folding with Greek transliterated to Latin. Used for
 * printed codes, where no phonetic guessing may happen ("A1", "MEX 3").
 */
export function foldPlain(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(latinLetterPattern, (c) => latinLetters[c] ?? c)
    .replace(/ου/g, "ou")
    .split("")
    .map((c) => greekToLatin[c] ?? c)
    .join("")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Name search folding: foldPlain plus Greeklish spelling variants, so that
 * "Γκραντ", "Grant" and "Gkrant" meet, as do "Olympiakos" and "Olimpiakos".
 * The rules apply to the whole word and are deliberately approximate: use it
 * only for names, teams and sections, never for codes or exact matches (see
 * `searchMatcher`, which also limits where the fuzzy form may match).
 */
export function foldSearch(value: string) {
  return foldPlain(value)
    .replace(/ch/g, "h")
    .replace(/y/g, "i")
    .replace(/mp|mb/g, "b")
    .replace(/nt|nd/g, "d")
    .replace(/gk|gg/g, "g")
    .replace(/ts/g, "c")
    .replace(/c/g, "k")
    .replace(/dj/g, "d");
}

/** Shortest query (after plain folding) that may use the fuzzy rules. */
export const fuzzyMinLength = 4;

/**
 * Album search predicate, or null for an empty query. A sticker matches when
 * the plain-folded query is inside any field (codes included), as before, or,
 * for queries of at least `fuzzyMinLength` characters, when the fuzzy-folded
 * query starts a word of a name field. Codes are never matched fuzzily and the
 * fuzzy form never matches in the middle of a word, which keeps short queries
 * such as "ant" or "ts" from matching most of the album.
 */
export function searchMatcher(query: string) {
  const plain = foldPlain(query);
  if (!plain) return null;
  const fuzzy = plain.length >= fuzzyMinLength ? ` ${foldSearch(query)}` : null;
  return (codes: readonly string[], names: readonly string[]) =>
    codes.some((v) => foldPlain(v).includes(plain)) ||
    names.some(
      (v) =>
        foldPlain(v).includes(plain) ||
        (fuzzy !== null && ` ${foldSearch(v)}`.includes(fuzzy)),
    );
}

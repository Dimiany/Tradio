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
/** Accent-insensitive, Greek/Greeklish-insensitive search folding. */
export function foldSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split("")
    .map((c) => greekToLatin[c] ?? c)
    .join("")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

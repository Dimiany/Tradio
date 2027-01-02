import { albums, extraVariant, findAlbum, type Album } from "./catalogue";

export {
  albums,
  albumTitle,
  completionLabel,
  completionPercent,
  summarizeAlbum,
  shelf,
  findAlbum,
  defaultAlbum,
  catalogue,
  upcoming,
  displayCode,
  extraVariant,
  extraCodeForPrinted,
  toonStarGroups,
} from "./catalogue";
export type {
  Album,
  AlbumSummary,
  Section,
  Sticker,
  Kind,
  ExtraVariant,
  ToonStarGroup,
} from "./catalogue";
export type Stock = Readonly<Record<string, number>>;
export type Library = Readonly<Record<string, Stock>>;
/**
 * How an album is tracked. "full" is the classic album: unlisted codes are
 * missing and quantity-1 is spares. "duplicates" means the collector only
 * listed spares (quantity-1 per code) and the rest is unknown, never missing.
 * "missing" means only the listed codes are needed; the rest is unknown,
 * never owned and never a duplicate.
 */
export type CollectionMode = "full" | "duplicates" | "missing";
export type CollectionModes = Readonly<Record<string, CollectionMode>>;
export type MissingLibrary = Readonly<Record<string, readonly string[]>>;
export const collectionMode = (
  modes: CollectionModes,
  albumId: string,
): CollectionMode => modes[albumId] ?? "full";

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

export function decodeModes(raw: string | null): CollectionModes {
  if (raw === null) return {};
  const obj: unknown = JSON.parse(raw);
  if (!obj || typeof obj !== "object" || Array.isArray(obj))
    throw Error("Invalid collection modes");
  for (const [id, mode] of Object.entries(obj)) {
    if (!findAlbum(id) || (mode !== "duplicates" && mode !== "missing"))
      throw Error("Invalid collection mode");
  }
  return obj as CollectionModes;
}

export function decodeMissing(raw: string | null): MissingLibrary {
  if (raw === null) return {};
  const obj: unknown = JSON.parse(raw);
  if (!obj || typeof obj !== "object" || Array.isArray(obj))
    throw Error("Invalid missing list");
  for (const [id, codes] of Object.entries(obj)) {
    const album = findAlbum(id);
    if (
      !album ||
      !Array.isArray(codes) ||
      codes.some((code) => typeof code !== "string" || !album.sticker(code)) ||
      new Set(codes).size !== codes.length
    )
      throw Error("Invalid missing list");
  }
  return obj as MissingLibrary;
}

/** Spare copies a duplicates-only (or full) stock offers, code by code. */
export function spareQuantities(stock: Stock): Record<string, number> {
  const result: Record<string, number> = {};
  for (const [code, quantity] of Object.entries(stock))
    if (quantity > 1) result[code] = quantity - 1;
  return result;
}

/**
 * Stock for a duplicates-only list. Each listed code keeps one implicit
 * album copy plus the spare copies, so existing spare/match/trade logic
 * (quantity-1) keeps working; unlisted codes stay unknown.
 */
export function stockFromDuplicates(
  album: Album,
  stock: Stock,
  spares: Readonly<Record<string, number>>,
): Stock {
  const next: Record<string, number> = {};
  // Preserve a previously tracked full collection hidden behind the mode:
  // owned-only copies survive a round trip back to "full".
  for (const [code, quantity] of Object.entries(stock))
    if (quantity === 1) next[code] = 1;
  for (const [code, quantity] of Object.entries(spares)) {
    if (!album.sticker(code) || !Number.isSafeInteger(quantity) || quantity < 1)
      throw Error("Invalid duplicate quantity");
    next[code] = quantity + 1;
  }
  return next;
}

/**
 * Saves the duplicates list. An album being filled stays a full album: a
 * listed code gets its spares on top of the album copy, and a code taken off
 * the list keeps that copy. Otherwise the album becomes a duplicates-only list.
 */
export function saveDuplicates(
  album: Album,
  stock: Stock,
  mode: CollectionMode,
  spares: Readonly<Record<string, number>>,
): { mode: CollectionMode; stock: Stock } {
  if (mode !== "full" || !Object.keys(stock).length)
    return {
      mode: "duplicates",
      stock: stockFromDuplicates(album, stock, spares),
    };
  const single = Object.fromEntries(
    Object.keys(stock).map((code) => [code, 1]),
  );
  return { mode, stock: stockFromDuplicates(album, single, spares) };
}

/**
 * Explicit merge into a full album. Duplicates-only codes become owned plus
 * spares and everything else becomes missing. Missing-only codes stay
 * missing and everything else becomes owned once; listed spares from a
 * previous duplicates list are kept. Callers must confirm this assumption.
 */
export function mergeToFull(
  album: Album,
  stock: Stock,
  missing: readonly string[],
  mode: CollectionMode,
): Stock {
  if (mode === "full") return stock;
  if (mode === "duplicates") return { ...stock };
  const needed = new Set(missing);
  const next: Record<string, number> = {};
  for (const code of album.codes) {
    const quantity = stock[code] ?? 0;
    if (needed.has(code)) {
      if (quantity > 1) next[code] = quantity;
    } else next[code] = Math.max(1, quantity);
  }
  return next;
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

export type Collection = {
  library: Library;
  modes: CollectionModes;
  missing: MissingLibrary;
};

/**
 * The collector has every sticker except the listed ones, so the album becomes
 * full. S and SR Extra are not needed for a full album: they stay as recorded.
 */
export function haveTheRest(
  album: Album,
  stock: Stock,
  missing: readonly string[],
): Stock {
  const needed = new Set(missing);
  const next: Record<string, number> = {};
  for (const code of album.codes) {
    const n = stock[code] ?? 0;
    const quantity = needed.has(code)
      ? n > 1
        ? n
        : 0
      : extraVariant(album, code)
        ? n
        : Math.max(1, n);
    if (quantity) next[code] = quantity;
  }
  return next;
}

/** The first entry in an album: nothing recorded and no list declared yet. */
export function isFirstEntry(album: Album, collection: Collection) {
  return (
    collectionMode(collection.modes, album.id) === "full" &&
    !Object.keys(collection.library[album.id] ?? {}).length &&
    !collection.missing[album.id]?.length
  );
}

/**
 * Whether everything the collector has not recorded counts as missing. "rest"
 * keeps a full album; "only" keeps just what is recorded and leaves the rest
 * unknown. Asked once, at the first entry.
 */
export type FirstAnswer = "rest" | "only";

/**
 * One tap on a tile, +1 or minus, applied to a given collection. Plus always
 * means "I have one more": the first copy goes in the album, the next are
 * spares, and a code on the missing list leaves it. In a missing list, taking
 * the only copy back lists the code again. The first entry needs an answer
 * (see FirstAnswer). How the rest is tracked never changes from a tap. Applied
 * to the latest state, so taps queued during a save add up.
 */
export function adjustCollection(
  album: Album,
  collection: Collection,
  items: readonly string[],
  delta: 1 | -1,
  answer?: FirstAnswer,
): Collection {
  const first = delta > 0 && isFirstEntry(album, collection);
  if (first && !answer) throw Error("Needs an answer");
  const modes: CollectionModes =
    first && answer === "only"
      ? { ...collection.modes, [album.id]: "duplicates" }
      : collection.modes;
  const mode = collectionMode(modes, album.id);
  const declared = collection.missing[album.id] ?? [];
  const needed = new Set(declared);
  let stock = collection.library[album.id] ?? {};
  for (const code of items) {
    const only = delta < 0 && stock[code] === 1;
    // A list may still hold one copy of a code declared missing later: the tap
    // confirms that copy.
    const confirms = delta > 0 && mode !== "full" && needed.has(code);
    if (!confirms || !stock[code]) stock = change(album, stock, [code], delta);
    if (delta > 0) needed.delete(code);
    else if (only && mode === "missing") needed.add(code);
  }
  return {
    library: { ...collection.library, [album.id]: stock },
    modes,
    missing:
      needed.size === declared.length && declared.every((x) => needed.has(x))
        ? collection.missing
        : {
            ...collection.missing,
            [album.id]: album.codes.filter((code) => needed.has(code)),
          },
  };
}

/**
 * Transition from a simple list to filling the full album by adding copies.
 * Previously entered duplicates keep their exact spare quantities (adding
 * the same code adds exactly one more copy, never double-counts the list),
 * missing-only codes stay missing until added, and other missing codes and
 * spares are preserved. Reconciling an already-full album is a no-op merge.
 */
export function fillAlbum(
  album: Album,
  stock: Stock,
  missing: readonly string[],
  mode: CollectionMode,
  codes: string[],
): Stock {
  return change(album, mergeToFull(album, stock, missing, mode), codes, 1);
}

export function summarize(stock: Stock) {
  const values = Object.values(stock);
  return {
    owned: values.length,
    spares: values.reduce((sum, n) => sum + n - 1, 0),
  };
}

type Holds = { reserved?: Stock; incoming?: ReadonlySet<string> };

export type CollectionSide = {
  stock: Stock;
  mode?: CollectionMode;
  missing?: readonly string[];
  reserved?: Stock;
  incoming?: ReadonlySet<string>;
};

/** Does this side actually need `code`, without inventing unknown state? */
export function needsCode(side: CollectionSide, code: string): boolean {
  const mode = side.mode ?? "full";
  if (mode !== "full")
    return (side.stock[code] ?? 0) <= 1 && (side.missing ?? []).includes(code);
  return !side.stock[code];
}

export function reciprocal(
  a: Stock,
  b: Stock,
  aHolds?: Holds,
  bHolds?: Holds,
  aSide?: Omit<CollectionSide, "stock" | "reserved" | "incoming">,
  bSide?: Omit<CollectionSide, "stock" | "reserved" | "incoming">,
) {
  const offer = (
    from: Stock,
    to: Stock,
    giver?: Holds,
    receiver?: Holds,
    toSide?: typeof bSide,
  ) =>
    Object.keys(from).filter(
      (code) =>
        (from[code] ?? 0) - (giver?.reserved?.[code] ?? 0) > 1 &&
        needsCode({ stock: to, ...toSide }, code) &&
        !receiver?.incoming?.has(code),
    );
  const give = offer(a, b, aHolds, bHolds, bSide),
    receive = offer(b, a, bHolds, aHolds, aSide);
  return {
    give,
    receive,
    pairs:
      give.length && receive.length
        ? Math.min(give.length, receive.length)
        : give.length + receive.length,
  };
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
  return (
    foldPlain(value)
      .replace(/ch/g, "h")
      .replace(/y/g, "i")
      .replace(/mp|mb/g, "b")
      .replace(/nt|nd/g, "d")
      .replace(/gk|gg/g, "g")
      .replace(/ts/g, "c")
      .replace(/c/g, "k")
      .replace(/dj/g, "d")
      // ου is "ou" in print but often "u" in Greeklish (Σλούκας / Slukas),
      // and φ is "f" in print but "v" in many Latin spellings (Βεζένκοφ /
      // Vezenkov). Folding both spellings together lets them meet.
      .replace(/ou/g, "u")
      .replace(/ph/g, "f")
      .replace(/f/g, "v")
      // Greek spells foreign doubles single (Μέσι / Messi, Γκάλο / Gallo).
      .replace(/([a-z])\1+/g, "$1")
  );
}

/** Shortest query (after plain folding) that may use the fuzzy rules. */
export const fuzzyMinLength = 4;

/**
 * Ranked album search, or null for an empty query. Every query token must
 * match (token-AND, so "Sloukas Kostas" and "Kostas Sloukas" both work):
 * a token matches plainly inside a name/team/section field, as a whole part
 * of a printed code ("MEX 3" never matches "MEX 13"), or, for tokens of at
 * least `fuzzyMinLength` characters, when its Greeklish-folded form starts
 * a word of a name field. Codes are never matched fuzzily and the fuzzy
 * form never matches in the middle of a word, which keeps short queries
 * such as "ant" or "ts" from matching most of the album.
 *
 * The score ranks exact code first, then code, name word-prefix, name
 * substring, secondary fields and fuzzy matches last; lower is better and
 * null means no match. `names[0]` is the sticker name, the rest are team
 * and section titles.
 */
export function searchScorer(query: string) {
  const plain = foldPlain(query);
  if (!plain) return null;
  const tokens = plain.split(" ");
  const fuzzyTokens = tokens.map((token) =>
    token.length >= fuzzyMinLength ? foldSearch(token) : null,
  );
  const compact = plain.replace(/ /g, "");
  return (
    codes: readonly string[],
    names: readonly string[],
  ): number | null => {
    const foldedCodes = codes.map(foldPlain);
    if (foldedCodes.some((c) => c === plain || c.replace(/ /g, "") === compact))
      return 0;
    const foldedNames = names.map(foldPlain);
    const fuzzyNames = names.map(foldSearch);
    let score = 0;
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i] as string;
      const fuzzy = fuzzyTokens[i];
      let best: number | null = null;
      const consider = (tier: number) => {
        if (best === null || tier < best) best = tier;
      };
      for (const code of foldedCodes) {
        if (code === token || code.split(" ").includes(token)) consider(10);
        else if (tokens.length === 1 && code.includes(token)) consider(12);
        else if (code.startsWith(token)) consider(14);
      }
      foldedNames.forEach((field, index) => {
        if (!field) return;
        const primary = index === 0;
        if (` ${field}`.includes(` ${token}`)) consider(primary ? 20 : 40);
        else if (field.includes(token)) consider(primary ? 30 : 50);
        else if (
          fuzzy !== null &&
          ` ${fuzzyNames[index]}`.includes(` ${fuzzy}`)
        )
          consider(primary ? 60 : 70);
      });
      if (best === null) return null;
      score += best;
    }
    return score;
  };
}

/** Boolean form of `searchScorer`, or null for an empty query. */
export function searchMatcher(query: string) {
  const scorer = searchScorer(query);
  if (!scorer) return null;
  return (codes: readonly string[], names: readonly string[]) =>
    scorer(codes, names) !== null;
}

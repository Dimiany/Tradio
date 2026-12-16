export const albums = [
  {
    id: "hoops-demo",
    // Display name only. The ID and the 427 codes stay synthetic until the real
    // checklist and its provenance are recorded (AGENTS.md).
    en: "Euroleague",
    el: "Euroleague",
    season: "2026–2027 Collection",
    codes: Array.from({ length: 427 }, (_, i) => String(i + 1)),
  },
  {
    id: "special-demo",
    en: "Special edition",
    el: "Ειδική έκδοση",
    season: "2026",
    codes: ["001", "1", "A1", "A2", "B1", "B2", "C1", "C2"],
  },
] as const;

export type Album = (typeof albums)[number];
export type Stock = Readonly<Record<string, number>>;
export type Library = Readonly<Partial<Record<Album["id"], Stock>>>;

export function decode(raw: string | null): Library {
  if (raw === null) return {};
  const obj: unknown = JSON.parse(raw);
  if (!obj || typeof obj !== "object" || Array.isArray(obj))
    throw Error("Invalid library");
  for (const [id, stock] of Object.entries(obj)) {
    const album = albums.find((a) => a.id === id);
    if (!album || !stock || typeof stock !== "object" || Array.isArray(stock))
      throw Error("Invalid album");
    for (const [code, n] of Object.entries(stock)) {
      if (
        !(album.codes as readonly string[]).includes(code) ||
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

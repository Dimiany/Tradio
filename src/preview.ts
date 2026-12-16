import { reciprocal, type Album, type Stock } from "./domain";

export function packPreview(album: Album, stock: Stock, draft: string) {
  const input = draft
    .toUpperCase()
    .split(/[\s,;]+/)
    .filter(Boolean);
  const known = new Set<string>(album.codes);
  const invalid = [...new Set(input.filter((c) => !known.has(c)))];
  const fresh = new Set(input.filter((c) => known.has(c) && !stock[c])).size;
  return { input, invalid, fresh, duplicates: input.length - fresh };
}

// Fictional inventories are deterministic and never stored with the user's library.
export function suggestions(album: Album, stock: Stock) {
  return ["Alex", "Sofia", "Nikos"]
    .map((name, index) => {
      const other: Record<string, number> = {};
      album.codes.forEach((code, i) => {
        const slot = (i + index) % 3;
        if (slot !== 0) other[code] = slot === 1 || i % 4 === 0 ? 2 : 1;
      });
      return { name, ...reciprocal(stock, other) };
    })
    .filter((m) => m.pairs > 0)
    .sort((a, b) => b.pairs - a.pairs);
}

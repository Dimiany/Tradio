import {
  displayCode,
  extraCodeForPrinted,
  type Album,
  type Stock,
} from "./domain";

const maxRange = 500;
const maxQuantity = 99;
const prefixed = /^([A-Z]{2,4})[ -]?(\d+)$/;

// Index "MEX 5" and "MEX 05" under one key so collectors can type either.
const keys = new WeakMap<Album, Map<string, string | null>>();
function index(album: Album) {
  let map = keys.get(album);
  if (map) return map;
  map = new Map();
  for (const code of album.codes) {
    const m = prefixed.exec(code);
    const key = m ? `${m[1]} ${Number(m[2])}` : /^\d+$/.test(code) ? null : "";
    if (key) map.set(key, map.has(key) ? null : code);
    // Zero-padded numbers ("001") also answer to "1", unless "1" exists too.
    if (/^0+\d+$/.test(code)) {
      const plain = String(Number(code));
      map.set("#" + plain, map.has("#" + plain) ? null : code);
    }
  }
  keys.set(album, map);
  return map;
}

/** Resolves what a collector typed to an internal code, or null. */
export function resolveCode(album: Album, typed: string): string | null {
  const raw = typed.trim().toUpperCase().replace(/\s+/g, " ");
  // Printed Extra codes (S250 Rare, SR250 Super-Rare) map to the internal
  // 469-508 slots; the bare internal numbers keep working too.
  const extra = extraCodeForPrinted(album, raw.replace(/[\s-]/g, ""));
  if (extra) return extra;
  if (album.sticker(raw)) return raw;
  const map = index(album);
  const m = prefixed.exec(raw);
  if (m) return map.get(`${m[1]} ${Number(m[2])}`) ?? null;
  if (/^[1-9]\d*$/.test(raw)) return map.get("#" + raw) ?? null;
  return null;
}

/**
 * Strips the labels collectors paste along with their lists, so a copied
 * "Missing: 1, 5" or a whole shared Tradio list parses as codes. Progress
 * lines and URLs carry numbers that are not stickers and are dropped.
 */
function stripLabels(text: string) {
  return text
    .replace(/[–—−]/g, "-")
    .split(/\r?\n/)
    .map((line) => {
      let value = line.trim().replace(/^[-•*]\s+/, "");
      if (!value) return "";
      if (/^https?:\/\//i.test(value)) return "";
      if (/^(progress|πρόοδος)\s*:/i.test(value)) return "";
      if (/^tradio\s*[·|]/i.test(value)) return "";
      // The invitation that opens a shared list.
      if (/^\D*\btradio!$/i.test(value)) return "";
      // "Missing (12): 1, 5" / "Διπλά για ανταλλαγή (2 κωδικοί): 12 ×2".
      const label = /^[^:]*[A-Za-zΑ-Ωα-ω][^:]*:\s*/.exec(value);
      if (label && !/^\d/.test(value)) value = value.slice(label[0].length);
      return value.replace(/https?:\/\/\S+/gi, " ");
    })
    .join("\n");
}

/**
 * Parses "1, 5, 12-18", "MEX 3-7", "mex5 KSA12", "001; A1", "1/5/12",
 * en-dash ranges, "12x3" quantities and labelled pastes. Every entry counts
 * once per mention, so "5 5" means two copies of 5. A range that runs past
 * the album keeps its valid part and reports the invalid tail ("460-520"
 * on a 508 album adds 460-508 and reports "509-520").
 */
export function parseCodes(album: Album, text: string) {
  const tokens = stripLabels(text)
    .toUpperCase()
    .split(/[\s,;/]+/)
    .filter(Boolean);
  const codes: string[] = [];
  const invalid: string[] = [];
  // Codes from the previous entry, so a following "x3" can repeat them.
  let previous: string[] = [];
  const repeat = (entry: string[], quantity: number) => {
    for (let i = 0; i < quantity; i++) codes.push(...entry);
    previous = entry;
  };
  for (let i = 0; i < tokens.length; i++) {
    let token = tokens[i] as string;
    const next = tokens[i + 1];
    // A standalone quantity repeats the entry before it: "12 x3".
    const quantityOnly = /^[X×](\d+)$/.exec(token);
    if (quantityOnly) {
      const quantity = Number(quantityOnly[1]);
      if (previous.length && quantity >= 1 && quantity <= maxQuantity) {
        for (let n = 1; n < quantity; n++) codes.push(...previous);
      } else invalid.push(token);
      continue;
    }
    if (
      /^[A-Z]{1,4}$/.test(token) &&
      next &&
      /^\d+(-\d+)?([X×]\d+)?$/.test(next)
    ) {
      token += " " + next;
      i++;
    }
    // A glued quantity: "12x3", "MEX 3x2", "12-14x2".
    let quantity = 1;
    const glued = /^(.+?)[X×](\d+)$/.exec(token);
    if (glued && /\d$/.test(glued[1] as string)) {
      quantity = Number(glued[2]);
      if (quantity < 1 || quantity > maxQuantity) {
        invalid.push(token);
        previous = [];
        continue;
      }
      token = glued[1] as string;
    }
    const range =
      /^(?:([A-Z]{1,4})[ -]?)?(\d+)-(?:[A-Z]{1,4}[ -]?)?(\d+)$/.exec(token);
    if (range) {
      const [, prefix, from, to] = range;
      const a = Number(from),
        b = Number(to);
      const found: string[] = [];
      if (b >= a && b - a < maxRange) {
        // Contiguous invalid runs are reported as their own sub-range.
        let badFrom: number | null = null;
        const flush = (end: number) => {
          if (badFrom === null) return;
          const label = (n: number) =>
            (prefix ? prefix + " " : "") +
            String(n).padStart(prefix ? 0 : (from as string).length, "0");
          invalid.push(
            badFrom === end ? label(badFrom) : `${label(badFrom)}-${end}`,
          );
          badFrom = null;
        };
        for (let n = a; n <= b; n++) {
          const code = resolveCode(
            album,
            (prefix ? prefix + " " : "") +
              String(n).padStart(prefix ? 0 : (from as string).length, "0"),
          );
          if (code) {
            flush(n - 1);
            found.push(code);
          } else if (badFrom === null) badFrom = n;
        }
        flush(b);
      }
      if (found.length) repeat(found, quantity);
      else {
        if (b < a || b - a >= maxRange) invalid.push(token);
        previous = [];
      }
      continue;
    }
    const code = resolveCode(album, token);
    if (code) repeat([code], quantity);
    else {
      invalid.push(token);
      previous = [];
    }
  }
  return { codes, invalid: [...new Set(invalid)] };
}

export function packPreview(album: Album, stock: Stock, draft: string) {
  const { codes: input, invalid } = parseCodes(album, draft);
  const fresh = new Set(input.filter((c) => !stock[c])).size;
  const counts = new Map<string, number>();
  for (const code of input) counts.set(code, (counts.get(code) ?? 0) + 1);
  const entries = [...counts].map(([code, count]) => ({
    code: displayCode(album, code),
    name: album.sticker(code)?.name ?? "",
    team: album.sticker(code)?.team ?? "",
    count,
    fresh: !stock[code],
  }));
  return { input, invalid, fresh, duplicates: input.length - fresh, entries };
}

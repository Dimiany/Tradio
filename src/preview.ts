import type { Album, Stock } from "./domain";

const maxRange = 500;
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

/** Resolves what a collector typed to a printed code, or null. */
export function resolveCode(album: Album, typed: string): string | null {
  const raw = typed.trim().toUpperCase().replace(/\s+/g, " ");
  if (album.sticker(raw)) return raw;
  const map = index(album);
  const m = prefixed.exec(raw);
  if (m) return map.get(`${m[1]} ${Number(m[2])}`) ?? null;
  if (/^[1-9]\d*$/.test(raw)) return map.get("#" + raw) ?? null;
  return null;
}

/**
 * Parses "1, 5, 12-18", "MEX 3-7", "mex5 KSA12" or "001; A1". Every entry
 * counts once per mention, so "5 5" means two copies of 5.
 */
export function parseCodes(album: Album, text: string) {
  const tokens = text
    .toUpperCase()
    .split(/[\s,;]+/)
    .filter(Boolean);
  const codes: string[] = [];
  const invalid: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    let token = tokens[i] as string;
    const next = tokens[i + 1];
    if (/^[A-Z]{2,4}$/.test(token) && next && /^\d+(-\d+)?$/.test(next)) {
      token += " " + next;
      i++;
    }
    const range = /^(?:([A-Z]{2,4})[ -]?)?(\d+)-(\d+)$/.exec(token);
    if (range) {
      const [, prefix, from, to] = range;
      const a = Number(from),
        b = Number(to);
      const found: string[] = [];
      if (b >= a && b - a < maxRange)
        for (let n = a; n <= b; n++) {
          const code = resolveCode(
            album,
            (prefix ? prefix + " " : "") +
              String(n).padStart(prefix ? 0 : (from as string).length, "0"),
          );
          if (code) found.push(code);
        }
      if (found.length) codes.push(...found);
      else invalid.push(token);
      continue;
    }
    const code = resolveCode(album, token);
    if (code) codes.push(code);
    else invalid.push(token);
  }
  return { codes, invalid: [...new Set(invalid)] };
}

export function packPreview(album: Album, stock: Stock, draft: string) {
  const { codes: input, invalid } = parseCodes(album, draft);
  const fresh = new Set(input.filter((c) => !stock[c])).size;
  return { input, invalid, fresh, duplicates: input.length - fresh };
}

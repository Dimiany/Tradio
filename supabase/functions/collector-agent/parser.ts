export type Locale = "el" | "en";
export type Kind = "duplicates" | "missing";
export type Code = { code: string; printed: string | null };
export type Entry = { code: string; printed: string; quantity: number };

// Only an explicit declaration at the beginning of a message can propose an
// edit. Free-form replies never use the parser again.
const labels =
  /(?<![\p{L}\p{N}])(?:(?:εχω\s+|echo\s+|exo\s+|i\s+have\s+)?(διπλ[αο]|dipla|duplicates?|spares?)|(?:μου\s+|mou\s+|i(?:'m|\s+am)\s+)?(λειπ(?:ουν|ει)|leipoun|lipoun|missing))(?![\p{L}\p{N}])/gu;

export function declaration(message: string) {
  const folded = message.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const matches = [...folded.matchAll(labels)];
  const first = matches[0];
  if (!first || folded.slice(0, first.index).trim()) return null;
  const kind: Kind = first[1] ? "duplicates" : "missing";
  if (matches.some((match) => Boolean(match[1]) !== Boolean(first[1])))
    return { kind, mixed: true, input: "" };
  return {
    kind,
    mixed: false,
    input: folded
      .slice(first.index + first[0].length)
      .replace(/^\s*[:=]?\s*/, ""),
  };
}

export function replyLocale(message: string, locale: Locale): Locale {
  if (/\p{Script=Greek}/u.test(message)) return "el";
  if (locale === "el" && declaration(message)) {
    if (/\b(dipla|leipoun|lipoun|exo|echo|mou)\b/i.test(message)) return "el";
    if (/\b(duplicates?|spares?|missing)\b/i.test(message)) return "en";
  }
  return locale;
}

const numeric = /^([A-Z]*)(\d{1,5})$/;
function alias(token: string) {
  const match = numeric.exec(token.replace(/ /g, ""));
  return match ? match[1] + String(Number(match[2])) : token;
}

export function parseEntries(
  catalogue: readonly Code[],
  input: string,
  kind: Kind,
) {
  const exact = new Map<string, Code>();
  const normalized = new Map<string, Code | null>();
  for (const row of catalogue) {
    const printed = (row.printed ?? row.code).toUpperCase();
    exact.set(printed, row);
    const key = alias(printed);
    normalized.set(key, normalized.has(key) ? null : row);
  }
  const entries = new Map<string, Entry>();
  const invalid = new Set<string>();
  const tokens = input
    .toUpperCase()
    .replace(/[–—−]/g, "-")
    .replace(/\s*-\s*/g, "-")
    .replace(/\s*[X×]\s*(?=\d)/g, "X")
    .replace(/(?<![\p{L}\p{N}])(?:AND|KAI|ΚΑΙ)(?![\p{L}\p{N}])/gu, " ")
    .replace(/(^|\s)([A-Z]{1,4})\s+(?=\d)/g, "$1$2")
    .split(/[\s,;/]+/)
    .filter(Boolean);
  for (const raw of tokens) {
    const token = raw.replace(/[.!?]+$/, "");
    const amount = /^(.*\d)X(\d{1,3})$/.exec(token);
    const quantity = amount ? Number(amount[2]) : 1;
    const code = amount?.[1] ?? token;
    if (
      quantity < 1 ||
      quantity > 99 ||
      (kind === "missing" && quantity !== 1)
    ) {
      invalid.add(raw);
      continue;
    }
    const range = /^([A-Z]*)(\d{1,5})-([A-Z]*)(\d{1,5})$/.exec(code);
    const candidates: string[] = [];
    if (range) {
      const start = Number(range[2]),
        end = Number(range[4]);
      if (
        end < start ||
        end - start >= 100 ||
        (range[3] && range[3] !== range[1])
      ) {
        invalid.add(raw);
        continue;
      }
      for (let n = start; n <= end; n++) candidates.push((range[1] ?? "") + n);
    } else candidates.push(code);
    for (const candidate of candidates) {
      const row = exact.get(candidate) ?? normalized.get(alias(candidate));
      const old = row && entries.get(row.code);
      const total = kind === "missing" ? 1 : (old?.quantity ?? 0) + quantity;
      if (!row || total > 99 || (!old && entries.size >= 100)) {
        invalid.add(candidate);
        continue;
      }
      entries.set(row.code, {
        code: row.code,
        printed: row.printed ?? row.code,
        quantity: total,
      });
    }
  }
  return {
    entries: [...entries.values()],
    invalid: [...invalid]
      .slice(0, 100)
      .map((value) => (value.length > 40 ? value.slice(0, 39) + "…" : value)),
  };
}

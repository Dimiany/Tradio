import { catalogueData } from "./catalogue.generated";

// Mirrors scripts/catalogue.ts. The generated file holds one row per sticker.
export type Kind =
  | "intro"
  | "badge"
  | "team"
  | "coach"
  | "player"
  | "special"
  | "legend"
  | "stadium"
  | "history"
  | "other";
type Text = { readonly en: string; readonly el: string };
export type StickerRow = readonly [
  code: string,
  name: string,
  section: string,
  kind: string,
  team: string,
];
export interface AlbumSource {
  readonly id: string;
  readonly title: Text;
  readonly season: string;
  readonly publisher: string | null;
  readonly sport: string;
  readonly status: string;
  readonly sections: readonly { readonly key: string; readonly title: Text }[];
  readonly stickers: readonly StickerRow[];
}

export interface Sticker {
  readonly code: string;
  readonly name: string;
  readonly section: string;
  readonly kind: Kind;
  readonly team: string;
}
export interface Section extends Text {
  /** Empty for stickers outside a named section. */
  readonly key: string;
  readonly codes: readonly string[];
}
export interface Album extends Text {
  readonly id: string;
  readonly season: string;
  readonly publisher: string | null;
  readonly sport: string;
  readonly status: "live" | "coming-soon" | "demo";
  /** Printed codes as strings, in album order. */
  readonly codes: readonly string[];
  /** Album stickers excluding Extra variants (section "extra"). */
  readonly baseCodes: readonly string[];
  readonly extraCodes: readonly string[];
  readonly stickers: readonly Sticker[];
  readonly sections: readonly Section[];
  readonly sticker: (code: string) => Sticker | undefined;
}

const general = { en: "Stickers", el: "Αυτοκόλλητα" };

function build(src: AlbumSource): Album {
  const stickers = src.stickers.map(
    ([code, name, section, kind, team]): Sticker => ({
      code,
      name,
      section,
      kind: kind as Kind,
      team,
    }),
  );
  const titles = new Map(src.sections.map((s) => [s.key, s.title]));
  const sections: Section[] = [];
  for (const s of stickers) {
    const last = sections[sections.length - 1];
    if (last && last.key === s.section) (last.codes as string[]).push(s.code);
    else
      sections.push({
        key: s.section,
        ...(titles.get(s.section) ?? general),
        codes: [s.code],
      });
  }
  const index = new Map(stickers.map((s) => [s.code, s]));
  return {
    id: src.id,
    en: src.title.en,
    el: src.title.el,
    season: src.season,
    publisher: src.publisher,
    sport: src.sport,
    status: src.status as Album["status"],
    codes: stickers.map((s) => s.code),
    baseCodes: stickers.filter((s) => s.section !== "extra").map((s) => s.code),
    extraCodes: stickers
      .filter((s) => s.section === "extra")
      .map((s) => s.code),
    stickers,
    sections,
    sticker: (code) => index.get(code),
  };
}

export const catalogue: readonly Album[] = catalogueData.map(build);
// Presentation only. Never change the default album or persisted follow order.
const homePriority: Record<string, number> = {
  "euroleague-2026-27": 1,
  "fifa-world-cup-2026": 2,
  "euroleague-2025-26": 3,
};
/** Home and album-picker order: the current EuroLeague, the World Cup, last season. */
export const byHomePriority = (a: { id: string }, b: { id: string }) =>
  (homePriority[a.id] ?? 4) - (homePriority[b.id] ?? 4);
export const homeAlbums = [...catalogue].sort(byHomePriority);

/** Albums collectors can fill in today, in display order. */
export const albums = catalogue.filter((a) => a.status !== "coming-soon");
/** Announced albums without a checklist yet. */
export const upcoming = catalogue.filter((a) => a.status === "coming-soon");
const first = albums[0];
if (!first) throw Error("The catalogue has no album");
export const defaultAlbum: Album = first;
export const findAlbum = (id: unknown) => albums.find((a) => a.id === id);
/**
 * The printed title, with its season appended only when the title names no
 * year of it ("2025-26" counts as named by "2025-2026").
 */
export function albumTitle(album: Album, lang: "en" | "el") {
  const title = album[lang];
  const year = album.season.slice(0, 4);
  return title.includes(album.season) || title.includes(year)
    ? title
    : `${title} ${album.season}`;
}
// Production exports contain no demo data. Guest tests can select fixtures.
export const shelf = albums;

/** The season as printed in full: "2025-26" → "2025-2026"; a single year stays; anything else is empty. */
export function seasonLabel(season: string) {
  const range = season.match(/^(\d{4})-(\d{2})$/);
  if (range) {
    const start = Number(range[1]);
    let end = start - (start % 100) + Number(range[2]);
    if (end < start) end += 100;
    return `${start}-${end}`;
  }
  return /^\d{4}(-\d{4})?$/.test(season) ? season : "";
}

export interface AlbumSummary {
  /** Album stickers proper: completion is measured on these alone. */
  base: { owned: number; total: number; missing: number };
  /** Extra variants, tracked separately so they never inflate completion. */
  extra: { owned: number; total: number; missing: number };
  /** Distinct codes owned / missing across base + Extra (album browsing). */
  owned: number;
  missing: number;
  /** Distinct codes with at least one spare copy. */
  duplicateCodes: number;
  /** Spare copies in total: sum of (copies - 1) over owned codes. */
  spareCopies: number;
  /** Base completion, floored; 100 only at base.owned === base.total. */
  percent: number;
  complete: boolean;
}

/**
 * The one counts model every screen reads, so the hero, the shelf, the
 * album filters and the header can never disagree about an album.
 */
export function summarizeAlbum(
  album: Album,
  stock: Readonly<Record<string, number>>,
): AlbumSummary {
  const count = (codes: readonly string[]) =>
    codes.filter((c) => (stock[c] ?? 0) > 0).length;
  const baseOwned = count(album.baseCodes);
  const extraOwned = count(album.extraCodes);
  let duplicateCodes = 0;
  let spareCopies = 0;
  for (const code of album.codes) {
    const n = stock[code] ?? 0;
    if (n > 1) {
      duplicateCodes++;
      spareCopies += n - 1;
    }
  }
  const baseTotal = album.baseCodes.length;
  return {
    base: {
      owned: baseOwned,
      total: baseTotal,
      missing: baseTotal - baseOwned,
    },
    extra: {
      owned: extraOwned,
      total: album.extraCodes.length,
      missing: album.extraCodes.length - extraOwned,
    },
    owned: baseOwned + extraOwned,
    missing: album.codes.length - baseOwned - extraOwned,
    duplicateCodes,
    spareCopies,
    percent: baseTotal ? Math.floor((baseOwned * 100) / baseTotal) : 0,
    complete: baseTotal > 0 && baseOwned === baseTotal,
  };
}

/** "313 / 468 + 12/40 <extraTag>" — Extra variants never inflate album completion. */
export function completionLabel(
  album: Album,
  stock: Readonly<Record<string, number>>,
  /** Translated word for the Extra variants, e.g. "Extra" / "Extra". */
  extraTag: string,
) {
  const { base, extra } = summarizeAlbum(album, stock);
  return extra.total
    ? `${base.owned} / ${base.total} + ${extra.owned}/${extra.total} ${extraTag}`
    : `${base.owned} / ${base.total}`;
}
export function completionPercent(
  album: Album,
  stock: Readonly<Record<string, number>>,
) {
  return summarizeAlbum(album, stock).percent;
}

/**
 * Euroleague 2026-27 Extra Stickers: the 20 Toon Stars (base 233-252) each
 * have a Rare and a Super-Rare variant, 40 Extra in total. They are not
 * needed to complete the 468-sticker album and may be stuck in place of the
 * regular Toon Star. Rare odds are 1 in 50 packets, Super-Rare 1 in 150;
 * a packet with an Extra holds 5 regular stickers plus 1 Extra.
 *
 * Printed codes: Rare is S233-S252, confirmed on a physical S250
 * (T.J. Shorts, "Rare Toon Stars Extra Sticker", album checked 2026-12-19;
 * base 249 Facundo Campazzo, 250 T.J. Shorts). Super-Rare SR233-SR252 is
 * confirmed by physical listings/photos of SR236 Jordan Nwora, SR244
 * Jaylen Hoard and SR250. Physical backs checked 2026-12-19: Rare
 * S234/S235/S247 are orange glitter with a pale orange head; Super-Rare
 * SR236 has a silver-grey head over a deep indigo-purple body (front
 * purple). UI tokens in styles.ts mirror those colours only.
 * Internal codes stay 469-488 (Rare) and 489-508 (Super-Rare) so saved
 * stock, trades and the database keep working; only display/search/share
 * use the printed S/SR codes. See catalogue/sources/.
 */
export interface ExtraVariant {
  /** Internal code (469-508), the key stock and trades use. */
  readonly code: string;
  /** Printed code collectors see: S250 / SR250. */
  readonly displayCode: string;
  /** Base Toon Star code, 233-252. */
  readonly baseCode: string;
  readonly rarity: "rare" | "superRare";
  /** Average packets per variant, as printed in the album. */
  readonly odds: 50 | 150;
}

const extraAlbumId = "euroleague-2026-27";

export function extraVariant(album: Album, code: string): ExtraVariant | null {
  if (album.id !== extraAlbumId) return null;
  const n = Number(code);
  if (!Number.isInteger(n)) return null;
  if (n >= 469 && n <= 488) {
    const base = 233 + (n - 469);
    return {
      code,
      displayCode: `S${base}`,
      baseCode: String(base),
      rarity: "rare",
      odds: 50,
    };
  }
  if (n >= 489 && n <= 508) {
    const base = 233 + (n - 489);
    return {
      code,
      displayCode: `SR${base}`,
      baseCode: String(base),
      rarity: "superRare",
      odds: 150,
    };
  }
  return null;
}

/** Printed code for display, search and sharing; internal code otherwise. */
export function displayCode(album: Album, code: string): string {
  return extraVariant(album, code)?.displayCode ?? code;
}

/** Internal code for a printed Extra code (S250/SR250), or null. */
export function extraCodeForPrinted(
  album: Album,
  printed: string,
): string | null {
  if (album.id !== extraAlbumId) return null;
  const m = /^(SR|S)(\d{3})$/.exec(printed.trim().toUpperCase());
  if (!m) return null;
  const base = Number(m[2]);
  if (base < 233 || base > 252) return null;
  return String((m[1] === "SR" ? 489 : 469) + (base - 233));
}

export interface ToonStarGroup {
  readonly baseCode: string;
  readonly name: string;
  readonly team: string;
  readonly rare: ExtraVariant;
  readonly superRare: ExtraVariant;
}

/** The 20 Toon Stars with their two Extra variants, in album order. */
export function toonStarGroups(album: Album): ToonStarGroup[] {
  if (album.id !== extraAlbumId) return [];
  const groups: ToonStarGroup[] = [];
  for (let base = 233; base <= 252; base++) {
    const sticker = album.sticker(String(base));
    const rare = extraVariant(album, String(469 + (base - 233)));
    const superRare = extraVariant(album, String(489 + (base - 233)));
    if (sticker && rare && superRare)
      groups.push({
        baseCode: String(base),
        name: sticker.name,
        team: sticker.team,
        rare,
        superRare,
      });
  }
  return groups;
}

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
    stickers,
    sections,
    sticker: (code) => index.get(code),
  };
}

export const catalogue: readonly Album[] = catalogueData.map(build);
/** Albums collectors can fill in today, in display order. */
export const albums = catalogue.filter((a) => a.status !== "coming-soon");
/** Announced albums without a checklist yet. */
export const upcoming = catalogue.filter((a) => a.status === "coming-soon");
const first = albums[0];
if (!first) throw Error("The catalogue has no album");
export const defaultAlbum: Album = first;
export const findAlbum = (id: unknown) => albums.find((a) => a.id === id);
/** "FIFA World Cup 2026", or the title with its season when it lacks one. */
export function albumTitle(album: Album, lang: "en" | "el") {
  const title = album[lang];
  return title.includes(album.season) ? title : `${title} ${album.season}`;
}
/**
 * Albums offered in the album picker. Demo albums are test fixtures: they stay
 * readable for stored data but are listed only in guest test builds.
 */
export const shelf = albums.filter(
  (a) => a.status !== "demo" || process.env.EXPO_PUBLIC_GUEST_MODE === "1",
);

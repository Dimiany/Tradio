import {
  collectionMode,
  displayCode,
  type Album,
  type Collection,
  type Sticker,
} from "./domain";
import { stickerStatus } from "./collectorAgentEdit";
import type { Bulk, Entry, Proposal, Stickers } from "./collectorAgentParse";
import { findStickers } from "./stickerSearch";

/** The most stickers offered as buttons when a name fits several. */
export const maxPicks = 8;

export const entryOf = (album: Album, code: string, quantity = 1): Entry => ({
  code,
  printed: displayCode(album, code),
  quantity,
});

const words = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .match(/[\p{L}\p{N}]+/gu) ?? [];

/**
 * The one album a message names, by a word of its title and, between two
 * seasons, the year. `only` is true when the message says nothing else.
 */
export function namedAlbum(albums: readonly Album[], text: string) {
  const said = words(text);
  const titles = albums.map((album) => {
    const title = new Set(words(`${album.en} ${album.el}`));
    return { album, title };
  });
  // "25-26" can be a range of stickers, so it is a season only on its own.
  const only = said.every(
    (word) =>
      /^\d{2}$/.test(word) || titles.some(({ title }) => title.has(word)),
  );
  const scored = titles.map(({ album, title }) => {
    const hits = said.filter(
      (word) => title.has(word) || (only && title.has("20" + word)),
    );
    return {
      album,
      score: hits.some((word) => /^\p{L}{3,}$/u.test(word)) ? hits.length : 0,
    };
  });
  const best = Math.max(0, ...scored.map(({ score }) => score));
  const found = scored.filter(({ score }) => score === best);
  return best && found.length === 1
    ? { album: found[0]!.album, only }
    : undefined;
}

const shared = new WeakMap<Album, Set<string>>();
/** Names several stickers carry, such as "Player" or "Club Logo". */
function sharedNames(album: Album) {
  let names = shared.get(album);
  if (!names) {
    const seen = new Set<string>();
    names = new Set<string>();
    for (const { name } of album.stickers)
      (seen.has(name) ? names : seen).add(name);
    shared.set(album, names);
  }
  return names;
}

/** The printed name, with the team when the name alone says too little. */
export function stickerLabel(album: Album, code: string) {
  const { name = "", team = "" } = album.sticker(code) ?? {};
  return team && sharedNames(album).has(name) ? `${name} · ${team}` : name;
}

/** True when the checklist lists players without their names. */
export const playersUnnamed = (album: Album) =>
  album.stickers.some(
    ({ kind, name }) => kind === "player" && /^player$/i.test(name),
  );

/** Album search by player, coach, team or section, in Greek or Latin. */
export function searchNames(album: Album, name: string): Sticker[] {
  return findStickers(album, {}, name, "all", album.codes.length).rows;
}

function merge(entries: readonly Entry[], entry: Entry, single: boolean) {
  const old = entries.find(({ code }) => code === entry.code);
  if (!old) return [...entries, entry];
  return entries.map((item) =>
    item === old
      ? { ...old, quantity: single ? 1 : old.quantity + entry.quantity }
      : item,
  );
}

/** Replaces the first open name of a proposal with the sticker chosen. */
export function pickSticker(
  album: Album,
  proposal: Proposal,
  code: string,
): Proposal {
  return {
    ...proposal,
    entries: merge(
      proposal.entries,
      entryOf(album, code),
      proposal.kind === "missing",
    ),
    names: proposal.names.slice(1),
  };
}

/**
 * Turns names into stickers while each fits exactly one. `options` holds the
 * candidates of the first name that does not; the collector then chooses.
 */
export function resolveNames(
  album: Album,
  collection: Collection,
  proposal: Proposal,
): { proposal: Proposal; options: Sticker[] } {
  let next = proposal;
  for (const name of proposal.names) {
    let options = searchNames(album, name);
    // Only stickers the collector holds can be given away or be a spare.
    if (next.kind === "remove") {
      const held = options.filter(
        ({ code }) => (collection.library[album.id]?.[code] ?? 0) > 0,
      );
      if (held.length) options = held;
    }
    if (options.length > 1) return { proposal: next, options };
    next = options[0]
      ? pickSticker(album, next, options[0].code)
      : {
          ...next,
          names: next.names.slice(1),
          invalid: [...next.invalid, name],
        };
  }
  return { proposal: next, options: [] };
}

/**
 * One change for the whole album or a team, or why there is none. Extra
 * variants are filled in only when the team or section consists of them.
 */
export function bulkProposal(
  album: Album,
  collection: Collection,
  { action, team, entries, invalid, names }: Bulk,
):
  | { proposal: Proposal }
  | { unknown: string[] }
  | { none: "onlySpares" | "onlyMissing" | "nothing" } {
  const mode = collectionMode(collection.modes, album.id);
  const except = new Set(entries.map(({ code }) => code));
  // An exception that is not understood must not end up in the change.
  const unknown = [...invalid];
  for (const name of names) {
    const found = searchNames(album, name);
    if (!found.length) unknown.push(name);
    for (const { code } of found) except.add(code);
  }
  const inTeam = team
    ? new Set(searchNames(album, team).map(({ code }) => code))
    : undefined;
  if (inTeam && !inTeam.size) unknown.push(team);
  if (unknown.length) return { unknown };
  if (action === "complete" && mode === "duplicates")
    return { none: "onlySpares" };
  if (action !== "complete" && mode === "missing")
    return { none: "onlyMissing" };

  let scope = album.codes.filter((code) => !inTeam || inTeam.has(code));
  if (action === "complete") {
    const base = new Set(album.baseCodes);
    const plain = scope.filter((code) => base.has(code));
    if (plain.length) scope = plain;
  }
  const stock = collection.library[album.id] ?? {};
  const needed = new Set(collection.missing[album.id] ?? []);
  const amount = (code: string) => {
    const copies = stock[code] ?? 0;
    if (action === "complete")
      return Number(mode === "missing" ? needed.has(code) : !copies);
    // A duplicates-only list never gives away the copy in the album.
    return action === "clear" && mode === "full" ? copies : copies - 1;
  };
  const changed = scope
    .filter((code) => !except.has(code) && amount(code) > 0)
    .map((code) => entryOf(album, code, amount(code)));
  return changed.length
    ? {
        proposal: {
          result: "proposal",
          kind: action === "complete" ? "add" : "remove",
          album: album.id,
          entries: changed,
          invalid: [],
          names: [],
        },
      }
    : { none: "nothing" };
}

/** Every sticker a question is about; `hidden` counts the ones left out. */
export function lookupCodes(album: Album, asked: Stickers) {
  const codes = new Set(asked.entries.map(({ code }) => code));
  const unknown = [...asked.invalid];
  let hidden = 0;
  for (const name of asked.names) {
    const found = searchNames(album, name);
    if (!found.length) unknown.push(name);
    for (const { code } of found.slice(0, maxPicks)) codes.add(code);
    hidden += Math.max(0, found.length - maxPicks);
  }
  return { codes: [...codes], unknown, hidden };
}

/** Printed codes in album order with runs of three or more joined: "12–15". */
export function compactCodes(album: Album, codes: readonly string[]) {
  const wanted = new Set(codes);
  const runs: string[][] = [];
  let run: string[] | undefined;
  for (const code of album.codes) {
    if (!wanted.has(code)) run = undefined;
    else if (run) run.push(code);
    else runs.push((run = [code]));
  }
  return runs
    .flatMap((list) => {
      const printed = list.map((code) => displayCode(album, code));
      return printed.length < 3 ? printed : [`${printed[0]}–${printed.at(-1)}`];
    })
    .join(", ");
}

export type StickerList = {
  codes: string[];
  /** Printed codes under their section, in album order. */
  groups: { key: string; el: string; en: string; codes: string }[];
  /** False when the team or section is not in the album. */
  known: boolean;
  /** False when the album's list cannot answer, such as spares-only. */
  tracked: boolean;
};

export function listStickers(
  album: Album,
  collection: Collection,
  status: "missing" | "spares",
  team: string,
): StickerList {
  const mode = collectionMode(collection.modes, album.id);
  const stock = collection.library[album.id] ?? {};
  const { rows, counts } = findStickers(
    album,
    stock,
    team,
    status === "missing" ? "missing" : "duplicates",
    album.codes.length,
    mode,
    collection.missing[album.id] ?? [],
  );
  const base = new Set(album.baseCodes);
  const found = new Set(
    rows
      .map(({ code }) => code)
      // Extra variants never count as gaps unless they are asked for.
      .filter((code) => status === "spares" || team || base.has(code)),
  );
  const groups = album.sections.flatMap(({ key, el, en, codes }) => {
    const mine = codes.filter((code) => found.has(code));
    return mine.length
      ? [
          {
            key,
            el,
            en,
            codes:
              status === "missing"
                ? compactCodes(album, mine)
                : mine
                    .map((code) => {
                      const spares = (stock[code] ?? 0) - 1;
                      return (
                        displayCode(album, code) +
                        (spares > 1 ? ` ×${spares}` : "")
                      );
                    })
                    .join(", "),
          },
        ]
      : [];
  });
  return {
    codes: album.codes.filter((code) => found.has(code)),
    groups,
    known: counts.all > 0,
    tracked: status === "missing" ? mode !== "duplicates" : mode !== "missing",
  };
}

/** The asked stickers that the collection says are still needed. */
export const stillNeeded = (
  collection: Collection,
  album: string,
  codes: readonly string[],
) =>
  codes.filter(
    (code) => stickerStatus(collection, album, code).state === "missing",
  );

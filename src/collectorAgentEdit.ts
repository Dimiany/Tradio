import {
  collectionMode,
  spareQuantities,
  stockFromDuplicates,
  type Album,
  type Collection,
} from "./domain";
import type { Proposal } from "./collectorAgentParse";

/** What the collection holds now, in the unit the proposal changes. */
export function collectorProposalQuantity(
  collection: Collection,
  proposal: Proposal,
  code: string,
) {
  const copies = collection.library[proposal.album]?.[code] ?? 0;
  if (
    proposal.kind === "missing" ||
    (proposal.kind === "add" &&
      collectionMode(collection.modes, proposal.album) === "missing")
  )
    return Number(collection.missing[proposal.album]?.includes(code) ?? false);
  return proposal.kind === "add" ||
    (proposal.kind === "remove" &&
      collectionMode(collection.modes, proposal.album) === "full")
    ? copies
    : Math.max(0, copies - 1);
}

/** What the app can say about one sticker without inventing unknown state. */
export function stickerStatus(
  collection: Collection,
  album: string,
  code: string,
): { state: "missing" | "have" | "unlisted"; spares: number } {
  const mode = collectionMode(collection.modes, album);
  const copies = collection.library[album]?.[code] ?? 0;
  if (mode === "missing")
    return {
      state: collection.missing[album]?.includes(code) ? "missing" : "unlisted",
      spares: 0,
    };
  if (mode === "duplicates" && copies < 2)
    return { state: "unlisted", spares: 0 };
  return copies
    ? { state: "have", spares: copies - 1 }
    : { state: "missing", spares: 0 };
}

export function applyCollectorProposal(
  album: Album,
  collection: Collection,
  proposal: Proposal,
): Collection | undefined {
  if (
    proposal.album !== album.id ||
    proposal.invalid.length ||
    proposal.names.length ||
    !proposal.entries.length
  )
    return;
  const mode = collectionMode(collection.modes, album.id);
  const stock = collection.library[album.id] ?? {};
  const missing = collection.missing[album.id] ?? [];
  if (proposal.kind === "add") {
    // A duplicates-only list cannot tell whether a new sticker is a spare.
    if (mode === "duplicates") return;
    if (mode === "missing") {
      const found = new Set(proposal.entries.map(({ code }) => code));
      return {
        ...collection,
        missing: {
          ...collection.missing,
          [album.id]: missing.filter((code) => !found.has(code)),
        },
      };
    }
    const next: Record<string, number> = { ...stock };
    for (const { code, quantity } of proposal.entries)
      next[code] = (next[code] ?? 0) + quantity;
    return Object.values(next).some((copies) => copies > 100)
      ? undefined
      : {
          ...collection,
          library: { ...collection.library, [album.id]: next },
        };
  }
  if (proposal.kind === "remove") {
    if (mode === "missing") return;
    // A duplicates-only list never gives away the copy in the album.
    const kept = mode === "duplicates" ? 1 : 0;
    const next: Record<string, number> = { ...stock };
    for (const { code, quantity } of proposal.entries) {
      const left = (next[code] ?? 0) - quantity;
      if (left < kept) return;
      if (left > kept) next[code] = left;
      else delete next[code];
    }
    return {
      ...collection,
      library: { ...collection.library, [album.id]: next },
    };
  }
  // In a full collection a spare means one copy in the album plus the rest.
  if (
    proposal.kind === "duplicates" &&
    mode === "full" &&
    Object.keys(stock).length
  )
    return {
      ...collection,
      library: {
        ...collection.library,
        [album.id]: {
          ...stock,
          ...Object.fromEntries(
            proposal.entries.map(({ code, quantity }) => [code, quantity + 1]),
          ),
        },
      },
    };
  // An empty album can begin as a simple list. Existing tracking stays in its
  // chosen mode unless the collector changes it explicitly in the list screen.
  if (
    mode !== proposal.kind &&
    (mode !== "full" || Object.keys(stock).length || missing.length)
  )
    return;
  const modes = { ...collection.modes, [album.id]: proposal.kind };
  if (proposal.kind === "missing") {
    const needed = new Set([
      ...missing,
      ...proposal.entries.map(({ code }) => code),
    ]);
    return {
      ...collection,
      modes,
      missing: {
        ...collection.missing,
        [album.id]: album.codes.filter((code) => needed.has(code)),
      },
    };
  }
  const spares = spareQuantities(stock);
  for (const { code, quantity } of proposal.entries) spares[code] = quantity;
  return {
    ...collection,
    modes,
    library: {
      ...collection.library,
      [album.id]: stockFromDuplicates(album, stock, spares),
    },
  };
}

type Slice = Pick<Collection, "library" | "modes" | "missing">;
const sameAlbum = (a: Slice, b: Slice, id: string) => {
  const stock = (side: Slice) =>
    JSON.stringify(Object.entries(side.library[id] ?? {}).sort());
  const missing = (side: Slice) =>
    JSON.stringify([...(side.missing[id] ?? [])].sort());
  return (
    collectionMode(a.modes, id) === collectionMode(b.modes, id) &&
    stock(a) === stock(b) &&
    missing(a) === missing(b)
  );
};

/**
 * Takes back one saved change of an album, or undefined when the album has
 * changed since. Other albums keep whatever they hold now.
 */
export function undoAlbumChange(
  id: string,
  latest: Collection,
  before: Collection,
  after: Collection,
): Collection | undefined {
  if (!sameAlbum(latest, after, id)) return;
  const modes = { ...latest.modes };
  const mode = collectionMode(before.modes, id);
  if (mode === "full") delete modes[id];
  else modes[id] = mode;
  return {
    library: { ...latest.library, [id]: before.library[id] ?? {} },
    modes,
    missing: { ...latest.missing, [id]: before.missing[id] ?? [] },
  };
}

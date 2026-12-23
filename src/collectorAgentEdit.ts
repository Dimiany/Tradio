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
  return proposal.kind === "add" ? copies : Math.max(0, copies - 1);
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

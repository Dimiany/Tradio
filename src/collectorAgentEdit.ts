import {
  collectionMode,
  spareQuantities,
  stockFromDuplicates,
  type Album,
  type Collection,
} from "./domain";
import type { Proposal } from "./collectorAgentParse";

export function collectorProposalQuantity(
  collection: Collection,
  proposal: Proposal,
  code: string,
) {
  return proposal.kind === "missing"
    ? Number(collection.missing[proposal.album]?.includes(code) ?? false)
    : Math.max(0, (collection.library[proposal.album]?.[code] ?? 0) - 1);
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

import type { CollectorMatch } from "./matching";

// The server ranks eligible collectors and caps both code previews at three.
// Pairs counts balanced swaps, or the useful direction for a one-way offer.
export function quickMatches(matches: readonly CollectorMatch[]) {
  return matches.filter((m) => m.receive.length > 0).slice(0, 3);
}

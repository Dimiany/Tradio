// Page links for an album: always the first and last page, a window around the
// current one, and a gap marker where pages are skipped. Pages are zero-based.
export type PageLink = number | "gap";

export function pageLinks(
  current: number,
  last: number,
  radius = 1,
): PageLink[] {
  if (last <= 0) return [0];
  const shown = new Set<number>([0, last]);
  for (let p = current - radius; p <= current + radius; p++)
    if (p >= 0 && p <= last) shown.add(p);
  // Show a single hidden page instead of a gap marker for it.
  const sorted = [...shown].sort((a, b) => a - b);
  const links: PageLink[] = [];
  sorted.forEach((page, i) => {
    const prev = sorted[i - 1];
    if (prev !== undefined && page - prev === 2) links.push(prev + 1);
    else if (prev !== undefined && page - prev > 2) links.push("gap");
    links.push(page);
  });
  return links;
}

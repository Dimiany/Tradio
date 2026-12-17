import { albums } from "./domain";

export function pageIndex(value: unknown, total: number) {
  return typeof value === "number" && Number.isSafeInteger(value)
    ? Math.max(0, Math.min(value, total - 1))
    : 0;
}

export function readPages(value: unknown): Record<string, number> {
  const pages: Record<string, number> = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return pages;
  for (const album of albums) {
    const saved = (value as Record<string, unknown>)[album.id];
    if (saved !== undefined)
      pages[album.id] = pageIndex(saved, album.sections.length);
  }
  return pages;
}

export function swipeStep(dx: number, dy: number) {
  if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.5) return 0;
  return dx < 0 ? 1 : -1;
}

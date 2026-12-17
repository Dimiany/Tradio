import { defaultAlbum, shelf, upcoming, type Library } from "./domain";

export const choices = [...shelf, ...upcoming];

export function readFollowed(raw: unknown) {
  if (!Array.isArray(raw)) return undefined;
  const ids = choices.filter((a) => raw.includes(a.id)).map((a) => a.id);
  // An intentional empty shelf survives reload. Fully stale lists need a new default.
  return ids.length || !raw.length ? ids : undefined;
}

export function defaultFollowed(library: Library) {
  const owned = shelf
    .filter((a) => Object.values(library[a.id] ?? {}).some((n) => n > 0))
    .map((a) => a.id);
  return owned.length ? owned : [defaultAlbum.id];
}

export function activeAlbum(ids: string[], current: string) {
  return (
    shelf.find((a) => a.id === current && ids.includes(a.id)) ??
    shelf.find((a) => ids.includes(a.id))
  );
}

export function toggleAlbum(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id];
}

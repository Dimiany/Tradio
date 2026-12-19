import { readFollowed } from "./followed";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { defaultAlbum, findAlbum } from "./domain";
import type { Language } from "./copy";
import { readPages } from "./albumPages";

export interface Preferences {
  followed?: string[];
  pages: Record<string, number>;
  alias: string;
  lang: Language;
  album: string;
}
const key = (owner?: string) =>
  owner ? "preferences-v1:" + owner : "preferences-v1";
export async function readPreferences(owner?: string): Promise<Preferences> {
  const raw = await AsyncStorage.getItem(key(owner));
  // Damaged preferences must not lock collectors out of a valid library.
  let value;
  try {
    value = raw ? JSON.parse(raw) : {};
  } catch {
    value = {};
  }
  return {
    followed: readFollowed(value?.followed),
    pages: readPages(value?.pages),
    alias: typeof value?.alias === "string" ? value.alias.slice(0, 30) : "",
    lang:
      value?.lang === "el" || value?.lang === "en"
        ? value.lang
        : deviceLanguage(),
    album: (findAlbum(value?.album) ?? defaultAlbum).id,
  };
}
// Without a saved choice the web landing address decides: /en/ is English and
// every other path is the Greek page that search engines index as lang="el".
// Apps follow the device locale.
export function deviceLanguage(): Language {
  if (typeof document !== "undefined")
    return /^\/en(\/|$)/.test(document.location.pathname) ? "en" : "el";
  return Intl.DateTimeFormat().resolvedOptions().locale.startsWith("el")
    ? "el"
    : "en";
}
export function watchPreferences(
  owner: string | undefined,
  refresh: () => void,
) {
  if (typeof window === "undefined" || !window.addEventListener) return;
  const onStorage = (e: StorageEvent) => {
    if (e.key === key(owner)) refresh();
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

let queue = Promise.resolve();
export function savePreferences(
  value: Preferences,
  owner?: string,
  edit?: (ids: string[] | undefined) => string[],
) {
  // A page/language change must never persist the stale shelf from another tab.
  async function persist() {
    const latest = await readPreferences(owner);
    const followed = edit
      ? edit(latest.followed)
      : (latest.followed ?? value.followed);
    await AsyncStorage.setItem(
      key(owner),
      JSON.stringify({ ...value, followed }),
    );
    return followed;
  }
  const write = queue.then(async () =>
    typeof navigator !== "undefined" && navigator.locks
      ? await navigator.locks.request(key(owner), persist)
      : persist(),
  );
  queue = write.then(
    () => {},
    () => {},
  );
  return write;
}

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
let queue = Promise.resolve();
export function savePreferences(value: Preferences, owner?: string) {
  const write = queue.then(() =>
    AsyncStorage.setItem(key(owner), JSON.stringify(value)),
  );
  queue = write.catch(() => {});
  return write;
}

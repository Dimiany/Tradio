import AsyncStorage from "@react-native-async-storage/async-storage";
import { albums, type Album } from "./domain";
import type { Language } from "./copy";

export interface Preferences {
  alias: string;
  lang: Language;
  album: Album["id"];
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
    alias: typeof value?.alias === "string" ? value.alias.slice(0, 30) : "",
    lang:
      value?.lang === "el" || value?.lang === "en"
        ? value.lang
        : deviceLanguage(),
    album: albums.find((a) => a.id === value?.album)?.id ?? albums[0].id,
  };
}
export function deviceLanguage(): Language {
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

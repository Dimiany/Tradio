import AsyncStorage from "@react-native-async-storage/async-storage";
import { decode, type Library } from "./domain";

const key = (owner?: string) =>
  owner ? "inventory-v1:" + owner : "inventory-v1";
export async function readLibrary(owner?: string) {
  return decode(await AsyncStorage.getItem(key(owner)));
}
let pending = Promise.resolve();
export function saveLibrary(library: Library, owner?: string) {
  const write = pending.then(() =>
    AsyncStorage.setItem(key(owner), JSON.stringify(library)),
  );
  pending = write.catch(() => {});
  return write;
}

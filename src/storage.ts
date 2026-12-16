import AsyncStorage from "@react-native-async-storage/async-storage";
import { decode, type Library } from "./domain";

const key = "inventory-v1";
export async function readLibrary() {
  return decode(await AsyncStorage.getItem(key));
}
let pending = Promise.resolve();
export function saveLibrary(library: Library) {
  const write = pending.then(() =>
    AsyncStorage.setItem(key, JSON.stringify(library)),
  );
  pending = write.catch(() => {});
  return write;
}

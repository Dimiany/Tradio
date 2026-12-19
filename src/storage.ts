import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  decode,
  decodeMissing,
  decodeModes,
  type CollectionModes,
  type Library,
  type MissingLibrary,
} from "./domain";

const key = (owner?: string) =>
  owner ? "inventory-v1:" + owner : "inventory-v1";
const modesKey = (owner?: string) =>
  owner ? "collection-modes-v1:" + owner : "collection-modes-v1";
const missingKey = (owner?: string) =>
  owner ? "missing-only-v1:" + owner : "missing-only-v1";
export async function readLibrary(owner?: string) {
  return decode(await AsyncStorage.getItem(key(owner)));
}
export async function readCollectionState(owner?: string) {
  const [library, modes, missing] = await Promise.all([
    readLibrary(owner),
    AsyncStorage.getItem(modesKey(owner)).then(decodeModes),
    AsyncStorage.getItem(missingKey(owner)).then(decodeMissing),
  ]);
  return { library, modes, missing };
}
let pending = Promise.resolve();
export function saveLibrary(library: Library, owner?: string) {
  const write = pending.then(() =>
    AsyncStorage.setItem(key(owner), JSON.stringify(library)),
  );
  pending = write.catch(() => {});
  return write;
}
export function saveCollectionState(
  state: {
    library: Library;
    modes: CollectionModes;
    missing: MissingLibrary;
  },
  owner?: string,
) {
  const write = pending.then(() =>
    AsyncStorage.multiSet([
      [key(owner), JSON.stringify(state.library)],
      [modesKey(owner), JSON.stringify(state.modes)],
      [missingKey(owner), JSON.stringify(state.missing)],
    ]),
  );
  pending = write.catch(() => {});
  return write;
}

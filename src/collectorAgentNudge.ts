import AsyncStorage from "@react-native-async-storage/async-storage";

// When the assistant last offered its help on this device, or was opened.
const key = "tradio:assistant-nudge";
const pause = 20 * 60 * 60_000;

export async function nudgeDue() {
  try {
    return Date.now() - Number((await AsyncStorage.getItem(key)) ?? 0) >= pause;
  } catch {
    // Without storage it could not keep its distance, so it stays quiet.
    return false;
  }
}

export async function nudged() {
  try {
    await AsyncStorage.setItem(key, String(Date.now()));
  } catch {
    // Storage is full or blocked; the next visit may offer again.
  }
}

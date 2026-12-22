import { useEffect, useState } from "react";
import { Platform } from "react-native";

/**
 * Chrome, Edge and Android browsers offer to install the web app through a
 * `beforeinstallprompt` event that fires once, early. It is kept here so the
 * onboarding and Settings can show their own "Install app" button. Safari has
 * no such event: iPhone users add Tradio from the Share menu.
 */
type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
if (Platform.OS === "web" && typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferred = event as InstallEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    notify();
  });
}

/** Opens the browser's install dialog, or null when the browser offers none. */
export function useInstallPrompt() {
  const [, render] = useState(0);
  useEffect(() => {
    const listener = () => render((n) => n + 1);
    listeners.add(listener);
    return () => void listeners.delete(listener);
  }, []);
  const event = deferred;
  if (!event) return null;
  return () => {
    // The event can be used once; the browser fires a new one if declined.
    deferred = null;
    notify();
    void event
      .prompt()
      .then(() => event.userChoice)
      .catch(() => undefined);
  };
}

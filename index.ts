import { registerRootComponent } from "expo";
import { Platform } from "react-native";
import App from "./src/App";
// Exported builds link the font stylesheet in the HTML head (scripts/pwa.mjs).
// The development server does not run that step, so add it here.
if (
  Platform.OS === "web" &&
  typeof document !== "undefined" &&
  !document.querySelector('link[href="/fonts/fonts.css"]')
) {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "/fonts/fonts.css";
  document.head.appendChild(link);
}
registerRootComponent(App);

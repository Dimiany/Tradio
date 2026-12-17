// The app scrolls inside its own views; the document itself never should.
// iOS scrolls the document to keep a focused field above the keyboard, or
// when a sign-in sheet opens over a home-screen app, and does not always
// scroll it back. That leaves a blank band at the top and shifts taps.
// Put the document back once no field has focus.
import { Platform } from "react-native";

if (Platform.OS === "web" && typeof window !== "undefined") {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const settle = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const field = document.activeElement?.tagName;
      if (field === "INPUT" || field === "TEXTAREA" || field === "SELECT")
        return;
      if (window.scrollY || document.documentElement.scrollTop)
        window.scrollTo(0, 0);
    }, 150);
  };
  window.addEventListener("pageshow", settle);
  window.addEventListener("focusout", settle);
  document.addEventListener("visibilitychange", settle);
  window.visualViewport?.addEventListener("resize", settle);
}

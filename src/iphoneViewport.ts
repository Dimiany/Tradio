import { useLayoutEffect, useState } from "react";
import { Platform } from "react-native";
import { theme } from "./styles";

// The home indicator is a short pill in the bottom 13 px of the 34 px inset.
// Native tab bars keep their labels just above it, not above the whole inset,
// so the installed app reclaims the free top part of the inset.
const indicatorClearance = 14;

// Some installed iPhone apps expose a viewport shortened by exactly the
// status bar even though the same inset is still present inside the app.
export function useMenuInset(visible: boolean, top: number, bottom: number) {
  const [outside, setOutside] = useState(0);
  const [installed, setInstalled] = useState(false);
  useLayoutEffect(() => {
    if (
      Platform.OS !== "web" ||
      !visible ||
      !/iPhone/.test(navigator.userAgent) ||
      !(
        (navigator as Navigator & { standalone?: boolean }).standalone ||
        window.matchMedia("(display-mode: standalone)").matches
      )
    )
      return;
    const root = document.getElementById("root");
    if (!root) return;
    setInstalled(true);
    const css = document.createElement("style");
    css.textContent = `html,body{height:100%;background:${theme.surface}}
      #root{position:fixed;inset:0;height:auto;box-shadow:0 100vh 0 ${theme.surface}}`;
    document.head.appendChild(css);
    const viewport = window.visualViewport;
    function measure() {
      const gap = window.screen.height - root!.getBoundingClientRect().bottom;
      const shortened =
        window.screen.height > window.screen.width &&
        top > 0 &&
        Math.abs(gap - top) <= 2 &&
        (!viewport ||
          (viewport.scale === 1 &&
            viewport.offsetTop === 0 &&
            Math.abs(viewport.height - window.innerHeight) <= 2));
      setOutside(shortened ? gap : 0);
    }
    measure();
    window.addEventListener("resize", measure);
    viewport?.addEventListener("resize", measure);
    viewport?.addEventListener("scroll", measure);
    return () => {
      setInstalled(false);
      css.remove();
      window.removeEventListener("resize", measure);
      viewport?.removeEventListener("resize", measure);
      viewport?.removeEventListener("scroll", measure);
    };
  }, [visible, top]);
  return Math.max(
    4,
    bottom - outside - (installed && bottom > 20 ? indicatorClearance : 0),
  );
}

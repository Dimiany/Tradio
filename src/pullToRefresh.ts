// Pull down from the top of a page to reload, on touch screens. The app
// scrolls inside its own views, so the browser never sees the document at the
// top and offers no pull-to-refresh of its own; home-screen apps on iPhone
// have none at all. Reloading refetches everything from the server.
import { Platform } from "react-native";

const threshold = 72;
const maxPull = 110;

/** The nearest element that scrolls vertically, or null. */
function scroller(node: Element | null): Element | null {
  for (let el = node; el && el !== document.body; el = el.parentElement) {
    const { overflowY } = getComputedStyle(el);
    if (
      (overflowY === "auto" || overflowY === "scroll") &&
      el.scrollHeight > el.clientHeight
    )
      return el;
  }
  return null;
}

function blocked(target: Element) {
  // Fields, open dialogs and horizontal carousels keep their own gestures.
  return !!target.closest(
    'input, textarea, select, [role="dialog"], [aria-modal="true"]',
  );
}

if (
  Platform.OS === "web" &&
  typeof window !== "undefined" &&
  "ontouchstart" in window
) {
  const badge = document.createElement("div");
  badge.setAttribute("aria-hidden", "true");
  badge.textContent = "↻";
  Object.assign(badge.style, {
    position: "fixed",
    left: "50%",
    top: "0",
    width: "40px",
    height: "40px",
    marginLeft: "-20px",
    borderRadius: "999px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "22px",
    color: "#ffffff",
    background: "rgba(10,20,36,0.92)",
    border: "1px solid rgba(255,255,255,0.18)",
    boxShadow: "0 6px 18px rgba(0,0,0,0.4)",
    zIndex: "2147483647",
    pointerEvents: "none",
    opacity: "0",
    transform: "translateY(-48px)",
  } satisfies Partial<CSSStyleDeclaration>);
  if (document.body) document.body.appendChild(badge);
  else
    document.addEventListener("DOMContentLoaded", () =>
      document.body.appendChild(badge),
    );

  let startX = 0;
  let startY = 0;
  let pull = 0;
  let tracking = false;
  const show = (distance: number) => {
    const ready = distance >= threshold;
    badge.style.transition = "none";
    badge.style.opacity = String(Math.min(1, distance / threshold));
    badge.style.transform = `translateY(${Math.min(distance, maxPull) - 40}px) rotate(${distance * 3}deg)`;
    badge.style.color = ready ? "#7fb99a" : "#ffffff";
  };
  const hide = () => {
    badge.style.transition = "transform 180ms ease, opacity 180ms ease";
    badge.style.opacity = "0";
    badge.style.transform = "translateY(-48px)";
  };

  document.addEventListener(
    "touchstart",
    (e) => {
      const touch = e.touches[0];
      const target = e.target as Element | null;
      tracking = false;
      pull = 0;
      if (!touch || e.touches.length > 1 || !target || blocked(target)) return;
      const area = scroller(target);
      if (area && area.scrollTop > 0) return;
      if (window.scrollY > 0) return;
      startX = touch.clientX;
      startY = touch.clientY;
      tracking = true;
    },
    { passive: true },
  );
  document.addEventListener(
    "touchmove",
    (e) => {
      const touch = e.touches[0];
      if (!tracking || !touch) return;
      const dy = touch.clientY - startY;
      const dx = Math.abs(touch.clientX - startX);
      if (dy <= 0 || dx > dy) {
        tracking = dy > -8 && dx <= Math.max(dy, 8);
        if (!tracking) hide();
        return;
      }
      // Resistance: the badge follows at half the finger's distance.
      pull = dy / 2;
      show(pull);
    },
    { passive: true },
  );
  const end = () => {
    if (!tracking) return;
    tracking = false;
    if (pull >= threshold) {
      badge.style.transition = "transform 600ms linear";
      badge.style.transform = `translateY(${threshold - 40}px) rotate(720deg)`;
      window.location.reload();
    } else hide();
    pull = 0;
  };
  document.addEventListener("touchend", end, { passive: true });
  document.addEventListener("touchcancel", () => {
    tracking = false;
    hide();
  });
}

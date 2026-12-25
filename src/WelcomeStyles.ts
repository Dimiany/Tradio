import { Platform, type ViewStyle } from "react-native";
import { welcome, theme } from "./styles";

export const {
  text: cream,
  soft: pearl,
  muted: secondary,
  bg: welcomeBg,
} = welcome;

export const native = Platform.OS !== "web";

/** Heading levels on the web; without one every header renders as h1. */
export const heading2 = { "aria-level": 2 } as object;
export const heading3 = { "aria-level": 3 } as object;

// Native uses solid surfaces. On web the soft pools of light sit behind the glass.
export const canvas: ViewStyle = {
  backgroundColor: welcomeBg,
  ...(!native && {
    backgroundImage:
      "radial-gradient(ellipse 58% 470px at 88% 0%, #57249596, transparent), radial-gradient(ellipse 62% 380px at 5% 420px, #45148970, transparent), radial-gradient(ellipse 42% 320px at 67% 640px, #9d21742e, transparent)",
  }),
};

// Fade only the edge of the scrolling content. The signup button has its own
// space below the viewport, so it cannot cover links or intercept their taps.
export const fade =
  "linear-gradient(to bottom, black calc(100% - 20px), transparent)";

export const scrollFade = {
  maskImage: fade,
  WebkitMaskImage: fade,
  scrollPaddingBottom: 24,
} as ViewStyle;

export const glass: ViewStyle = {
  backgroundColor: native ? welcome.glass : welcome.glassWeb,
  borderWidth: 1,
  borderColor: "rgba(220,198,255,.26)",
  ...(!native && {
    backdropFilter: "blur(22px) saturate(155%)",
    WebkitBackdropFilter: "blur(22px) saturate(155%)",
    backgroundImage:
      "linear-gradient(145deg, #ffffff1f, #ffffff05 46%, #b78aff12)",
    boxShadow:
      "inset 0 1px 0 #ffffff38, inset 0 -1px 0 #c6a2ff1f, 0 10px 32px #09031830",
  }),
};

export const glassAction: ViewStyle = {
  backgroundColor: theme.welcomeAction.bg,
  borderWidth: 1,
  borderColor: "#c5a1ff99",
  ...(!native && {
    backgroundImage:
      "linear-gradient(175deg, #ffffff2b, transparent 39%), linear-gradient(110deg, #9138f355, #4300cd66 56%, #aa18ce44)",
    boxShadow:
      "inset 0 1px 1px #ffffff80, inset 0 -2px 6px #b277ff66, 0 6px 26px #7825f04d",
  }),
};

/** Light tints keep dark album text readable against the violet canvas. */
function tintedSheet(from: string, to: string): ViewStyle {
  return {
    backgroundColor: from,
    borderColor: "rgba(255,255,255,.5)",
    borderWidth: 1,
    ...(!native && {
      backgroundImage: "linear-gradient(125deg, " + from + ", " + to + ")",
      boxShadow: "inset 0 1px 0 #ffffff66, 0 12px 32px #09031830",
    }),
  };
}

export const albumSheet = tintedSheet(...welcome.albumSheet);

export const spareSheet = tintedSheet(...welcome.spareSheet);

/** Decorative only: screen readers skip the illustration. */
export const hidden = {
  "aria-hidden": true,
  accessibilityElementsHidden: true,
  importantForAccessibility: "no-hide-descendants" as const,
};

export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ""));

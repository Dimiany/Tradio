import { Platform, StyleSheet } from "react-native";
// App theme: a deep ink-navy frame around warm paper album sheets. Navy
// carries navigation and text on dark; paper (below) carries the album
// itself — sticker slots, shelf rows and the welcome sheet — with navy ink
// printed on it. The palette is deliberately sober (owner, 18 Dec 2026):
// muted burnt orange is the only accent, deep mint means collected and a
// restrained terracotta means a duplicate. Real album covers provide the
// colour; the UI does not. No candy gradients, no neon, no cartoon tints.
// Text pairings are at least 4.5:1 on their surface. No frosted glass:
// surfaces are solid, corners stay tight and shadows are hard print
// offsets, like a sheet lying on the table.
export const theme = {
  // Primary action background and link text. Text on it uses onBrand.
  brand: "#ffffff",
  onBrand: "#0a1424",
  coral: "#e08a5f",
  // Muted burnt orange: active tabs and accents on navy (6:1 on the frame).
  orange: "#d97a44",
  orangeSoft: "rgba(217,122,68,0.14)",
  // Primary CTA: a near-flat burnt orange (three close stops, no candy
  // gradient). White text keeps at least 4.9:1 at the lightest stop.
  ctaFrom: "#9c4711",
  ctaMid: "#a84e14",
  ctaTo: "#8f4210",
  onCta: "#ffffff",
  // Welcome sign-up buttons: flat burnt orange, white text at 5.6:1.
  signup: "#a84e14",
  // Bottom Scan tab: the same burnt orange as the CTA. The white icon has
  // at least 4.9:1 contrast at every stop.
  goldFrom: "#9c4711",
  goldMid: "#b3551a",
  goldTo: "#8f4210",
  onGold: "#ffffff",
  // Darkest surface: header, hero and the offline shell.
  brandDark: "#0a1424",
  // Tinted chips and selected rows.
  brandSoft: "rgba(255,255,255,0.09)",
  brandLine: "rgba(255,255,255,0.16)",
  bg: "#0a1424",
  // Solid navy panels on the frame (no translucency, no blur).
  surface: "#12213c",
  surfaceStrong: "#1a2c4d",
  solid: "#132038",
  solidStrong: "#1a2a47",
  edgeTop: "rgba(255,255,255,0.26)",
  field: "#0c1830",
  ink: "#ffffff",
  // Neutral disabled controls: 5.8:1 text on a flat surface (no dimmed gradient).
  disabledBg: "#1f2b40",
  disabledInk: "#9aa8bf",
  muted: "#a9b6cc",
  faint: "#7d8aa3",
  line: "rgba(255,255,255,0.16)",
  // Neutral notice surface (replaces yellow warnings).
  noticeBg: "rgba(255,255,255,0.07)",
  noticeInk: "#c7d2e4",
  // Restrained mint success text on the navy background (8.2:1).
  limeInk: "#7fb99a",
  limeSoft: "rgba(127,185,154,0.13)",
  danger: "#e08a94",
  // Destructive button background with white text (4.5:1).
  dangerStrong: "#b03042",
  dangerSoft: "rgba(224,138,148,0.13)",
  magenta: "#e08a5f",
  magentaSoft: "rgba(224,138,95,0.13)",
  // Secondary text on the navy header and hero.
  onDark: "#a9b6cc",
};
export const blue = theme.brand,
  ink = theme.ink,
  line = theme.line;
/**
 * Warm paper album sheets inside the navy frame. `ink`/`muted` are the print
 * colours on paper; `dash` is the perforated slot outline. Mint means a
 * sticker is stuck in, terracotta flags a duplicate, burnt orange accents.
 */
export const paper = {
  sheet: "#f0e7d3",
  bright: "#f8f2e4",
  dim: "#e2d5ba",
  ink: "#17233c",
  muted: "#5d5542",
  faint: "#6f6449",
  line: "#d3c29e",
  dash: "#9c885c",
  orange: "#a84e14",
  orangeBright: "#b3551a",
  mintBg: "#dfe7dc",
  mintInk: "#1d5c3d",
  coralBg: "#ead9c8",
  coralInk: "#7a3410",
};
/** Radius discipline: print corners stay tight; only pills are round. */
export const radius = { slot: 6, control: 10, card: 12, sheet: 16, pill: 999 };
/** Hard offset shadow, like a printed sheet lying on the navy frame. */
export const printShadow = {
  shadowColor: "#000000",
  shadowOpacity: 0.45,
  shadowRadius: 0,
  shadowOffset: { width: 5, height: 5 },
  elevation: 6,
} as const;
/** Web-only short transitions for hover, press and selection. The global
 * stylesheet turns them off when the system asks for reduced motion. */
export const motion = {
  transitionProperty:
    "background-color, border-color, box-shadow, transform, opacity",
  transitionDuration: "220ms",
  transitionTimingFunction: "cubic-bezier(.2,.8,.2,1)",
} as unknown as object;
// Album palette: warm paper pages, deep mint for collected, terracotta
// for duplicates.
// Colours only. No third-party marks, logos or artwork.
export const album = {
  page: paper.sheet,
  pageEdge: paper.line,
  empty: paper.dim,
  emptyEdge: paper.dash,
  emptyText: paper.muted,
  lime: "#8fb8a2",
  limeEdge: "#3e7c5b",
  magenta: "#e08a5f",
  magentaEdge: "#c97a4e",
  // Duplicate counts on the mint tile. Contrast with mint is above 4.5:1.
  red: "#8a1029",
};
const scanSize = 56;
// Align the Scan label with the other tabs' 22px icons and 8px top inset.
const tabOffset = scanSize - 22 - 8;
export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  body: {
    width: "100%",
    maxWidth: 1140,
    alignSelf: "center",
    paddingHorizontal: 18,
    paddingTop: 24,
    paddingBottom: 54,
    gap: 20,
  },
  logo: { fontSize: 20, fontWeight: "800", letterSpacing: -0.6, color: ink },
  muted: { color: theme.muted, fontSize: 14, lineHeight: 21 },
  // Plain body text. React Native Web defaults to black, so set it explicitly.
  text: { color: ink, fontSize: 15, lineHeight: 22 },
  title: { fontSize: 28, fontWeight: "800", color: ink, letterSpacing: -0.8 },
  section: {
    fontSize: 19,
    fontWeight: "700",
    color: ink,
    letterSpacing: -0.35,
  },
  white: { color: "white" },
  strong: { fontSize: 15, fontWeight: "600", color: ink },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
  },
  button: {
    backgroundColor: theme.surfaceStrong,
    borderRadius: radius.control,
    paddingHorizontal: 13,
    borderWidth: 1,
    borderColor: line,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    minWidth: 44,
    paddingVertical: 8,
    flexDirection: "row",
    gap: 7,
  },
  primary: { backgroundColor: blue, borderColor: blue },
  link: {
    backgroundColor: "transparent",
    paddingHorizontal: 0,
    borderWidth: 0,
  },
  // The paper sheet: warm album page on the navy frame.
  hero: {
    backgroundColor: paper.sheet,
    borderRadius: radius.sheet,
    overflow: "hidden",
    ...printShadow,
  },
  track: {
    backgroundColor: "rgba(23,35,60,0.16)",
    borderRadius: 4,
    overflow: "hidden",
  },
  card: {
    borderRadius: radius.card,
    padding: 20,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: line,
    gap: 16,
    ...printShadow,
  },
  badge: {
    width: 44,
    height: 44,
    borderRadius: radius.control,
    alignItems: "center",
    justifyContent: "center",
  },
  field: {
    backgroundColor: theme.field,
    color: ink,
    fontSize: 16,
    paddingHorizontal: 14,
    minHeight: 46,
    paddingVertical: 10,
    borderColor: theme.brandLine,
    borderRadius: radius.control,
    borderWidth: 1,
  },
  tile: {
    borderRadius: radius.control,
    backgroundColor: theme.surface,
    borderColor: line,
    borderWidth: 1,
    paddingVertical: 13,
    alignItems: "center",
    gap: 7,
  },
  number: { fontWeight: "800", fontSize: 23, color: ink },
  tileNumber: {
    fontWeight: "800",
    fontSize: 21,
    textAlign: "center",
    color: ink,
  },
  numberLabel: { fontWeight: "600", fontSize: 12 },
  header: { backgroundColor: theme.brandDark },
  // Keep the entire hit area in flow. Only the solid bar starts lower.
  menu: {
    marginHorizontal: 12,
    marginVertical: 6,
    flexDirection: "row",
    paddingHorizontal: 7,
    paddingBottom: 7,
  },
  menuSurface: {
    position: "absolute",
    top: tabOffset - 7,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#0d1a30",
    borderWidth: 1,
    borderColor: line,
    borderTopColor: "rgba(217,122,68,0.5)",
    borderRadius: 18,
    shadowColor: "#000",
    shadowOpacity: 0.5,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  menuTab: {
    flex: 1.08,
    marginTop: tabOffset,
    borderRadius: radius.card,
    gap: 3,
    paddingVertical: 7,
  },
  scanTab: {
    flex: 0.72,
    minWidth: scanSize,
    borderRadius: scanSize / 2,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingBottom: 8,
  },
  scanDisc: {
    width: scanSize,
    height: scanSize,
    borderRadius: scanSize / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.goldTo,
    borderWidth: 1,
    // White means "active" only, so the inactive rim is burnt orange.
    borderColor: theme.goldMid,
    shadowColor: theme.goldMid,
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
    elevation: 5,
    ...Platform.select({
      web: {
        // Dark notch keeps the bar edge from cutting behind the disc,
        // then a restrained burnt-orange glow and a soft drop shadow.
        boxShadow:
          "0 0 0 3px rgba(10,20,36,0.92), 0 0 10px rgba(179,85,26,0.28), 0 3px 6px rgba(0,0,0,0.4)",
      } as object,
      default: {},
    }),
  },
  // 1 px inner highlight on the upper edge, above the gradient fill.
  scanHighlight: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: scanSize / 2,
    borderWidth: 1,
    borderColor: "transparent",
    borderTopColor: "rgba(255,255,255,0.45)",
  },
  // The gradient fill is absolutely positioned, so the icon needs its own
  // stacking level or the fill paints over it.
  scanIcon: { zIndex: 1 },
  scanSelected: { borderWidth: 4, borderColor: theme.ink },
  nav: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.control,
    gap: 6,
    paddingVertical: 9,
    minHeight: 44,
  },
  label: { fontSize: 12, fontWeight: "700", letterSpacing: 1.2 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.surface,
  },
  danger: {
    backgroundColor: theme.dangerStrong,
    borderColor: theme.dangerStrong,
  },
  input: { gap: 6 },
  error: { color: theme.danger, fontWeight: "600" },
  success: { color: theme.limeInk, fontWeight: "600" },
  albumPage: {
    backgroundColor: paper.sheet,
    borderColor: paper.line,
    borderWidth: 1,
    borderRadius: radius.sheet,
    padding: 14,
    ...printShadow,
  },
  pageTurn: {
    top: "50%",
    marginTop: -24,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: paper.bright,
    borderWidth: 2,
    borderColor: paper.orangeBright,
    alignItems: "center",
    justifyContent: "center",
    opacity: 0.92,
    zIndex: 10,
  },
});

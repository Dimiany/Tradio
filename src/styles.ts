import { Platform, StyleSheet } from "react-native";
// App theme: a deep purple frame around white album sheets. Purple carries
// navigation and text on dark; paper (below) carries the album itself:
// sticker slots and shelf rows, with purple ink printed on it. Violet for primary
// actions and the raised Search tab. No brown tones on purple (owner, 19 Dec
// 2026). The signed-out welcome page shares the violet palette (`welcome`
// below, Codex, 19 Dec 2026). Text pairings are at least 4.5:1 on their
// surface. Surfaces are solid, corners stay tight and shadows are hard print
// offsets, like a sheet on a table.
export const theme = {
  // Primary action background and link text. Text on it uses onBrand.
  brand: "#ffffff",
  onBrand: "#17102b",
  coral: "#ff8a6b",
  // Orange accent for active tabs and highlights on purple (7.3:1).
  orange: "#f0884a",
  orangeSoft: "rgba(240,136,74,0.14)",
  // Primary CTA gradient: the same violet as the Search tab (owner, 18 Dec 2026).
  // White text keeps at least 4.5:1 at the darkest stop.
  ctaFrom: "#5819b9",
  ctaMid: "#7128d9",
  ctaTo: "#8034e8",
  onCta: "#ffffff",
  // Welcome page primary button: white text at 6.7:1 on the violet.
  welcomeAction: {
    bg: "#7128d9",
    fg: "#fff8ee",
    hover: "#8034e8",
    pressed: "#5819b9",
  },
  // Unread badges and danger buttons: white text at 4.5:1.
  signup: "#c2560f",
  // Raised bottom Search tab (the former Scan tab). The icon has at least 4.5:1 contrast at every stop.
  goldFrom: "#5819b9",
  goldMid: "#7128d9",
  goldTo: "#8034e8",
  onGold: "#ffffff",
  // Darkest surface: header, hero and the offline shell.
  brandDark: "#17102b",
  // Tinted chips and selected rows.
  brandSoft: "rgba(255,255,255,0.09)",
  brandLine: "rgba(255,255,255,0.16)",
  bg: "#17102b",
  // Solid purple panels on the frame (no translucency, no blur).
  surface: "#24173f",
  surfaceStrong: "#312052",
  solid: "#20143a",
  solidStrong: "#2d1d4e",
  edgeTop: "rgba(255,255,255,0.26)",
  field: "#120b24",
  ink: "#ffffff",
  // Neutral disabled controls: 5.8:1 text on a flat surface (no dimmed gradient).
  disabledBg: "#2a1d45",
  disabledInk: "#c0b5d4",
  muted: "#c9c4d2",
  faint: "#b3a8c9",
  line: "rgba(255,255,255,0.16)",
  // Neutral notice surface (replaces yellow warnings).
  noticeBg: "rgba(255,255,255,0.07)",
  noticeInk: "#e3dfe6",
  // Success text on the purple background.
  limeInk: "#5ee6a8",
  limeSoft: "rgba(94,230,168,0.14)",
  danger: "#ff7a8a",
  // Destructive button background with white text (4.5:1).
  dangerStrong: "#d9344a",
  dangerSoft: "rgba(255,122,138,0.14)",
  magenta: "#ff8a6b",
  magentaSoft: "rgba(255,138,107,0.14)",
  // Secondary text on the purple header and hero.
  onDark: "#c9c4d2",
};
export const blue = theme.brand,
  ink = theme.ink,
  line = theme.line;
/**
 * White album sheets inside the purple frame. `ink`/`muted` are the print
 * colours on paper; `dash` is the perforated slot outline (3:1). Mint means
 * a sticker is stuck in, coral flags a duplicate, orange accents.
 */
export const paper = {
  sheet: "#f7f3ff",
  bright: "#ffffff",
  dim: "#e9e1f7",
  ink: "#21143d",
  muted: "#554a6b",
  faint: "#665b7d",
  line: "#d8cbea",
  dash: "#8b7aa8",
  orange: "#b34d0c",
  orangeBright: "#c2560f",
  mintBg: "#ddefe5",
  mintInk: "#1b6a43",
  coralBg: "#fbe4d8",
  coralInk: "#9a3a10",
};
/**
 * Euroleague Extra backs (owner photo, 19 Dec 2026): Rare S is a pale
 * orange head over a saturated orange body; Super-Rare SR is a silver-grey
 * head over a deep indigo-purple body. Tokens only — no Panini artwork,
 * logos or glitter texture. Text pairs keep at least 4.5:1 contrast.
 */
export const extraRarity = {
  rare: {
    head: "#ffe3c2",
    headInk: "#7a3405",
    body: "#b34d0c",
    bodyInk: "#ffffff",
    soft: "#fff3e4",
    ink: "#8a3a08",
    border: "#c2560f",
    accent: "#e67e22",
  },
  superRare: {
    head: "#d7dce6",
    headInk: "#24143f",
    body: "#2a1a47",
    bodyInk: "#ffffff",
    soft: "#24143f",
    ink: "#ffffff",
    muted: "#cfc8de",
    border: "#9aa7ba",
    accent: "#c7cedb",
  },
} as const;
/** Radius discipline: print corners stay tight; only pills are round. */
export const radius = { slot: 6, control: 10, card: 12, sheet: 16, pill: 999 };
/** Hard offset shadow, like a printed sheet lying on the purple frame. */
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
// Album palette: white paper pages, mint for collected, coral for duplicates.
// Colours only. No third-party marks, logos or artwork.
export const album = {
  page: paper.sheet,
  pageEdge: paper.line,
  empty: paper.dim,
  emptyEdge: paper.dash,
  emptyText: paper.muted,
  lime: "#7ee2b8",
  limeEdge: "#4fc995",
  magenta: "#ff8a6b",
  magentaEdge: "#ffab94",
  // Duplicate counts on the mint tile. Contrast with mint is above 4.5:1.
  red: "#8a1029",
};
const scanSize = 56;
// Align the raised Search tab label with the other tabs' 22px icons and 8px top inset.
const tabOffset = scanSize - 22 - 8;
// Signed-out welcome page (violet glass, Codex, 19 Dec 2026). Text tokens
// keep at least 4.5:1 on their surface: text, soft and muted on bg and on the
// glass panels; chipInk and chipInkOn on chip; cardInk on card. Decorative
// glows, gradients and shadows stay next to their component in Welcome.tsx.
export const welcome = {
  bg: "#100f20",
  text: "#fff6e8",
  soft: "#e3dfe6",
  muted: "#c9c4d2",
  accent: "#d4afff",
  // Glass panels: translucent with blur on the web, solid on native.
  glass: "#271e40",
  glassWeb: "rgba(36,23,65,0.54)",
  footer: "rgba(20,12,39,.84)",
  chip: "#eae1fa",
  chipLine: "#c4b5fd",
  chipInk: "#603199",
  chipInkOn: "#452571",
  card: "#fff8ef",
  cardInk: "#6634a1",
  dotOn: "#bd91ff",
  dotOff: "rgba(255,255,255,0.28)",
  // Phone frame around the app preview.
  device: "#04070d",
  deviceEdge: "#2c3a57",
  // Tinted sheets behind the album and spares previews (from, to).
  albumSheet: ["#f7f0e9", "#e9e1fa"],
  spareSheet: ["#e5e9f8", "#f4e9f5"],
} as const;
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
  // The paper sheet: album page on the purple frame.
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
    marginTop: 6,
    flexDirection: "row",
    paddingHorizontal: 19,
    paddingBottom: 7,
  },
  menuSurface: {
    position: "absolute",
    top: tabOffset - 7,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#0d1a30",
    borderTopWidth: 1,
    borderTopColor: "rgba(217,122,68,0.5)",
    shadowColor: "#000",
    shadowOpacity: 0.5,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: -6 },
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
    // As wide as the other tabs, so «Αναζήτηση» never breaks mid-word.
    flex: 1.08,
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
    // White means "active" only, so the inactive rim is violet on every edge.
    borderColor: theme.goldMid,
    shadowColor: theme.goldMid,
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
    elevation: 5,
    ...Platform.select({
      web: {
        // Dark notch keeps the bar edge from cutting behind the disc,
        // then a restrained violet glow and a soft drop shadow.
        boxShadow:
          "0 0 0 3px rgba(10,20,36,0.92), 0 0 10px rgba(233,196,106,0.25), 0 3px 6px rgba(0,0,0,0.4)",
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

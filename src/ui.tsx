import { Pressable, Text, View } from "react-native";
import { useId } from "react";
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";
import { styles as s, blue, ink, theme } from "./styles";
import { copy, type Language } from "./copy";

const paths = {
  home: "M3 10 12 3l9 7v10H15v-7H9v7H3z",
  albums: "M6 4h13v16H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM4 17q0-1 2-1h13M9 4v12",
  scan: "M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3M3 16v3q0 2 2 2h3m8 0h3q2 0 2-2v-3M4 12h16",
  trades: "M3 8h17l-5-5M21 16H4l5 5",
  profile: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0",
  plus: "M12 5v14M5 12h14",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  owned: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0Zm5 0 3 3 5-6",
  missing: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0Zm5 0h8",
  duplicates: "M8 8h13v13H8zM15 5V3H3v12h2",
  history: "M3 5v6h6M3 11a9 9 0 1 1 2 7M12 7v5l4 2",
  globe: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0Zm0 0h18M12 3q-8 9 0 18 8-9 0-18Z",
  right: "m9 6 6 6-6 6",
  left: "m15 6-6 6 6 6",
  chat: "M4 5h16v11H9l-5 4z",
  settings:
    "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm0-6v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1M5.6 18.4l2.1-2.1m8.6-8.6 2.1-2.1",
  logout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11",
  key: "M15 3a6 6 0 1 1-5.2 9L3 18.8V21h3v-2h2v-2h2l1.2-1.2A6 6 0 0 1 15 3Z",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  send: "M4 12 20 4l-6 16-3-7z",
  flag: "M5 21V4h11l-2 4 2 4H5",
  block: "M5.6 5.6l12.8 12.8M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0Z",
  check: "m5 12 5 5 9-10",
  friend:
    "M10 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM2 20a5 5 0 0 1 10 0M18 8v6m-3-3h6",
  close: "M6 6l12 12M18 6 6 18",
  bell: "M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zm4 4a2 2 0 0 0 4 0",
  down: "m6 9 6 6 6-6",
  eye: "M2 12q4-7 10-7t10 7q-4 7-10 7T2 12Zm7 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13h.01M12 11v5",
  hide: "M2 12q4-7 10-7t10 7q-4 7-10 7T2 12Zm7 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0M4 4l16 16",
};
export type Glyph = keyof typeof paths;
export function Icon({
  name,
  color = ink,
  size = 20,
}: {
  name: Glyph;
  color?: string;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={paths[name]}
        stroke={color}
        fill="none"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
// Same artwork as assets/favicon.svg, so the header matches the browser tab.
export function Mark({ size = 38 }: { size?: number }) {
  const line = "#101b40";
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Defs>
        <LinearGradient id="tradioFoil" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#ff6b4a" />
          <Stop offset="0.45" stopColor="#ffb14a" />
          <Stop offset="0.55" stopColor="#ffd36b" />
          <Stop offset="1" stopColor="#e8452c" />
        </LinearGradient>
      </Defs>
      <G stroke={line} strokeWidth={3} strokeLinejoin="round">
        <G transform="rotate(-24 29 28)">
          <Rect x="12" y="7" width="34" height="43" rx="5" fill="#fffdf8" />
          <Rect
            x="17"
            y="12"
            width="24"
            height="28"
            rx="2"
            fill="#7ae6c3"
            stroke="none"
          />
          <Path
            d="m29 14 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z"
            fill={line}
            stroke="none"
          />
        </G>
        <G transform="rotate(14 60 24)">
          <Rect x="42" y="3" width="36" height="43" rx="5" fill="#fffdf8" />
          <Rect
            x="47"
            y="8"
            width="26"
            height="29"
            rx="2"
            fill="#ffc53d"
            stroke="none"
          />
          <Circle cx="60" cy="21" r="10" fill="#ff7747" strokeWidth={2} />
          <Path
            d="M50 21h20M60 11v20M53 14q8 7 0 14M67 14q-8 7 0 14"
            fill="none"
            strokeWidth={1.6}
          />
        </G>
        <G transform="rotate(-6 48 59)">
          <Path
            d="M12 30l9-5 9 6 9-6 9 6 9-6 9 6 9-6 9 5v59H12Z"
            fill="url(#tradioFoil)"
            strokeWidth={4}
          />
          <Path
            d="M26 82 54 30l3-2 5 4-27 50Zm15 0 26-49 6-4-27 53Z"
            fill="#ffffff"
            opacity={0.3}
            stroke="none"
          />
          <Path d="M14 81h68v6H14Z" fill="#bc381f" stroke="none" />
          <Path d="M14 81h68" stroke="#ffe093" strokeWidth={2} />
          <Path
            d="M25 43h29v-7l17 12-17 12v-7H25ZM71 62H42v-7L25 67l17 12v-7h29Z"
            fill={line}
            stroke="none"
          />
        </G>
      </G>
    </Svg>
  );
}
export function BackButton({
  lang,
  action,
}: {
  lang: Language;
  action: () => void;
}) {
  const label = copy[lang].back;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={action}
      style={(state) => [
        s.row,
        {
          // Without wrapping, the label sits in the middle of the 44 px target.
          flexWrap: "nowrap",
          minHeight: 44,
          minWidth: 44,
          paddingHorizontal: 10,
          gap: 6,
          alignSelf: "flex-start",
          borderRadius: 10,
        },
        // The keyboard ring comes from the shared :focus-visible rule, so a
        // mouse click or tap does not draw a box around the button.
        state.pressed && { backgroundColor: theme.brandSoft },
      ]}
    >
      <Icon name="left" color={theme.ink} size={18} />
      <Text style={s.strong}>{label}</Text>
    </Pressable>
  );
}

/** Gradient fill clipped to the button's own radius. */
export function CtaGradient({
  radius = 999,
  gold = false,
  glass = false,
}: {
  radius?: number;
  gold?: boolean;
  /** Platinum glass: silver gradient, a top sheen, a diagonal glint and a white rim. */
  glass?: boolean;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  if (glass) return <GlassFill id={id} radius={radius} />;
  const [from, mid, to] = gold
    ? [theme.goldFrom, theme.goldMid, theme.goldTo]
    : [theme.ctaFrom, theme.ctaMid, theme.ctaTo];
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        borderRadius: radius,
        overflow: "hidden",
      }}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={from} />
            <Stop offset="0.55" stopColor={mid} />
            <Stop offset="1" stopColor={to} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
const fill = {
  position: "absolute",
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
} as const;

/** Vertical or horizontal fade drawn with SVG, sized to its parent. */
function Fade({
  id,
  stops,
  horizontal = false,
}: {
  id: string;
  stops: [number, string, number][];
  horizontal?: boolean;
}) {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      <Defs>
        <LinearGradient
          id={id}
          x1="0"
          y1="0"
          x2={horizontal ? "1" : "0"}
          y2={horizontal ? "0" : "1"}
        >
          {stops.map(([offset, color, opacity]) => (
            <Stop
              key={offset}
              offset={String(offset)}
              stopColor={color}
              stopOpacity={opacity}
            />
          ))}
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="100" fill={`url(#${id})`} />
    </Svg>
  );
}

/** The welcome page's platinum glass call to action (owner's pick #50, 18 Dec 2026). */
function GlassFill({ id, radius }: { id: string; radius: number }) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[fill, { borderRadius: radius, overflow: "hidden" }]}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={fill}
      >
        <Defs>
          <LinearGradient id={`${id}b`} x1="0.3" y1="0" x2="0.7" y2="1">
            <Stop offset="0" stopColor="#f0f2f6" />
            <Stop offset="0.5" stopColor="#c8ced8" />
            <Stop offset="1" stopColor="#969eaa" />
          </LinearGradient>
          <LinearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.5" stopColor="#1e2633" stopOpacity={0} />
            <Stop offset="1" stopColor="#1e2633" stopOpacity={0.22} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill={`url(#${id}b)`} />
        <Rect x="0" y="0" width="100" height="100" fill={`url(#${id}s)`} />
      </Svg>
      <View
        style={{
          position: "absolute",
          top: "-40%",
          bottom: "-40%",
          left: "22%",
          width: 26,
          transform: [{ rotate: "22deg" }],
        }}
      >
        <Fade
          id={`${id}g`}
          horizontal
          stops={[
            [0, "#ffffff", 0],
            [0.5, "#ffffff", 0.55],
            [1, "#ffffff", 0],
          ]}
        />
      </View>
      <View
        style={{
          position: "absolute",
          top: 3,
          left: "10%",
          right: "10%",
          height: "42%",
          borderRadius: radius,
          overflow: "hidden",
        }}
      >
        <Fade
          id={`${id}h`}
          stops={[
            [0, "#ffffff", 0.8],
            [1, "#ffffff", 0],
          ]}
        />
      </View>
      <View
        style={[
          fill,
          {
            borderRadius: radius,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.95)",
          },
        ]}
      />
    </View>
  );
}

/**
 * Keyboard focus ring for every button, link and tab on the web. The ring sits
 * 3px off the control, so it is drawn on the navy page (white on #0a1424, 18:1)
 * rather than on the control's own fill, whatever the fill colour.
 */
if (
  typeof document !== "undefined" &&
  !document.getElementById("tradio-focus")
) {
  const style = document.createElement("style");
  style.id = "tradio-focus";
  style.textContent = `[role="button"]:focus-visible,[role="tab"]:focus-visible,[role="link"]:focus-visible,a:focus-visible{outline:2px solid ${theme.ink} !important;outline-offset:3px !important}`;
  document.head.appendChild(style);
}

export function Button({
  label,
  action,
  active,
  disabled,
  hint,
  icon,
  link = false,
  colors,
  wide = false,
  trailing,
  cta: ctaProp = false,
}: {
  label: string;
  action: () => void;
  active?: boolean;
  disabled?: boolean;
  hint?: string;
  icon?: Glyph;
  link?: boolean;
  /** Overrides the background, text and border colours. */
  colors?: { bg: string; fg: string; border?: string };
  /** Full-width call to action, taller with larger text. */
  wide?: boolean;
  /** Icon after the label, e.g. an arrow for "next". */
  trailing?: Glyph;
  /** Orange gradient primary action, even when not full width. */
  cta?: boolean;
}) {
  const cta = Boolean((ctaProp || (active && wide)) && !colors);
  const fg = disabled
    ? theme.disabledInk
    : (colors?.fg ??
      (cta ? theme.onCta : active ? theme.onBrand : link ? blue : ink));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hint ?? label}
      accessibilityState={{ disabled, selected: active }}
      disabled={disabled}
      onPress={action}
      style={(state) => [
        s.button,
        { maxWidth: "100%" },
        active && s.primary,
        cta && {
          backgroundColor: theme.ctaTo,
          borderColor: theme.ctaTo,
          shadowColor: theme.ctaTo,
          shadowOpacity: 0.35,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
        },
        link && s.link,
        colors && {
          backgroundColor: colors.bg,
          borderColor: colors.border ?? colors.bg,
        },
        wide && { alignSelf: "stretch", minHeight: 52, borderRadius: 14 },
        state.pressed && !disabled && { opacity: 0.55 },
        disabled && {
          backgroundColor: theme.disabledBg,
          borderColor: theme.disabledBg,
          shadowOpacity: 0,
        },
      ]}
    >
      {cta && !disabled && <CtaGradient radius={wide ? 14 : 12} />}
      {icon && <Icon name={icon} color={fg} size={18} />}
      <Text
        style={[
          s.strong,
          { color: fg, flexShrink: 1, textAlign: "center" },
          wide && { fontSize: 16 },
        ]}
      >
        {label}
      </Text>
      {trailing && <Icon name={trailing} color={fg} size={18} />}
    </Pressable>
  );
}
export function Badge({
  name,
  color = blue,
  bg = theme.brandSoft,
}: {
  name: Glyph;
  color?: string;
  bg?: string;
}) {
  return (
    <View style={[s.badge, { backgroundColor: bg }]}>
      <Icon name={name} color={color} size={22} />
    </View>
  );
}

/** Neutral notice with an info glyph; replaces yellow warning banners. */
export function Notice({ text }: { text: string }) {
  return (
    <View
      style={{
        flexDirection: "row",
        gap: 10,
        alignItems: "flex-start",
        backgroundColor: theme.noticeBg,
        borderWidth: 1,
        borderColor: theme.line,
        borderTopColor: theme.edgeTop,
        padding: 12,
        borderRadius: 12,
      }}
    >
      <Icon name="info" color={theme.noticeInk} size={18} />
      <Text
        style={{
          flex: 1,
          color: theme.noticeInk,
          fontSize: 13,
          lineHeight: 19,
        }}
      >
        {text}
      </Text>
    </View>
  );
}

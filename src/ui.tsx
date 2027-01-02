import {
  AccessibilityInfo,
  Animated,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { useEffect, useId, useRef } from "react";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { styles as s, blue, ink, theme } from "./styles";
import { copy, type Language } from "./copy";
import { PackMark } from "./PackScene";

const paths = {
  home: "M3 10 12 3l9 7v10H15v-7H9v7H3z",
  albums: "M6 4h13v16H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM4 17q0-1 2-1h13M9 4v12",
  scan: "M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3M3 16v3q0 2 2 2h3m8 0h3q2 0 2-2v-3M4 12h16",
  trades: "M3 8h17l-5-5M21 16H4l5 5",
  profile: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0",
  share: "M12 15V2M7 7l5-5 5 5M4 13v8h16v-8",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  entry: "M4 6h11M4 12h7M4 18h7M17 12v8m-4-4h8",
  refresh: "M4 12a8 8 0 0 1 14-5.3M20 4v5h-5M20 12a8 8 0 0 1-14 5.3M4 20v-5h5",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  owned: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0Zm5 0 3 3 5-6",
  missing: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0Zm5 0h8",
  duplicates: "M8 8h13v13H8zM15 5V3H3v12h2",
  history: "M3 5v6h6M3 11a9 9 0 1 1 2 7M12 7v5l4 2",
  globe: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0Zm0 0h18M12 3q-8 9 0 18 8-9 0-18Z",
  right: "m9 6 6 6-6 6",
  left: "m15 6-6 6 6 6",
  chat: "M4 5h16v11H9l-5 4z",
  spark: "M11 3q1 7 8 8-7 1-8 8-1-7-8-8 7-1 8-8ZM19 2v4m-2-2h4M19 17v4m-2-2h4",
  settings:
    "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM10.2 3h3.6l.5 2.6 1.9 1.1 2.5-.9 1.8 3.1-2 1.7v2.8l2 1.7-1.8 3.1-2.5-.9-1.9 1.1-.5 2.6h-3.6l-.5-2.6-1.9-1.1-2.5.9-1.8-3.1 2-1.7v-2.8l-2-1.7 1.8-3.1 2.5.9 1.9-1.1Z",
  logout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11",
  key: "M15 3a6 6 0 1 1-5.2 9L3 18.8V21h3v-2h2v-2h2l1.2-1.2A6 6 0 0 1 15 3Z",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  send: "M4 12 20 4l-6 16-3-7z",
  flag: "M5 21V4h11l-2 4 2 4H5",
  block: "M5.6 5.6l12.8 12.8M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0Z",
  check: "m5 12 5 5 9-10",
  unfriend: "M10 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM2 20a5 5 0 0 1 10 0M15 11h6",
  friend:
    "M10 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM2 20a5 5 0 0 1 10 0M18 8v6m-3-3h6",
  close: "M6 6l12 12M18 6 6 18",
  bell: "M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zm4 4a2 2 0 0 0 4 0",
  bellOff:
    "M8.5 6.2A6 6 0 0 1 18 11v4M6 9.5V16l-2 2h14M10 20a2 2 0 0 0 4 0M4 4l16 16",
  down: "m6 9 6 6 6-6",
  up: "m6 15 6-6 6 6",
  eye: "M2 12q4-7 10-7t10 7q-4 7-10 7T2 12Zm7 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13h.01M12 11v5",
  search: "M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12Zm4.5 10.5L20 20",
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
// The header mark is the welcome page's foil pack. assets/favicon.svg and the
// web app icons are generated from the same geometry by scripts/mark-svg.mjs
// and scripts/icons.mjs, so the header matches the browser tab.
export { PackMark as Mark } from "./PackScene";

/**
 * Full-screen loading state: the pack mark pulsing gently, centred. It matches
 * the static #boot mark that scripts/pwa.mjs puts in the HTML shell, so the
 * hand-over from the document to the app does not flash.
 */
export function LoadingMark({ lang }: { lang: Language }) {
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let loop: Animated.CompositeAnimation | undefined;
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled || reduce) return;
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(opacity, {
            toValue: 0.55,
            duration: 700,
            useNativeDriver: Platform.OS !== "web",
          }),
          Animated.timing(opacity, {
            toValue: 1,
            duration: 700,
            useNativeDriver: Platform.OS !== "web",
          }),
        ]),
      );
      loop.start();
    });
    return () => {
      cancelled = true;
      loop?.stop();
    };
  }, [opacity]);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={copy[lang].loading}
      style={{
        flex: 1,
        minHeight: 240,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Animated.View style={{ opacity }}>
        <PackMark size={72} />
      </Animated.View>
    </View>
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
          borderRadius: 24,
          borderWidth: 1,
          borderColor: "rgba(224,210,255,.35)",
          backgroundColor: "rgba(117,87,172,.3)",
          ...(Platform.OS === "web" && {
            backdropFilter: "blur(18px) saturate(155%)",
            WebkitBackdropFilter: "blur(18px) saturate(155%)",
            backgroundImage:
              "linear-gradient(145deg,#ffffff21,#ffffff03 56%,#bc9fff14)",
            boxShadow: "inset 0 1px 0 #ffffff35,0 3px 10px #0f042b22",
          }),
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

/** Dismisses a panel that hangs over the page. */
export function CloseButton({
  label,
  action,
}: {
  label: string;
  action: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={action}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: pressed ? theme.brandSoft : "transparent",
      })}
    >
      <Icon name="close" color={theme.muted} size={20} />
    </Pressable>
  );
}

/** Gradient fill clipped to the button's own radius. */
export function CtaGradient({
  radius = 999,
  search,
}: {
  radius?: number;
  search?: "idle" | "active";
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [from, mid, to] =
    search === "active"
      ? theme.searchFaceActive
      : search === "idle"
        ? theme.searchFace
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
        // Icons are unpositioned SVGs, so a gradient at 0 would paint over them.
        zIndex: -1,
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
/**
 * Keyboard focus ring for every interactive control on the web. Dual ring:
 * deep orange outline (4.5:1 on white paper) with a white outer shadow, so
 * it stays visible on both the navy frame and the paper sheets.
 */
if (
  typeof document !== "undefined" &&
  !document.getElementById("tradio-focus")
) {
  const style = document.createElement("style");
  style.id = "tradio-focus";
  style.textContent = `[role="button"]:focus-visible,[role="tab"]:focus-visible,[role="link"]:focus-visible,[role="checkbox"]:focus-visible,[role="radio"]:focus-visible,[role="switch"]:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:2px solid #c2560f !important;outline-offset:2px !important;box-shadow:0 0 0 4px #ffffff !important}
/* Access has its own password visibility button. */
#access-password::-ms-reveal,#access-repeat::-ms-reveal{display:none}
/* The assistant's own ring: light violet for the dark glass, deep violet inside it for the white sheets. */
#collector-agent :focus-visible,#collector-agent-open:focus-visible{outline:2px solid #c496ff !important;outline-offset:2px !important;box-shadow:0 0 0 2px #5819b9 !important}
#sticker-search:focus-visible{outline:none !important;box-shadow:none !important}`;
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
  pill = false,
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
  /** Rounded secondary action, beside others in one row. */
  pill?: boolean;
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
          shadowColor: "#000000",
          shadowOpacity: 0.45,
          shadowRadius: 0,
          shadowOffset: { width: 4, height: 4 },
        },
        link && s.link,
        colors && {
          backgroundColor: colors.bg,
          borderColor: colors.border ?? colors.bg,
        },
        wide && { alignSelf: "stretch", minHeight: 52, borderRadius: 14 },
        pill && { borderRadius: 22, paddingHorizontal: 12 },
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
/** A round action without text. The label is its accessible name. */
export function IconButton({
  icon,
  label,
  action,
  color = ink,
  disabled = false,
}: {
  icon: Glyph;
  label: string;
  action: () => void;
  color?: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={action}
      style={({ pressed }) => [
        s.button,
        { width: 44, height: 44, borderRadius: 22, paddingHorizontal: 0 },
        (pressed || disabled) && { opacity: 0.55 },
      ]}
    >
      <Icon name={icon} color={color} size={20} />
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
        borderLeftWidth: 4,
        borderLeftColor: theme.orange,
        padding: 12,
        borderRadius: 10,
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

import { Pressable, Text, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { styles as s, blue, ink, theme, album } from "./styles";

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
  down: "m6 9 6 6 6-6",
  eye: "M2 12q4-7 10-7t10 7q-4 7-10 7T2 12Zm7 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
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
export function Mark({
  front = blue,
  back = album.lime,
}: { front?: string; back?: string } = {}) {
  return (
    <Svg width={38} height={38} viewBox="0 0 40 40">
      <Rect
        x="4"
        y="6"
        width="26"
        height="31"
        rx="6"
        rotation={-12}
        origin="17,21"
        fill={back}
      />
      <Rect
        x="10"
        y="3"
        width="27"
        height="31"
        rx="6"
        rotation={8}
        origin="23,19"
        fill={front}
      />
      <Path
        d="M16 15h14l-4-4M30 22H16l4 4"
        stroke="white"
        fill="none"
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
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
}) {
  const fg = colors?.fg ?? (active ? "white" : link ? blue : ink);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hint ?? label}
      accessibilityState={{ disabled, selected: active }}
      disabled={disabled}
      onPress={action}
      style={({ pressed }) => [
        s.button,
        active && s.primary,
        link && s.link,
        colors && {
          backgroundColor: colors.bg,
          borderColor: colors.border ?? colors.bg,
        },
        wide && { alignSelf: "stretch", minHeight: 52, borderRadius: 14 },
        (pressed || disabled) && { opacity: 0.55 },
      ]}
    >
      {icon && <Icon name={icon} color={fg} size={18} />}
      <Text style={[s.strong, { color: fg }, wide && { fontSize: 16 }]}>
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

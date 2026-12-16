import { Pressable, Text, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { styles as s, blue, ink } from "./styles";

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
};
type Glyph = keyof typeof paths;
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
export function Mark() {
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
        fill="#9db5ff"
      />
      <Rect
        x="10"
        y="3"
        width="27"
        height="31"
        rx="6"
        rotation={8}
        origin="23,19"
        fill={blue}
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
        (pressed || disabled) && { opacity: 0.55 },
      ]}
    >
      {icon && <Icon name={icon} color={fg} size={18} />}
      <Text style={[s.strong, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}
export function Badge({
  name,
  color = blue,
  bg = "#edf1ff",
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

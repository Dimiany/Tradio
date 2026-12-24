import { Pressable, View, Text } from "react-native";
import { expo } from "../app.json";
import type { Strings } from "./copy";
import { styles as s, motion, theme } from "./styles";
import { Mark, Icon } from "./ui";
import { cream, secondary, glass } from "./WelcomeStyles";

export function Logo({
  size = 21,
  tagline,
  home,
}: {
  size?: number;
  tagline?: string;
  /** Pressing the logo opens the start of the welcome page. */
  home: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={expo.name}
      onPress={home}
      style={[
        s.row,
        {
          gap: 6,
          flexWrap: "nowrap",
          flexShrink: tagline ? 1 : 0,
          minHeight: 44,
        },
      ]}
    >
      <Mark />
      <View style={{ flexShrink: 1, gap: 2 }}>
        <Text
          numberOfLines={1}
          style={[s.logo, { color: cream, fontSize: size }]}
        >
          {expo.name}
        </Text>
        {!!tagline && (
          <Text style={{ color: secondary, fontSize: 13.5, lineHeight: 18 }}>
            {tagline}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

export function HeaderPill({
  icon,
  label,
  accessibilityLabel,
  onPress,
}: {
  icon: "globe" | "profile";
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({
        pressed,
        hovered,
      }: {
        pressed: boolean;
        hovered?: boolean;
      }) => [
        s.pill,
        motion,
        glass,
        { paddingHorizontal: 11 },
        hovered && { backgroundColor: theme.surfaceStrong },
        pressed && { opacity: 0.6 },
      ]}
    >
      <Icon name={icon} size={16} color={cream} />
      <Text style={{ color: cream, fontWeight: "700", fontSize: 13 }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function LanguagePill({
  t,
  toggle,
}: {
  t: Strings;
  toggle: () => void;
}) {
  return (
    <HeaderPill
      icon="globe"
      label={t.shortLanguage}
      accessibilityLabel={t.otherLanguage}
      onPress={toggle}
    />
  );
}

export type Jump = "about" | "spares" | "contact";

/** Section links: text in the desktop header, a chip row on phones. */
/** Section links in the desktop header. */
export function NavLinks({
  t,
  jump,
}: {
  t: Strings;
  jump: (to: Jump) => void;
}) {
  const links: [Jump, string][] = [
    ["spares", t.navSpares],
    ["about", t.navAbout],
    ["contact", t.navContact],
  ];
  const items = links.map(([key, label]) => (
    <Pressable
      key={key}
      accessibilityRole="link"
      onPress={() => jump(key)}
      style={({
        pressed,
        hovered,
      }: {
        pressed: boolean;
        hovered?: boolean;
      }) => [
        motion,
        {
          minHeight: 44,
          justifyContent: "center",
          paddingHorizontal: 4,
          borderRadius: 8,
        },
        hovered && { opacity: 0.75 },
        pressed && { opacity: 0.6 },
      ]}
    >
      <Text
        style={{
          color: secondary,
          fontSize: 14.5,
          fontWeight: "600",
        }}
      >
        {label}
      </Text>
    </Pressable>
  ));
  return (
    <View
      accessibilityRole="navigation"
      accessibilityLabel={t.navLabel}
      style={[s.row, { gap: 22, flexWrap: "nowrap" }]}
    >
      {items}
    </View>
  );
}

import { useEffect, useState } from "react";
import { BackHandler, Platform, Pressable, Text, View } from "react-native";
import { expo } from "../app.json";
import { styles as s, theme, album } from "./styles";
import { Icon, Mark } from "./ui";
import type { Strings } from "./copy";

/** Tabs in the bottom bar (phones) and the header (desktop). */
export const mainTabs = ["home", "albums", "scan", "trades", "chat"] as const;
/** Every route. Profile and settings open from the user menu, terms and privacy from the footer. */
const routes = [
  ...mainTabs,
  "profile",
  "settings",
  "terms",
  "privacy",
] as const;
export type Tab = (typeof routes)[number];
export type Route = { tab: Tab; param?: string };

const parse = (): Route => {
  if (Platform.OS !== "web" || typeof window === "undefined")
    return { tab: "home" };
  const [name, param] = window.location.hash.slice(1).split("/");
  const tab = routes.find((r) => r === name) ?? "home";
  return { tab, param: param ? decodeURIComponent(param) : undefined };
};
const hash = ({ tab, param }: Route) =>
  "#" + tab + (param ? "/" + encodeURIComponent(param) : "");

export function useNavigation() {
  const [route, setRoute] = useState<Route>(parse);
  function go(tab: Tab, param?: string) {
    const next = { tab, param };
    if (Platform.OS === "web" && window.location.hash !== hash(next))
      window.location.hash = hash(next);
    setRoute(next);
  }
  useEffect(() => {
    if (Platform.OS === "web") {
      const sync = () => setRoute(parse());
      window.addEventListener("hashchange", sync);
      return () => window.removeEventListener("hashchange", sync);
    }
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (route.tab === "home") return false;
      setRoute(route.param ? { tab: route.tab } : { tab: "home" });
      return true;
    });
    return () => listener.remove();
  }, [route]);
  return { ...route, go };
}

export function Navigation({
  tab,
  go,
  compact,
  t,
  toggle,
  user,
  unread,
  bare,
}: {
  tab: Tab;
  go: (tab: Tab) => void;
  compact: boolean;
  t: Strings;
  toggle: () => void;
  /** The user button: avatar and name, or a sign-in prompt for guests. */
  user: React.ReactNode;
  unread: number;
  /** Logo and language only, for the signed-out welcome page. */
  bare?: boolean;
}) {
  const tabs = mainTabs.map((name) => {
    const active = name === tab;
    const label = t[name];
    const count = name === "chat" && unread > 0 ? unread : 0;
    const desktop = !compact;
    const color = desktop
      ? active
        ? album.lime
        : theme.onDark
      : active
        ? theme.brand
        : theme.muted;
    return (
      <Pressable
        key={name}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        accessibilityLabel={count ? `${label}, ${count} ${t.unread}` : label}
        onPress={() => go(name)}
        style={({ pressed }) => [
          s.nav,
          compact
            ? { flex: 1 }
            : { paddingHorizontal: 12, flexDirection: "row" },
          desktop && active && { backgroundColor: "rgba(255,255,255,0.12)" },
          pressed && { opacity: 0.6 },
        ]}
      >
        <View>
          {compact && active && (
            <View
              style={{
                position: "absolute",
                top: -4,
                left: -14,
                right: -14,
                bottom: -4,
                borderRadius: 14,
                backgroundColor: theme.brandSoft,
              }}
            />
          )}
          <View style={{ zIndex: 1 }}>
            <Icon name={name} size={compact ? 22 : 18} color={color} />
          </View>
          {!!count && (
            <View
              style={{
                position: "absolute",
                top: -6,
                right: -10,
                minWidth: 18,
                height: 18,
                borderRadius: 9,
                paddingHorizontal: 4,
                backgroundColor: theme.danger,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ color: "white", fontSize: 11, fontWeight: "800" }}>
                {count > 99 ? "99+" : count}
              </Text>
            </View>
          )}
        </View>
        <Text
          style={{
            color,
            fontSize: compact ? 11 : 15,
            fontWeight: active ? "700" : "500",
            textAlign: "center",
          }}
        >
          {label}
        </Text>
      </Pressable>
    );
  });
  const bar = (
    <View style={s.header}>
      <View
        style={[
          s.body,
          s.between,
          { paddingVertical: compact ? 8 : 12, flexWrap: "nowrap" },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={expo.name}
          onPress={() => go("home")}
          style={[s.row, { gap: 8, flexWrap: "nowrap", flexShrink: 1 }]}
        >
          <Mark />
          <Text
            numberOfLines={1}
            style={[s.logo, { fontSize: compact ? 18 : 21, color: "white" }]}
          >
            {expo.name}
          </Text>
        </Pressable>
        {!compact && !bare && <View style={[s.row, { gap: 2 }]}>{tabs}</View>}
        <View style={[s.row, { gap: 8, flexWrap: "nowrap" }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.otherLanguage}
            onPress={toggle}
            style={({ pressed }) => [s.pill, pressed && { opacity: 0.6 }]}
          >
            <Icon name="globe" size={16} color="white" />
            <Text style={{ color: "white", fontWeight: "700", fontSize: 13 }}>
              {t.shortLanguage}
            </Text>
          </Pressable>
          {!bare && user}
        </View>
      </View>
    </View>
  );
  return {
    bar,
    bottom: compact && !bare ? <View style={s.menu}>{tabs}</View> : null,
  };
}

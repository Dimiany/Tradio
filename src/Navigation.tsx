import { useMenuInset } from "./iphoneViewport";
import { useEffect, useRef, useState } from "react";
import { useWindowDimensions } from "react-native";
import { BackHandler, Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { expo } from "../app.json";
import { styles as s, theme, motion } from "./styles";
import { CtaGradient, Icon, Mark } from "./ui";
import type { Strings } from "./copy";

/** Tabs in the bottom bar (phones) and the header (desktop). */
export const mainTabs = ["home", "albums", "search", "trades", "chat"] as const;
/**
 * Every route. Profile and settings open from the user menu, terms and privacy
 * from the footer. Login and signup are the signed-out account screens; reset
 * is where the password reset email link lands (#reset/<token>).
 */
const routes = [
  ...mainTabs,
  "login",
  "signup",
  "reset",
  "confirm",
  "profile",
  "settings",
  "support",
  "contact",
  "terms",
  "privacy",
] as const;
export type Tab = (typeof routes)[number];
export type Route = { tab: Tab; param?: string };

const parse = (): Route => {
  if (Platform.OS !== "web" || typeof window === "undefined")
    return { tab: "home" };
  const [name, param] = window.location.hash.replace(/^#\/?/, "").split("/");
  if (
    name === "trades" &&
    param &&
    /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(param)
  )
    return { tab: "trades", param: "detail:" + param };
  if (name === "scan")
    window.history.replaceState(
      window.history.state,
      "",
      "#search" + (param ? "/" + param : ""),
    );
  // The Scan tab became Search (19 Dec 2026); old links still land there.
  const tab =
    name === "scan" ? "search" : (routes.find((r) => r === name) ?? "home");
  try {
    return { tab, param: param ? decodeURIComponent(param) : undefined };
  } catch {
    return { tab };
  }
};
const hash = ({ tab, param }: Route) =>
  "#" + tab + (param ? "/" + encodeURIComponent(param) : "");

export function useNavigation() {
  const [route, setRoute] = useState<Route>(parse);
  const stack = useRef<Route[]>([]);
  function go(tab: Tab, param?: string) {
    const next = { tab, param };
    if (hash(next) === hash(route)) return;
    if (Platform.OS === "web") {
      // An email link works once: signing in must return home, not to it.
      if (route.tab === "reset" || route.tab === "confirm")
        window.history.replaceState(null, "", "#home");
      // Only our own pushes have a known in-app predecessor. A pasted
      // deep link can have arbitrary external browser history behind it.
      window.history.pushState({ tradioBack: true }, "", hash(next));
    } else stack.current.push(route);
    setRoute(next);
  }
  function back() {
    const parent: Route = {
      tab:
        route.param &&
        (route.tab === "chat" ||
          route.tab === "trades" ||
          route.tab === "albums")
          ? route.tab
          : "home",
    };
    if (Platform.OS === "web") {
      if (window.history.state?.tradioBack === true) {
        window.history.back();
        return;
      }
      window.history.replaceState(null, "", hash(parent));
    }
    setRoute(stack.current.pop() ?? parent);
  }
  useEffect(() => {
    if (Platform.OS === "web") {
      const sync = () => setRoute(parse());
      window.addEventListener("popstate", sync);
      window.addEventListener("hashchange", sync);
      return () => {
        window.removeEventListener("popstate", sync);
        window.removeEventListener("hashchange", sync);
      };
    }
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (route.tab === "home") return false;
      back();
      return true;
    });
    return () => listener.remove();
  }, [route]);
  return { ...route, go, back };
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
  const [barHeight, setBarHeight] = useState(0);
  const insets = useSafeAreaInsets();
  const paddingBottom = useMenuInset(
    compact && !bare,
    insets.top,
    insets.bottom,
  );
  const { width } = useWindowDimensions();
  // Greek labels need every pixel on small phones: «Ανταλλαγές» is 65 px in
  // bold at 12 px but «Αρχική» only 38. Below 380 px the bar drops its side
  // padding and each tab takes the width of its label instead of an equal
  // share, so no label breaks mid-word at 320 px and text stays 12 px (S-13).
  const narrow = width < 380;
  const fit = narrow && { flexGrow: 1, flexShrink: 1, flexBasis: "auto" };
  const tabs = mainTabs.map((name) => {
    const active = name === tab;
    const label = t[name];
    const displayLabel = compact && name === "albums" ? t.albumsShort : label;
    const count = name === "chat" && unread > 0 ? unread : 0;
    const color = active
      ? theme.ink
      : compact && name === "search"
        ? theme.searchRingActive
        : theme.muted;
    const tabLabel = (
      <Text
        numberOfLines={compact ? 3 : 1}
        style={{
          maxWidth: "100%",
          color,
          fontSize: compact ? 12 : 15,
          letterSpacing: narrow ? -0.4 : 0,
          fontWeight: active ? "700" : "500",
          textAlign: "center",
        }}
      >
        {displayLabel}
      </Text>
    );
    if (compact && name === "search") {
      return (
        <Pressable
          key={name}
          accessibilityRole="button"
          accessibilityState={{ selected: active }}
          aria-current={active ? "page" : undefined}
          accessibilityLabel={label}
          onPress={() => go(name)}
          style={({ pressed }) => [
            s.searchTab,
            motion,
            pressed && { transform: [{ scale: 0.94 }] },
          ]}
        >
          <View
            testID="search-disc"
            style={[s.searchDisc, motion, active && s.searchSelected]}
          >
            <CtaGradient search={active ? "active" : "idle"} />
            <View style={{ zIndex: 1 }}>
              <Icon name={name} size={34} color={theme.ink} />
            </View>
          </View>
          {tabLabel}
        </Pressable>
      );
    }
    return (
      <Pressable
        key={name}
        accessibilityRole="button"
        aria-current={active ? "page" : undefined}
        accessibilityState={{ selected: active }}
        accessibilityLabel={count ? `${label}, ${count} ${t.unread}` : label}
        onPress={() => go(name)}
        style={({
          pressed,
          hovered,
        }: {
          pressed: boolean;
          hovered?: boolean;
        }) => [
          s.nav,
          compact
            ? [s.menuTab, fit]
            : {
                paddingHorizontal: width < 1100 ? 5 : 14,
                flexDirection: "row",
                borderRadius: 10,
              },
          { borderWidth: 1, borderColor: "transparent", ...motion },
          hovered && !active && { backgroundColor: theme.brandSoft },
          active && {
            backgroundColor: theme.surfaceStrong,
            borderColor: "transparent",
          },
          pressed && { transform: [{ scale: 0.94 }] },
        ]}
      >
        <View>
          <Icon name={name} size={compact ? 22 : 18} color={color} />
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
                backgroundColor: theme.signup,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ color: "white", fontSize: 12, fontWeight: "800" }}>
                {count > 99 ? "99+" : count}
              </Text>
            </View>
          )}
        </View>
        {tabLabel}
      </Pressable>
    );
  });
  const bar = (
    <View
      style={[
        s.header,
        {
          borderBottomWidth: 2,
          borderColor: "rgba(240,136,74,0.35)",
          backgroundColor: theme.brandDark,
          zIndex: 5,
        },
      ]}
    >
      <View
        style={[
          s.body,
          s.between,
          {
            paddingTop: compact ? 10 : 14,
            paddingBottom: compact ? 10 : 14,
            flexWrap: "nowrap",
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={expo.name}
          onPress={() => go("home")}
          style={[
            s.row,
            {
              gap: narrow ? 5 : 10,
              flexWrap: "nowrap",
              flexShrink: 1,
              minHeight: 44,
            },
          ]}
        >
          <Mark />
          <Text
            numberOfLines={1}
            style={[s.logo, { fontSize: compact ? 19 : 21 }]}
          >
            {expo.name}
          </Text>
        </Pressable>
        {!compact && !bare && <View style={[s.row, { gap: 4 }]}>{tabs}</View>}
        <View style={[s.row, { gap: 8, flexWrap: "nowrap" }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.otherLanguage}
            onPress={toggle}
            style={({
              pressed,
              hovered,
            }: {
              pressed: boolean;
              hovered?: boolean;
            }) => [
              s.pill,
              { minWidth: 44, justifyContent: "center" },
              motion,
              hovered && { backgroundColor: theme.brandSoft },
              pressed && { opacity: 0.6 },
            ]}
          >
            {!narrow && <Icon name="globe" size={16} color={theme.ink} />}
            <Text style={{ color: theme.ink, fontWeight: "700", fontSize: 13 }}>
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
    bottom:
      compact && !bare ? (
        <View
          testID="bottom-menu"
          style={[
            s.menu,
            { paddingBottom },
            narrow && { paddingHorizontal: width < 350 ? 0 : 4 },
          ]}
          onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}
        >
          <View pointerEvents="none" style={s.menuSurface} />
          <View style={s.menuSide}>{tabs.slice(0, 2)}</View>
          {tabs[2]}
          <View style={s.menuSide}>{tabs.slice(3)}</View>
        </View>
      ) : null,
    // The bar itself fills the home-indicator area; overlays use its full height.
    clearance: compact && !bare ? barHeight : 0,
  };
}

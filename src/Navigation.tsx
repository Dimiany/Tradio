import { useEffect, useState } from "react";
import { BackHandler, Platform, Pressable, Text, View } from "react-native";
import { expo } from "../app.json";
import { blue, ink, styles as s } from "./styles";
import { Button, Icon, Mark } from "./ui";
import type { Strings } from "./copy";
const tabs = ["home", "albums", "scan", "trades", "profile"] as const;
export type Tab = (typeof tabs)[number];
const current = () =>
  Platform.OS === "web" && typeof window !== "undefined"
    ? (tabs.find((tab) => window.location.hash === "#" + tab) ?? "home")
    : "home";
export function useNavigation() {
  const [tab, setTab] = useState<Tab>(current);
  function go(next: Tab) {
    if (Platform.OS === "web" && current() !== next)
      window.location.hash = next;
    setTab(next);
  }
  useEffect(() => {
    if (Platform.OS === "web") {
      const sync = () => setTab(current());
      window.addEventListener("hashchange", sync);
      return () => window.removeEventListener("hashchange", sync);
    }
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (tab === "home") return false;
      setTab("home");
      return true;
    });
    return () => listener.remove();
  }, [tab]);
  return { tab, go };
}
export function Navigation({
  tab,
  go,
  compact,
  t,
  toggle,
}: {
  tab: Tab;
  go: (tab: Tab) => void;
  compact: boolean;
  t: Strings;
  toggle: () => void;
}) {
  const menu = (
    <View style={compact ? s.menu : [s.row, { gap: 3 }]}>
      {tabs.map((name) => {
        const active = name === tab;
        const color = active ? blue : "#53627c";
        return (
          <Pressable
            key={name}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={t[name]}
            onPress={() => go(name)}
            style={({ pressed }) => [
              s.nav,
              compact
                ? { flex: 1 }
                : { paddingHorizontal: 12, flexDirection: "row" },
              !compact && (active || pressed) && { backgroundColor: "#edf1ff" },
              pressed && { opacity: 0.6 },
            ]}
          >
            <Icon name={name} size={compact ? 22 : 18} color={color} />
            <Text
              style={{
                color,
                fontSize: compact ? 11 : 15,
                fontWeight: active ? "700" : "500",
                textAlign: "center",
              }}
            >
              {t[name]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
  const bar = (
    <View style={s.header}>
      <View
        style={[
          s.body,
          s.between,
          {
            paddingVertical: compact ? 9 : 15,
            paddingTop: compact ? 9 : 15,
            paddingBottom: compact ? 9 : 15,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={expo.name}
          onPress={() => go("home")}
          style={[s.row, { gap: 7 }]}
        >
          <Mark />
          <Text style={[s.logo, { fontSize: compact ? 18 : 21, color: ink }]}>
            {expo.name}
          </Text>
        </Pressable>
        {!compact && menu}
        <Button
          label={compact ? t.shortLanguage : t.otherLanguage}
          hint={t.otherLanguage}
          icon="globe"
          action={toggle}
        />
      </View>
    </View>
  );
  return { bar, bottom: compact ? menu : null };
}

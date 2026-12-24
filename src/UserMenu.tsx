import { useRef, useState } from "react";
import {
  Modal,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Avatar } from "./Avatar";
import { CloseButton, Icon, type Glyph } from "./ui";
import { styles as s, theme } from "./styles";
import type { Language, Strings } from "./copy";
import { requestCopy } from "./requestCopy";
import type { Tab } from "./Navigation";

type Item = {
  label: string;
  icon: Glyph;
  action: () => void;
  danger?: boolean;
};

/** Header button that opens the account menu: profile, settings, sign out. */
export function UserMenu({
  lang,
  t,
  alias,
  avatar,
  email,
  go,
  signOut,
}: {
  t: Strings & { signOut: string };
  lang: Language;
  alias: string;
  avatar: string | null;
  email: string;
  go: (tab: Tab) => void;
  signOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  // Where the menu hangs: just below the button, right edges aligned.
  const [anchor, setAnchor] = useState({ top: 64, right: 12 });
  const button = useRef<React.ComponentRef<typeof View>>(null);
  const { width } = useWindowDimensions();
  const close = () => setOpen(false);
  function show() {
    const node = button.current;
    if (!node) return setOpen(true);
    node.measureInWindow((x, y, w, h) => {
      setAnchor({
        top: Math.round(y + h + 8),
        right: Math.max(12, Math.round(width - (x + w))),
      });
      setOpen(true);
    });
  }
  const items: Item[] = [
    { label: t.myProfile, icon: "profile", action: () => go("profile") },
    { label: t.settings, icon: "settings", action: () => go("settings") },
    {
      label: requestCopy[lang].support,
      icon: "chat",
      action: () => go("support"),
    },
    { label: t.signOut, icon: "logout", action: signOut, danger: true },
  ];
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.menu}
        accessibilityState={{ expanded: open }}
        ref={button}
        onPress={show}
        style={({ pressed }) => [
          s.row,
          {
            gap: 6,
            minHeight: 44,
            flexWrap: "nowrap",
            opacity: pressed ? 0.7 : 1,
          },
        ]}
      >
        <Avatar id={avatar} name={alias} size={36} />
        {width >= 720 && (
          <Text
            numberOfLines={1}
            style={{ color: "white", fontWeight: "700", maxWidth: 140 }}
          >
            {alias}
          </Text>
        )}
        <Icon name="down" size={14} color="white" />
      </Pressable>
      <Modal
        transparent
        visible={open}
        animationType="fade"
        onRequestClose={close}
      >
        <Pressable
          accessibilityLabel={t.close}
          onPress={close}
          style={{ flex: 1, backgroundColor: "rgba(3,8,18,0.55)" }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[
              s.card,
              {
                position: "absolute",
                top: anchor.top,
                right: anchor.right,
                width: Math.min(300, width - 24),
                padding: 8,
                backgroundColor: theme.solid,
                gap: 2,
              },
            ]}
          >
            <View
              style={[
                s.row,
                { paddingLeft: 12, paddingVertical: 8, flexWrap: "nowrap" },
              ]}
            >
              <Avatar id={avatar} name={alias} size={44} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.strong} numberOfLines={1}>
                  {alias}
                </Text>
                {!!email && (
                  <Text style={[s.muted, { fontSize: 13 }]} numberOfLines={1}>
                    {email}
                  </Text>
                )}
              </View>
              <CloseButton label={t.close} action={close} />
            </View>
            <View style={{ height: 1, backgroundColor: theme.line }} />
            <View accessibilityRole="menu" style={{ gap: 2 }}>
              {items.map((item) => (
                <Pressable
                  key={item.label}
                  accessibilityRole="menuitem"
                  accessibilityLabel={item.label}
                  onPress={() => {
                    close();
                    item.action();
                  }}
                  style={({
                    pressed,
                    hovered,
                  }: {
                    pressed: boolean;
                    hovered?: boolean;
                  }) => [
                    s.row,
                    {
                      padding: 12,
                      minHeight: 48,
                      borderRadius: 10,
                      flexWrap: "nowrap",
                      // Leaving is set apart from the places to go.
                      marginTop: item.danger ? 8 : 0,
                      backgroundColor:
                        pressed || hovered ? theme.brandSoft : "transparent",
                    },
                  ]}
                >
                  <Icon
                    name={item.icon}
                    size={20}
                    color={item.danger ? theme.danger : theme.brand}
                  />
                  <Text
                    style={[s.strong, item.danger && { color: theme.danger }]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

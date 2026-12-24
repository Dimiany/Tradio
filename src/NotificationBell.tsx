import { notificationLayout } from "./notificationLayout";
// Header bell: unread badge and a panel with the latest notifications.
import { useEffect, useRef, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Avatar } from "./Avatar";
import { PushSwitch, usePush } from "./PushSwitch";
import { CloseButton, Icon } from "./ui";
import { styles as s, motion, theme } from "./styles";
import { copy, type Language } from "./copy";
import {
  notificationTarget,
  type Notification,
  type Notifications,
} from "./notificationParse";
import { ago, notificationCopy } from "./notificationCopy";

export function NotificationBell({
  owner,
  lang,
  data,
  markRead,
  open: openTarget,
}: {
  owner: string;
  lang: Language;
  data?: Notifications;
  markRead: () => void;
  open: (tab: "trades" | "chat", param: string) => void;
}) {
  const t = notificationCopy[lang];
  const push = usePush(owner);
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState({ top: 64, right: 12 });
  const button = useRef<React.ComponentRef<typeof View>>(null);
  const { width, height } = useWindowDimensions();
  const unread = data?.unread ?? 0;
  const close = () => {
    setOpen(false);
    markRead();
  };
  useEffect(() => {
    if (open) measure();
  }, [width, height]);
  function measure(after?: () => void) {
    const node = button.current;
    if (!node) return after?.();
    node.measureInWindow((x, y, w, h) => {
      setAnchor({
        top: Math.round(y + h + 8),
        right: Math.max(12, Math.round(width - (x + w))),
      });
      after?.();
    });
  }
  function text(n: Notification) {
    return t.events[n.event].replace("{name}", n.partner?.alias ?? t.unknown);
  }
  return (
    <>
      <Pressable
        ref={button}
        accessibilityRole="button"
        accessibilityLabel={t.open(unread)}
        accessibilityState={{ expanded: open }}
        onPress={() => measure(() => setOpen(true))}
        style={({
          pressed,
          hovered,
        }: {
          pressed: boolean;
          hovered?: boolean;
        }) => [
          {
            width: 44,
            height: 44,
            borderRadius: 20,
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 1,
            borderColor: theme.line,
          },
          motion,
          hovered && { backgroundColor: theme.surfaceStrong },
          pressed && { transform: [{ scale: 0.94 }] },
        ]}
      >
        {/* Struck through while this device could get notifications but does not. */}
        <Icon
          name={push.on === false ? "bellOff" : "bell"}
          size={19}
          color="white"
        />
        {unread > 0 && (
          <View
            style={{
              position: "absolute",
              top: -3,
              right: -4,
              minWidth: 20,
              height: 20,
              borderRadius: 10,
              paddingHorizontal: 4,
              backgroundColor: theme.dangerStrong,
              borderWidth: 2,
              borderColor: theme.bg,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: "white", fontSize: 12, fontWeight: "800" }}>
              {unread > 99 ? "99+" : unread}
            </Text>
          </View>
        )}
      </Pressable>
      <Modal
        transparent
        visible={open}
        animationType="fade"
        onRequestClose={close}
      >
        <Pressable
          accessibilityLabel={t.title}
          onPress={close}
          style={{ flex: 1, backgroundColor: "rgba(3,8,18,0.55)" }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            accessibilityViewIsModal
            style={[
              s.card,
              {
                position: "absolute",
                ...notificationLayout(width, height, anchor),
                padding: 8,
                backgroundColor: theme.solid,
                gap: 2,
              },
            ]}
          >
            <ScrollView style={{ flexGrow: 0 }}>
              <View
                style={[
                  s.row,
                  {
                    justifyContent: "space-between",
                    paddingLeft: 12,
                    flexWrap: "nowrap",
                  },
                ]}
              >
                <Text
                  accessibilityRole="header"
                  style={[s.strong, { fontSize: 17 }]}
                >
                  {t.title}
                </Text>
                <CloseButton label={copy[lang].close} action={close} />
              </View>
              {push.support !== "none" && (
                <View
                  style={{
                    paddingHorizontal: 12,
                    borderTopWidth: 1,
                    borderTopColor: theme.line,
                  }}
                >
                  <PushSwitch owner={owner} lang={lang} />
                </View>
              )}
              <View style={{ height: 1, backgroundColor: theme.line }} />
              {unread > 0 && (
                <View style={{ alignItems: "flex-end", paddingHorizontal: 12 }}>
                  <Pressable
                    accessibilityRole="button"
                    style={{ minHeight: 44, justifyContent: "center" }}
                    onPress={markRead}
                    hitSlop={8}
                  >
                    <Text
                      style={{
                        color: theme.muted,
                        fontSize: 13,
                        fontWeight: "600",
                        textDecorationLine: "underline",
                      }}
                    >
                      {t.markRead}
                    </Text>
                  </Pressable>
                </View>
              )}
              {!data?.items.length ? (
                <View style={{ padding: 20, gap: 6, alignItems: "center" }}>
                  <Icon name="bell" size={28} color={theme.faint} />
                  <Text style={s.strong}>{t.empty}</Text>
                  <Text
                    style={[s.muted, { textAlign: "center", fontSize: 13 }]}
                  >
                    {t.emptyTip}
                  </Text>
                </View>
              ) : (
                <View>
                  {data.items.map((n) => {
                    const label = text(n);
                    const when = ago(t, n.createdAt);
                    return (
                      <Pressable
                        key={n.id}
                        accessibilityRole="button"
                        accessibilityLabel={
                          (n.read ? "" : t.unread + ". ") + label + ", " + when
                        }
                        onPress={() => {
                          const target = notificationTarget(n);
                          close();
                          openTarget(target.tab, target.param);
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
                            gap: 12,
                            padding: 12,
                            borderRadius: 12,
                            flexWrap: "nowrap",
                            alignItems: "flex-start",
                            backgroundColor:
                              pressed || hovered
                                ? theme.brandSoft
                                : n.read
                                  ? "transparent"
                                  : "rgba(255,255,255,0.04)",
                          },
                        ]}
                      >
                        <Avatar
                          id={n.partner?.avatar}
                          name={n.partner?.alias ?? "?"}
                          size={36}
                        />
                        <View style={{ flex: 1, gap: 3 }}>
                          <Text
                            style={{
                              color: n.read ? theme.muted : theme.ink,
                              fontSize: 14,
                              lineHeight: 19,
                              fontWeight: n.read ? "500" : "700",
                            }}
                          >
                            {label}
                          </Text>
                          <Text style={{ color: theme.faint, fontSize: 12 }}>
                            {when}
                          </Text>
                        </View>
                        {!n.read && (
                          <View
                            style={{
                              width: 9,
                              height: 9,
                              marginTop: 6,
                              borderRadius: 5,
                              backgroundColor: theme.limeInk,
                            }}
                          />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import type { Language } from "./copy";
import {
  disablePush,
  enablePush,
  pushSupport,
  resumePush,
  subscribed,
} from "./push";
import { pushCopy } from "./pushCopy";
import { styles as s, theme } from "./styles";

// The bell and Settings show the same device setting, so both hear of a change.
const listeners = new Set<(on: boolean) => void>();

/** Whether this device receives notifications; undefined until known. */
export function usePush(owner: string) {
  const support = pushSupport();
  const [on, setOn] = useState<boolean>();
  useEffect(() => {
    if (support !== "available") return;
    let active = true;
    const hear = (on: boolean) => {
      active = false;
      setOn(on);
    };
    listeners.add(hear);
    void subscribed(owner)
      .catch(() => false)
      .then((on) => active && setOn(on));
    return () => {
      active = false;
      listeners.delete(hear);
    };
  }, [owner, support]);
  return { support, on };
}

/** Restores this device's notifications after signing back in. */
export function useResumePush(owner: string | undefined, lang: Language) {
  useEffect(() => {
    if (!owner) return;
    let active = true;
    resumePush(owner, lang).then(
      (on) => on && active && listeners.forEach((hear) => hear(true)),
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [owner]);
}

/** One row that turns this device's notifications on and off. */
export function PushSwitch({ owner, lang }: { owner: string; lang: Language }) {
  const t = pushCopy[lang];
  const { support, on } = usePush(owner);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (support === "none") return null;
  if (support === "ios")
    return (
      <View style={{ gap: 4, paddingVertical: 8 }}>
        <Text style={s.strong}>{t.device}</Text>
        <Text style={[s.muted, { fontSize: 14, lineHeight: 20 }]}>{t.ios}</Text>
      </View>
    );
  const waiting = busy || on === undefined;
  const toggle = () => {
    setBusy(true);
    setError("");
    void (on ? disablePush(owner) : enablePush(owner, lang))
      .then(
        () => listeners.forEach((hear) => hear(!on)),
        () =>
          setError(Notification.permission === "denied" ? t.denied : t.failed),
      )
      .finally(() => setBusy(false));
  };
  return (
    <View>
      <Pressable
        role="switch"
        accessibilityLabel={t.device}
        aria-checked={!!on}
        aria-busy={waiting}
        disabled={waiting}
        onPress={toggle}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 16,
          minHeight: 56,
          paddingVertical: 8,
          borderRadius: 10,
        }}
      >
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text style={s.strong}>{t.device}</Text>
          <Text style={[s.muted, { fontSize: 14, lineHeight: 20 }]}>
            {t.hint}
          </Text>
        </View>
        {busy ? (
          <View style={{ width: 48, alignItems: "center" }}>
            <ActivityIndicator color={theme.ink} />
          </View>
        ) : (
          <View
            style={{
              width: 48,
              height: 28,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: on ? theme.searchRing : theme.faint,
              backgroundColor: on ? theme.ctaTo : theme.field,
              justifyContent: "center",
              paddingHorizontal: 3,
              alignItems: on ? "flex-end" : "flex-start",
            }}
          >
            <View
              style={{
                width: 20,
                height: 20,
                borderRadius: 10,
                backgroundColor: on ? theme.ink : theme.faint,
              }}
            />
          </View>
        )}
      </Pressable>
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
    </View>
  );
}

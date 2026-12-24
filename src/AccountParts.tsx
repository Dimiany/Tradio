import { useState } from "react";
import { View, Pressable, Text, TextInput } from "react-native";
import { Icon } from "./ui";
import { styles as s, blue, theme } from "./styles";
import type { Language } from "./copy";
import { accountCopy } from "./accountCopy";
import { errorCode } from "./accounts";
import type { LegalDoc } from "./legalCopy";

/**
 * The terms checkbox, with the two document names in the sentence underlined
 * links that open the texts. The links are siblings of the checkbox, not
 * inside it, so a click on one never also ticks the box.
 */
export function TermsCheck({
  lang,
  checked,
  toggle,
  open,
}: {
  lang: Language;
  checked: boolean;
  toggle: () => void;
  open: (doc: LegalDoc) => void;
}) {
  const t = accountCopy[lang];
  const parts = t.termsSentence.split(/(\{terms\}|\{privacy\})/);
  return (
    <View style={[s.row, { flexWrap: "nowrap", minHeight: 44 }]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={t.terms}
        accessibilityState={{ checked }}
        aria-checked={checked}
        onPress={toggle}
        style={{
          width: 44,
          height: 44,
          marginLeft: -10,
          marginRight: -10,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Box checked={checked} />
      </Pressable>
      <Text style={[s.strong, { flex: 1 }]}>
        {parts.map((part, i) =>
          part === "{terms}" || part === "{privacy}" ? (
            <Text
              key={i}
              accessibilityRole="link"
              onPress={() => open(part === "{terms}" ? "terms" : "privacy")}
              style={{ color: blue, textDecorationLine: "underline" }}
            >
              {part === "{terms}" ? t.termsLink : t.privacyLink}
            </Text>
          ) : (
            <Text key={i} onPress={toggle}>
              {part}
            </Text>
          ),
        )}
      </Text>
    </View>
  );
}

function Box({ checked }: { checked: boolean }) {
  return (
    <View
      style={{
        width: 24,
        height: 24,
        borderRadius: 7,
        borderWidth: 2,
        borderColor: checked ? blue : theme.muted,
        backgroundColor: checked ? blue : "transparent",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {checked && <Icon name="check" color={theme.onBrand} size={16} />}
    </View>
  );
}

export function Check({
  label,
  checked,
  toggle,
}: {
  label: string;
  checked: boolean;
  toggle: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      aria-checked={checked}
      onPress={toggle}
      style={[s.row, { minHeight: 44 }]}
    >
      <Box checked={checked} />
      <Text style={[s.strong, { flex: 1 }]}>{label}</Text>
    </Pressable>
  );
}

export function Section({
  title,
  children,
  danger,
}: {
  title: string;
  children: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <View style={[s.card, danger && { borderColor: theme.danger }]}>
      <Text
        accessibilityRole="header"
        style={[s.section, danger && { color: theme.danger }]}
      >
        {title}
      </Text>
      {children}
    </View>
  );
}

export function Field(
  props: React.ComponentProps<typeof TextInput> & { label: string },
) {
  const { label, ...rest } = props;
  const [focused, focus] = useState(false);
  return (
    <View style={s.input}>
      <Text style={s.strong}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={theme.muted}
        style={[
          s.field,
          focused && {
            outlineWidth: 2,
            outlineColor: theme.ink,
            outlineStyle: "solid",
          },
        ]}
        onFocus={() => focus(true)}
        onBlur={() => focus(false)}
        {...rest}
      />
    </View>
  );
}

export function useTask(lang: Language) {
  const t = accountCopy[lang];
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await task();
    } catch (e) {
      const code = errorCode(e);
      setError(
        code === "23505"
          ? t.conflict
          : code === "PT422"
            ? t.notAllowed
            : code === "22023"
              ? t.outdated
              : code === "PT409"
                ? t.deletePending
                : t.failure,
      );
    } finally {
      setBusy(false);
    }
  }
  const status = (
    <>
      {!!message && (
        <Text accessibilityLiveRegion="polite" style={s.success}>
          {message}
        </Text>
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
    </>
  );
  return {
    busy,
    run,
    setMessage,
    status,
    error,
    clearError: () => setError(""),
  };
}

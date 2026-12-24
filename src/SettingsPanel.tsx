import { languageName } from "./accountLinksCopy";
import { pushCopy } from "./pushCopy";
import {
  leaveAccount,
  pushSupport,
  subscribed,
  disablePush,
  enablePush,
} from "./push";
import { useInstallPrompt } from "./install";
import { useState, useEffect } from "react";
import { Text, View, Modal } from "react-native";
import { Button } from "./ui";
import { styles as s, theme } from "./styles";
import { type Language, copy } from "./copy";
import { accountCopy } from "./accountCopy";
import { authPassword } from "./accounts";
import { passwordOk } from "./password";
import { useTask, Section, Field } from "./AccountParts";
import { PasswordTips } from "./Access";

/** Language, password, sign out and account deletion. Guests see language only. */
export function SettingsPanel({
  owner,
  lang,
  setLanguage,
  deleted,
}: {
  owner?: string;
  lang: Language;
  setLanguage: (lang: Language) => void;
  /** Called once the account is erased and the session dropped. */
  deleted: () => void;
}) {
  const t = accountCopy[lang],
    labels = copy[lang];
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [word, setWord] = useState("");
  const pass = useTask(lang);
  const out = useTask(lang);
  const del = useTask(lang);
  return (
    <>
      <Section title={t.preferences}>
        <Text style={s.strong}>{labels.language}</Text>
        <View style={s.row}>
          {(["el", "en"] as const).map((l) => (
            <Button
              key={l}
              icon={lang === l ? "check" : undefined}
              active={lang === l}
              label={languageName[l]}
              action={() => setLanguage(l)}
            />
          ))}
        </View>
        {!owner && <Text style={s.muted}>{t.guestSettings}</Text>}
      </Section>
      {owner && (
        <>
          <PushSettings owner={owner} lang={lang} />
          <Section title={t.security}>
            <Field
              label={t.newPassword}
              secureTextEntry
              editable={!pass.busy}
              autoComplete="new-password"
              value={password}
              onChangeText={(v) => {
                pass.clearError();
                pass.setMessage("");
                setPassword(v);
              }}
            />
            {pass.error && pass.status}
            <PasswordTips password={password} lang={lang} />
            <Field
              label={t.repeat}
              secureTextEntry
              editable={!pass.busy}
              autoComplete="new-password"
              value={repeat}
              onChangeText={(v) => {
                pass.clearError();
                pass.setMessage("");
                setRepeat(v);
              }}
            />
            {!!repeat && repeat !== password && (
              <Text accessibilityLiveRegion="polite" style={s.error}>
                {t.mismatch}
              </Text>
            )}
            {!pass.error && pass.status}
            <View style={s.row}>
              <Button
                icon="key"
                label={t.change}
                disabled={
                  pass.busy || !passwordOk(password) || repeat !== password
                }
                action={() =>
                  pass.run(async () => {
                    const { error } = await authPassword({
                      password,
                    });
                    if (error) throw error;
                    setPassword("");
                    setRepeat("");
                    pass.setMessage(t.changed);
                  })
                }
              />
            </View>
          </Section>
          <Section title={t.signOut}>
            <Text style={s.muted}>{t.signOutText}</Text>
            {out.status}
            <View style={s.row}>
              <Button
                icon="logout"
                label={t.signOut}
                disabled={out.busy}
                action={() =>
                  out.run(async () => {
                    await leaveAccount(owner);
                  })
                }
              />
            </View>
          </Section>
          <Section title={t.deleteTitle} danger>
            <Text style={s.muted}>{t.deleteText}</Text>
            <Field
              label={t.deleteConfirm}
              value={word}
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!del.busy}
              onChangeText={(v) => {
                del.clearError();
                setWord(v);
              }}
            />
            {del.status}
            <View style={s.row}>
              <Button
                icon="trash"
                label={t.deleteButton}
                disabled={
                  del.busy || word.trim().toLocaleUpperCase() !== t.deleteWord
                }
                colors={{ bg: theme.dangerStrong, fg: "white" }}
                action={() =>
                  del.run(async () => {
                    await leaveAccount(owner, true);
                    deleted();
                  })
                }
              />
            </View>
          </Section>
        </>
      )}
    </>
  );
}

/** Shown on the welcome page right after an account is deleted. */
export function Farewell({
  lang,
  visible,
  close,
}: {
  lang: Language;
  visible: boolean;
  close: () => void;
}) {
  const t = accountCopy[lang];
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={close}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(3,8,18,0.7)",
          justifyContent: "center",
          padding: 16,
        }}
      >
        <View
          accessibilityViewIsModal
          accessibilityRole="alert"
          style={[
            s.card,
            {
              maxWidth: 420,
              width: "100%",
              alignSelf: "center",
              alignItems: "center",
              gap: 14,
              padding: 24,
              backgroundColor: theme.solid,
            },
          ]}
        >
          <Text
            accessibilityRole="header"
            style={[s.title, { textAlign: "center" }]}
          >
            {t.deleted}
          </Text>
          <Text style={[s.muted, { textAlign: "center", fontSize: 16 }]}>
            {t.deletedText}
          </Text>
          <Button active label={t.ok} action={close} />
        </View>
      </View>
    </Modal>
  );
}

function PushSettings({ owner, lang }: { owner: string; lang: Language }) {
  const t = pushCopy[lang],
    support = pushSupport();
  const [active, setActive] = useState<boolean>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const install = useInstallPrompt();
  useEffect(() => {
    if (support === "available")
      void subscribed(owner).then(setActive, () => setActive(false));
  }, [owner, support]);
  if (support === "none" && !install) return null;
  return (
    <Section title={t.title}>
      {support !== "none" && (
        <Text style={s.muted}>{support === "ios" ? t.ios : t.hint}</Text>
      )}
      {support === "available" && (
        <Button
          label={active ? t.off : t.on}
          disabled={busy || active === undefined}
          action={() => {
            setBusy(true);
            setFailed(false);
            void (active ? disablePush(owner) : enablePush(owner, lang))
              .then(
                () => setActive(!active),
                () => setFailed(true),
              )
              .finally(() => setBusy(false));
          }}
        />
      )}
      {failed && (
        <Text accessibilityLiveRegion="polite" style={s.error}>
          {t.failed}
        </Text>
      )}
      {install && (
        <>
          <Text style={s.muted}>{t.installHint}</Text>
          <View style={s.row}>
            <Button icon="plus" label={t.install} action={install} />
          </View>
        </>
      )}
    </Section>
  );
}

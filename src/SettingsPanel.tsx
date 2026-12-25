import { languageName } from "./accountLinksCopy";
import { pushCopy } from "./pushCopy";
import { leaveAccount, pushSupport } from "./push";
import { PushSwitch } from "./PushSwitch";
import { requestCopy } from "./requestCopy";
import { useInstallPrompt } from "./install";
import { useEffect, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { Button, Icon, type Glyph } from "./ui";
import { styles as s, theme } from "./styles";
import { type Language, copy } from "./copy";
import { accountCopy } from "./accountCopy";
import { authPassword } from "./accounts";
import { passwordOk } from "./password";
import { useTask, Section, Field } from "./AccountParts";
import { PasswordTips } from "./Access";
import { Avatar } from "./Avatar";
import { chatCopy } from "./chatCopy";
import { fetchBlocks, unblockCollector, type Partner } from "./chat";

type Form = "password" | "blocks" | "delete";

/** Account, notifications and general settings. Guests see language only. */
export function SettingsPanel({
  owner,
  lang,
  setLanguage,
  go,
  deleted,
}: {
  owner?: string;
  lang: Language;
  setLanguage: (lang: Language) => void;
  go: (tab: "profile" | "support") => void;
  /** Called once the account is erased and the session dropped. */
  deleted: () => void;
}) {
  const t = accountCopy[lang],
    labels = copy[lang];
  // One form open at a time, so the page stays a short list.
  const [form, setForm] = useState<Form>();
  const toggle = (next: Form) => setForm(form === next ? undefined : next);
  const out = useTask(lang);
  return (
    <View style={{ gap: 16, width: "100%", maxWidth: 720 }}>
      {owner && (
        <>
          <Section title={t.accountGroup}>
            <View>
              <Row
                icon="profile"
                label={labels.myProfile}
                hint={t.profileHint}
                action={() => go("profile")}
              />
              <Divider />
              <Row
                icon="key"
                label={t.password}
                open={form === "password"}
                action={() => toggle("password")}
              />
              {form === "password" && <PasswordForm lang={lang} />}
              <Divider />
              <Row
                icon="block"
                label={chatCopy[lang].blockedList}
                open={form === "blocks"}
                action={() => toggle("blocks")}
              />
              {form === "blocks" && <BlockedList owner={owner} lang={lang} />}
            </View>
          </Section>
          <PushSettings owner={owner} lang={lang} />
        </>
      )}
      <Section title={t.general}>
        <View>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              minHeight: 56,
              paddingBottom: 8,
            }}
          >
            <View style={{ flexDirection: "row", gap: 14 }}>
              <Icon name="globe" size={20} color={theme.muted} />
              <Text style={s.strong}>{labels.language}</Text>
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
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
          </View>
          {owner && (
            <>
              <Divider />
              <Row
                icon="chat"
                label={requestCopy[lang].support}
                action={() => go("support")}
              />
            </>
          )}
        </View>
        {!owner && <Text style={s.muted}>{t.guestSettings}</Text>}
      </Section>
      {owner && (
        <View style={s.card}>
          <View>
            <Row
              icon="logout"
              label={t.signOut}
              plain
              disabled={out.busy}
              action={() => out.run(() => leaveAccount(owner))}
            />
            {out.status}
            <Divider />
            <Row
              icon="trash"
              label={t.deleteTitle}
              danger
              open={form === "delete"}
              action={() => toggle("delete")}
            />
            {form === "delete" && (
              <DeleteForm owner={owner} lang={lang} deleted={deleted} />
            )}
          </View>
        </View>
      )}
    </View>
  );
}

function Divider() {
  return <View style={{ height: 1, backgroundColor: theme.line }} />;
}

/** One line of a settings group: leads to a screen, opens a form or acts. */
function Row({
  icon,
  label,
  hint,
  open,
  danger,
  plain,
  disabled,
  action,
}: {
  icon: Glyph;
  label: string;
  hint?: string;
  /** Set when the row opens a form below it. */
  open?: boolean;
  danger?: boolean;
  /** Acts at once, so it carries no chevron. */
  plain?: boolean;
  disabled?: boolean;
  action: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-expanded={open}
      disabled={disabled}
      onPress={action}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        minHeight: 56,
        paddingVertical: 8,
        borderRadius: 10,
        opacity: pressed || disabled ? 0.6 : 1,
      })}
    >
      <Icon name={icon} size={20} color={danger ? theme.danger : theme.muted} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={[s.strong, danger && { color: theme.danger }]}>
          {label}
        </Text>
        {!!hint && (
          <Text style={[s.muted, { fontSize: 14, lineHeight: 20 }]}>
            {hint}
          </Text>
        )}
      </View>
      {!plain && (
        <Icon
          name={open === undefined ? "right" : open ? "up" : "down"}
          size={18}
          color={theme.muted}
        />
      )}
    </Pressable>
  );
}

function BlockedList({ owner, lang }: { owner: string; lang: Language }) {
  const t = chatCopy[lang];
  const [people, setPeople] = useState<Partner[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const task = useTask(lang);
  useEffect(() => {
    let current = true;
    fetchBlocks(owner).then(
      (list) => current && setPeople(list),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [owner, attempt]);
  return (
    <View style={{ gap: 12, paddingBottom: 12 }}>
      {!people && !failed && <Text style={s.muted}>…</Text>}
      {!people && failed && (
        <>
          <Text accessibilityRole="alert" style={s.error}>
            {accountCopy[lang].failure}
          </Text>
          <View style={s.row}>
            <Button
              label={t.retry}
              action={() => {
                setFailed(false);
                setAttempt(attempt + 1);
              }}
            />
          </View>
        </>
      )}
      {people?.map((p) => (
        <View key={p.id} role="group" aria-label={p.alias} style={s.row}>
          <Avatar id={p.avatar} name={p.alias} size={36} />
          <Text
            style={[s.strong, { flex: 1, minWidth: 120 }]}
            numberOfLines={1}
          >
            {p.alias}
          </Text>
          <Button
            label={t.unblock}
            disabled={task.busy}
            action={() =>
              task.run(async () => {
                await unblockCollector(owner, p.id);
                setPeople((all) => all?.filter((x) => x.id !== p.id));
                task.setMessage(t.unblocked(p.alias));
              })
            }
          />
        </View>
      ))}
      {people?.length === 0 && <Text style={s.muted}>{t.noBlocked}</Text>}
      {task.status}
    </View>
  );
}

function PasswordForm({ lang }: { lang: Language }) {
  const t = accountCopy[lang];
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const pass = useTask(lang);
  return (
    <View style={{ gap: 12, paddingBottom: 12 }}>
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
          disabled={pass.busy || !passwordOk(password) || repeat !== password}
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
    </View>
  );
}

function DeleteForm({
  owner,
  lang,
  deleted,
}: {
  owner: string;
  lang: Language;
  deleted: () => void;
}) {
  const t = accountCopy[lang];
  const [word, setWord] = useState("");
  const del = useTask(lang);
  return (
    <View style={{ gap: 12, paddingBottom: 4 }}>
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
    </View>
  );
}

function PushSettings({ owner, lang }: { owner: string; lang: Language }) {
  const t = pushCopy[lang];
  const install = useInstallPrompt();
  if (pushSupport() === "none" && !install) return null;
  return (
    <Section title={t.title}>
      <PushSwitch owner={owner} lang={lang} />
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

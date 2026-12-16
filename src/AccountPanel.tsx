import { useEffect, useState } from "react";
import { Text, TextInput, View, Pressable, Platform } from "react-native";
import { Button } from "./ui";
import { styles as s, blue } from "./styles";
import { copy, type Language } from "./copy";
import { accountCopy } from "./accountCopy";
import {
  accounts,
  emailLinks,
  misconfigured,
  remoteProfile,
  type Area,
} from "./accounts";
import { readLibrary } from "./storage";
import { type Library, summarize } from "./domain";

function Check({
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
      onPress={toggle}
      style={[s.row, { minHeight: 44 }]}
    >
      <Text style={{ color: blue, fontSize: 24 }}>{checked ? "☑" : "☐"}</Text>
      <Text style={[s.strong, { flex: 1 }]}>{label}</Text>
    </Pressable>
  );
}
type Mode = "login" | "signup" | "verify" | "send" | "recovery";
export function Access({ lang }: { lang: Language }) {
  const t = accountCopy[lang];
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adult, attest] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, fail] = useState(false);
  const auth = accounts?.auth;
  if (!auth)
    return <Text style={s.muted}>{misconfigured ? t.invalid : t.offline}</Text>;
  const mail = email.trim();
  const verify = mode === "verify" || mode === "recovery";
  const secret = mode === "login" || mode === "signup";
  const disabled =
    busy ||
    !/^\S+@\S+\.\S+$/.test(mail) ||
    (secret && !password) ||
    (mode === "signup" && (!adult || password.length < 12)) ||
    (verify && !/^\d{8}$/.test(code));
  function switchTo(next: Mode) {
    setMode(next);
    fail(false);
    setPassword("");
    setCode("");
    attest(false);
  }
  async function resend() {
    if (!auth || busy) return;
    setBusy(true);
    setCode("");
    fail(false);
    try {
      const { error } =
        mode === "verify"
          ? await auth.resend({ type: "signup", email: mail })
          : await auth.resetPasswordForEmail(mail);
      if (error) fail(true);
    } catch {
      fail(true);
    } finally {
      setBusy(false);
    }
  }
  async function submit() {
    if (!auth || disabled) return;
    setBusy(true);
    fail(false);
    try {
      const result =
        mode === "login"
          ? await auth.signInWithPassword({ email: mail, password })
          : mode === "signup"
            ? await auth.signUp({
                email: mail,
                password,
                options: { data: { adult, language: lang } },
              })
            : mode === "send"
              ? await auth.resetPasswordForEmail(mail)
              : await auth.verifyOtp({
                  email: mail,
                  token: code,
                  type: mode === "verify" ? "signup" : "recovery",
                });
      if (result.error) throw result.error;
      if (mode === "signup") switchTo("verify");
      if (mode === "send") switchTo("recovery");
    } catch {
      fail(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={s.card}>
      <Text style={s.section}>{t.account}</Text>
      <Text style={s.muted}>{t.scope}</Text>
      <TextInput
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        autoComplete="email"
        editable={!busy && !verify}
        accessibilityLabel={t.email}
        placeholder={t.email}
        value={email}
        onChangeText={setEmail}
        style={s.field}
      />
      {secret && (
        <TextInput
          accessibilityLabel={t.password}
          placeholder={t.password}
          value={password}
          editable={!busy}
          secureTextEntry
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          onChangeText={setPassword}
          style={s.field}
        />
      )}
      {mode === "signup" && (
        <>
          <Text style={s.muted}>{t.rule}</Text>
          <Check
            label={t.adult}
            checked={adult}
            toggle={() => attest(!adult)}
          />
        </>
      )}
      {verify && emailLinks && (
        <Text accessibilityLiveRegion="polite" style={s.muted}>
          {t.linkSent}
        </Text>
      )}
      {verify && !emailLinks && (
        <>
          <Text style={s.muted}>{t.sent}</Text>
          <TextInput
            accessibilityLabel={t.code}
            placeholder={t.code}
            keyboardType="number-pad"
            value={code}
            editable={!busy}
            onChangeText={setCode}
            maxLength={8}
            style={s.field}
          />
        </>
      )}
      {failed && <Text accessibilityRole="alert">{t.failure}</Text>}
      <View style={s.row}>
        {(!verify || !emailLinks) && (
          <Button
            active
            disabled={disabled}
            label={
              verify
                ? t.verify
                : mode === "send" && emailLinks
                  ? t.sendLink
                  : t[mode]
            }
            action={submit}
          />
        )}
        {verify && (
          <Button
            disabled={busy}
            label={emailLinks ? t.resendLink : t.resend}
            action={resend}
          />
        )}
        {mode === "login" ? (
          emailLinks && Platform.OS !== "web" ? (
            <Text style={s.muted}>{t.browserOnly}</Text>
          ) : (
            <>
              <Button
                disabled={busy}
                label={t.signup}
                action={() => switchTo("signup")}
              />
              <Button
                link
                disabled={busy}
                label={t.reset}
                action={() => switchTo("send")}
              />
            </>
          )
        ) : (
          <Button
            disabled={busy}
            label={copy[lang].back}
            action={() => switchTo("login")}
          />
        )}
      </View>
    </View>
  );
}
type Props = {
  owner: string;
  lang: Language;
  setLanguage: (lang: Language) => void;
  importStock?: (stock: Library) => Promise<void>;
};
export function AccountPanel({ owner, lang, setLanguage, importStock }: Props) {
  const t = accountCopy[lang],
    labels = copy[lang];
  const [alias, setAlias] = useState("");
  const [area, setArea] = useState<Area>(null);
  const [consent, setConsent] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [legacy, setLegacy] = useState<Library>();
  useEffect(() => {
    readLibrary(owner)
      .then((book) => {
        if (Object.values(book).some((stock) => summarize(stock).owned))
          setLegacy(book);
      })
      .catch(() => setError(t.failure));
  }, [owner]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await task();
    } catch (e) {
      setError(
        (e as { code?: string })?.code === "23505" ? t.conflict : t.failure,
      );
    } finally {
      setBusy(false);
    }
  }
  function load() {
    void run(async () => {
      const data = await remoteProfile();
      setAlias(data.alias ?? "");
      setArea(data.area);
      setConsent(!!data.area);
      setLoaded(true);
    });
  }
  useEffect(load, []);
  const valid = !alias.trim() || alias.trim().length >= 2;
  return (
    <>
      <View style={s.card}>
        <View style={s.between}>
          <Text style={s.section}>{t.idle}</Text>
          <Button
            label={t.logout}
            disabled={busy}
            action={() =>
              run(async () => {
                const result = await accounts!.auth.signOut({ scope: "local" });
                if (result.error) throw result.error;
              })
            }
          />
        </View>
        <Text style={s.muted}>{t.session}</Text>
        {!loaded ? (
          <Button disabled={busy} label={t.retry} action={load} />
        ) : (
          <>
            <Text style={s.strong}>{labels.alias}</Text>
            <TextInput
              style={s.field}
              editable={!busy}
              maxLength={30}
              accessibilityLabel={labels.alias}
              value={alias}
              onChangeText={(v) => {
                setAlias(v);
                setMessage("");
              }}
            />
            {!valid && <Text style={s.muted}>{t.name}</Text>}
            <Text style={s.strong}>{labels.language}</Text>
            <View style={s.row}>
              {(["el", "en"] as const).map((l) => (
                <Button
                  key={l}
                  active={lang === l}
                  label={l === "el" ? "Ελληνικά" : "English"}
                  action={() => {
                    setLanguage(l);
                    setMessage("");
                  }}
                />
              ))}
            </View>
            <Text style={s.strong}>{t.area}</Text>
            <View style={s.row}>
              {([null, "athens", "piraeus"] as const).map((a) => (
                <Button
                  key={a ?? "none"}
                  disabled={busy}
                  active={a === area}
                  label={t[a ?? "none"]}
                  action={() => {
                    if (area !== a) setConsent(false);
                    setArea(a);
                    setMessage("");
                  }}
                />
              ))}
            </View>
            <Text style={s.muted}>{t.privacy}</Text>
            {!!area && (
              <Check
                label={t.consent}
                checked={consent}
                toggle={() => {
                  setConsent(!consent);
                  setMessage("");
                }}
              />
            )}
            <Button
              active
              label={labels.apply}
              disabled={busy || !valid || (!!area && !consent)}
              action={() =>
                run(async () => {
                  await remoteProfile({
                    alias: alias.trim() || null,
                    language: lang,
                    area,
                  });
                  setMessage(labels.updated);
                })
              }
            />
          </>
        )}
        {!!message && <Text accessibilityLiveRegion="polite">{message}</Text>}
        {!!error && <Text accessibilityRole="alert">{error}</Text>}
      </View>
      {importStock && (
        <View style={s.card}>
          {legacy && (
            <>
              <Text style={s.muted}>{t.previous}</Text>
              <Button
                disabled={busy}
                label={t.upload}
                action={() =>
                  run(async () => {
                    await importStock(legacy);
                    setMessage(t.uploaded);
                  })
                }
              />
            </>
          )}
          <Text style={s.muted}>{t.importInfo}</Text>
          <Button
            disabled={busy}
            label={confirm ? t.confirm : t.import}
            action={() => {
              if (!confirm) {
                setConfirm(true);
                return;
              }
              void run(async () => {
                const guest = await readLibrary();
                if (
                  !Object.values(guest).some((stock) => summarize(stock).owned)
                ) {
                  setMessage(t.empty);
                  return;
                }
                await importStock(guest);
                setMessage(t.copied);
              });
            }}
          />
        </View>
      )}
      <View style={s.card}>
        <Text style={s.section}>{t.change}</Text>
        <Text style={s.muted}>{t.rule}</Text>
        <TextInput
          secureTextEntry
          editable={!busy}
          autoComplete="new-password"
          value={password}
          onChangeText={setPassword}
          style={s.field}
          placeholder={t.newPassword}
          accessibilityLabel={t.newPassword}
        />
        <Button
          label={t.change}
          disabled={busy || password.length < 12}
          action={() =>
            run(async () => {
              const { error } = await accounts!.auth.updateUser({ password });
              if (error) throw error;
              setPassword("");
              setMessage(t.changed);
            })
          }
        />
      </View>
    </>
  );
}

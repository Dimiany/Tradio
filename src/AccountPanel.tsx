import { parseAuthError } from "./authErrorParse";
import { resetFailure } from "./resetLink";
import { languageName } from "./accountLinksCopy";
import { pushCopy } from "./pushCopy";
import {
  pushSupport,
  subscribed,
  enablePush,
  disablePush,
  leaveAccount,
} from "./push";
import { AlbumPicker } from "./Overview";
import { useInstallPrompt } from "./install";
import { defaultAlbum } from "./catalogue";
import { useEffect, useRef, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { Button, Icon } from "./ui";
import { styles as s, blue, theme, motion } from "./styles";
import { copy, type Language } from "./copy";
import { accountCopy } from "./accountCopy";
import {
  hasAccounts,
  resendAccess,
  submitAccess,
  authPassword,
  acceptTerms,
  emailLinks,
  errorCode,
  googleClientId,
  googleSignIn,
  misconfigured,
  oauthFailed,
  remoteProfile,
  signInWithGoogle,
  signInWithGoogleToken,
  saveAvatar,
  passwordReset,
  type Area,
  type CloudProfile,
} from "./accounts";
import { readLocalInventory } from "./inventory";
import { type Library, summarize } from "./domain";
import { Avatar, AvatarPicker } from "./Avatar";
import { LegalDialog } from "./Legal";
import { hasRefusedCharacter } from "./aliasRules";
import { passwordChecks, passwordOk } from "./password";
import { AreaPicker } from "./AreaPicker";
import { areaName } from "./areas";
import type { LegalDoc } from "./legalCopy";
import { renderGoogleButton } from "./googleIdentity";
import { useEmbeddedGoogle } from "./CookieOptions";

/**
 * The terms checkbox, with the two document names in the sentence underlined
 * links that open the texts. The links are siblings of the checkbox, not
 * inside it, so a click on one never also ticks the box.
 */
function TermsCheck({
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
      aria-checked={checked}
      onPress={toggle}
      style={[s.row, { minHeight: 44 }]}
    >
      <Box checked={checked} />
      <Text style={[s.strong, { flex: 1 }]}>{label}</Text>
    </Pressable>
  );
}
type Mode = "login" | "signup" | "verify" | "send" | "sent";
/** Seconds before another reset email may be asked for. */
const resetWait = 60;

/**
 * Live password guidance: the rules Auth enforces (see password.ts), each
 * marked by icon and text, not colour alone.
 */
function PasswordTips({
  password,
  lang,
}: {
  password: string;
  lang: Language;
}) {
  const t = accountCopy[lang];
  const c = passwordChecks(password);
  const tips: [string, boolean][] = [
    [t.tipLength, c.length],
    [t.tipLetter, c.letter],
    [t.tipDigit, c.digit],
    [t.tipSymbol, c.symbol],
  ];
  return (
    <View
      accessibilityLabel={t.tips}
      style={[s.row, { gap: 6, rowGap: 6, flexWrap: "wrap" }]}
    >
      {tips.map(([text, met]) => (
        <View
          key={text}
          accessibilityState={{ checked: met }}
          style={[
            s.row,
            {
              gap: 4,
              flexWrap: "nowrap",
              paddingVertical: 3,
              paddingLeft: 6,
              paddingRight: 9,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: met ? theme.limeInk : theme.line,
            },
          ]}
        >
          <Icon
            name={met ? "owned" : "missing"}
            color={met ? theme.limeInk : theme.muted}
            size={13}
          />
          <Text
            style={[
              s.muted,
              { fontSize: 12, lineHeight: 16 },
              met && { color: theme.limeInk, fontWeight: "600" },
            ]}
          >
            {text}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function Access({
  lang,
  plain = false,
  request,
}: {
  lang: Language;
  /** Borderless form with visible labels, for the welcome page. */
  plain?: boolean;
  /** Opens a tab from outside the form; `n` changes on every request. */
  request?: { mode: "login" | "signup"; n: number };
}) {
  const t = accountCopy[lang];
  const [mode, setMode] = useState<Mode>(request?.mode ?? "login");
  useEffect(() => {
    if (request) {
      setMode(request.mode);
      setErrorKey(null);
    }
  }, [request]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [terms, acceptTermsBox] = useState(false);
  const [reading, read] = useState<LegalDoc | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<ReturnType<
    typeof parseAuthError
  > | null>(null);
  const [reveal, setReveal] = useState(false);
  const [googleFailed, setGoogleFailed] = useState(oauthFailed);
  const embeddedGoogle = useEmbeddedGoogle();
  // Counts down after a reset email, so the button cannot flood an inbox.
  const [wait, setWait] = useState(0);
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  if (!hasAccounts)
    return <Text style={s.muted}>{misconfigured ? t.invalid : t.offline}</Text>;
  const mail = email.trim();
  const verify = mode === "verify";
  const sent = mode === "sent";
  const secret = mode === "login" || mode === "signup";
  const disabled =
    busy ||
    !/^\S+@\S+\.\S+$/.test(mail) ||
    (secret && !password) ||
    (mode === "signup" &&
      (!terms || !passwordOk(password) || repeat !== password)) ||
    (verify && !/^\d{8}$/.test(code));
  function switchTo(next: Mode) {
    setMode(next);
    setErrorKey(null);
    setGoogleFailed(false);
    setPassword("");
    setReveal(false);
    setRepeat("");
    setCode("");
    acceptTermsBox(false);
  }
  // The reset answer never says whether an account exists: Auth answers an
  // unknown address like a known one, and a rate limit (which only a known
  // address can hit) reads as sent too. The wait above covers the rest.
  const quietLimit = (error: unknown) =>
    (mode === "send" || mode === "sent") &&
    parseAuthError(error) === "rateLimit";
  // Email links return to the landing page they were requested from (/ or /en/),
  // so its default language survives the round trip.
  const returnTo =
    Platform.OS === "web" && typeof window !== "undefined"
      ? window.location.origin + window.location.pathname
      : undefined;
  async function resend() {
    if (!hasAccounts || busy) return;
    setBusy(true);
    setCode("");
    setErrorKey(null);
    try {
      const { error } = await resendAccess(
        mode === "login" ? "verify" : mode,
        mail,
        returnTo,
      );
      if (error && !quietLimit(error)) throw error;
      if (mode === "login") switchTo("verify");
      if (sent) setWait(resetWait);
    } catch (error) {
      setErrorKey(parseAuthError(error));
    } finally {
      setBusy(false);
    }
  }
  async function submit() {
    if (!hasAccounts || disabled) return;
    setBusy(true);
    setErrorKey(null);
    try {
      const result = await submitAccess(
        mode,
        mail,
        password,
        code,
        lang,
        returnTo,
      );
      if (result.error && !quietLimit(result.error)) throw result.error;
      if (mode === "signup") switchTo("verify");
      if (mode === "send") {
        switchTo("sent");
        setWait(resetWait);
      }
    } catch (error) {
      setErrorKey(parseAuthError(error));
    } finally {
      setBusy(false);
    }
  }
  async function googleToken(token: string, rawNonce: string) {
    setBusy(true);
    setErrorKey(null);
    setGoogleFailed(false);
    try {
      // The session arrives through onAuthStateChange.
      await signInWithGoogleToken(token, rawNonce);
    } catch {
      setGoogleFailed(true);
    } finally {
      setBusy(false);
    }
  }
  async function google() {
    setBusy(true);
    setErrorKey(null);
    setGoogleFailed(false);
    // On iPhone home-screen apps Google opens over the page; cancelling
    // returns here without a reload, so unlock the form when the page shows.
    const unlock = () => {
      if (document.visibilityState !== "visible") return;
      setBusy(false);
      window.removeEventListener("pageshow", unlock);
      document.removeEventListener("visibilitychange", unlock);
    };
    window.addEventListener("pageshow", unlock);
    document.addEventListener("visibilitychange", unlock);
    try {
      // Leaves the page on success; the session arrives with the return.
      await signInWithGoogle();
    } catch {
      setGoogleFailed(true);
      setBusy(false);
    }
  }
  // Sign in and sign up share one form; the tabs switch between them. Native
  // apps in link mode send people to the web app to register instead.
  const tabs =
    (mode === "login" || mode === "signup") &&
    !(emailLinks && Platform.OS !== "web");
  const label = (text: string) =>
    plain ? <Text style={[s.strong, { fontSize: 14 }]}>{text}</Text> : null;
  return (
    <View style={plain ? { gap: 14 } : s.card}>
      {!plain && (
        <>
          <Text style={s.section}>{t.account}</Text>
          <Text style={s.muted}>{t.scope}</Text>
        </>
      )}
      {/* New Google accounts accept the terms in the first-sign-in wizard. */}
      {tabs && googleSignIn && (
        <>
          {googleClientId && embeddedGoogle ? (
            <GoogleIdentity
              clientId={googleClientId}
              lang={lang}
              disabled={busy}
              signIn={(token, rawNonce) => void googleToken(token, rawNonce)}
              unavailable={
                <GoogleButton
                  label={t.google}
                  disabled={busy}
                  action={google}
                />
              }
            />
          ) : (
            <GoogleButton label={t.google} disabled={busy} action={google} />
          )}
          {googleFailed && (
            <Text accessibilityRole="alert" style={s.error}>
              {t.googleFailed}
            </Text>
          )}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: theme.line }} />
            <Text style={s.muted}>{t.or}</Text>
            <View style={{ flex: 1, height: 1, backgroundColor: theme.line }} />
          </View>
        </>
      )}
      {tabs && (
        <View
          accessibilityRole="tablist"
          accessibilityLabel={t.modes}
          style={{
            flexDirection: "row",
            backgroundColor: "rgba(0,0,0,0.28)",
            borderWidth: 1,
            borderColor: theme.line,
            borderRadius: 16,
            padding: 4,
            gap: 4,
          }}
        >
          {(["login", "signup"] as const).map((m) => {
            const on = mode === m;
            return (
              <Pressable
                key={m}
                accessibilityRole="tab"
                accessibilityState={{ selected: on, disabled: busy }}
                disabled={busy}
                onPress={() => on || switchTo(m)}
                style={({ pressed }) => [
                  {
                    flex: 1,
                    minHeight: 44,
                    borderRadius: 11,
                    alignItems: "center",
                    justifyContent: "center",
                    paddingHorizontal: 8,
                    borderWidth: 1,
                    borderColor: "transparent",
                    ...motion,
                  },
                  on && {
                    backgroundColor: theme.surfaceStrong,
                    borderColor: theme.edgeTop,
                    shadowColor: "#000",
                    shadowOpacity: 0.4,
                    shadowRadius: 10,
                    shadowOffset: { width: 0, height: 4 },
                  },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: on ? "800" : "600",
                    color: on ? theme.ink : theme.muted,
                    textAlign: "center",
                  }}
                >
                  {m === "signup" ? t.signupTab : t[m]}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
      <View style={s.input}>
        {label(t.email)}
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="email"
          editable={!busy && !verify && !sent}
          accessibilityLabel={t.email}
          placeholder={plain ? t.emailHint : t.email}
          placeholderTextColor={theme.faint}
          value={email}
          onChangeText={(value) => {
            setErrorKey(null);
            setEmail(value);
          }}
          style={[s.field, plain && { minHeight: 52 }]}
        />
      </View>
      {secret && (
        <View style={s.input}>
          {label(t.password)}
          <View style={{ justifyContent: "center" }}>
            <TextInput
              nativeID="access-password"
              accessibilityLabel={t.password}
              placeholder={
                plain
                  ? mode === "signup"
                    ? t.newPasswordHint
                    : t.passwordHint
                  : t.password
              }
              placeholderTextColor={theme.faint}
              value={password}
              editable={!busy}
              secureTextEntry={!reveal}
              autoComplete={
                mode === "signup" ? "new-password" : "current-password"
              }
              onChangeText={(value) => {
                setErrorKey(null);
                setPassword(value);
                if (!value) setReveal(false);
              }}
              style={[
                s.field,
                !!password && { paddingRight: 52 },
                plain && { minHeight: 52 },
              ]}
            />
            {!!password && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={reveal ? t.hide : t.show}
                accessibilityState={{ checked: reveal }}
                onPress={() => setReveal(!reveal)}
                style={({ pressed }) => ({
                  position: "absolute",
                  right: 4,
                  width: 44,
                  height: 44,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Icon
                  name={reveal ? "hide" : "eye"}
                  color={theme.muted}
                  size={20}
                />
              </Pressable>
            )}
          </View>
        </View>
      )}
      {mode === "signup" && (
        <>
          <PasswordTips password={password} lang={lang} />
          <View style={s.input}>
            {label(t.repeat)}
            <TextInput
              nativeID="access-repeat"
              accessibilityLabel={t.repeat}
              placeholder={plain ? t.repeatHint : t.repeat}
              placeholderTextColor={theme.faint}
              value={repeat}
              editable={!busy}
              secureTextEntry={!reveal}
              autoComplete="new-password"
              onChangeText={(value) => {
                setErrorKey(null);
                setRepeat(value);
              }}
              style={[s.field, plain && { minHeight: 52 }]}
            />
          </View>
          {!!repeat && repeat !== password && (
            <Text accessibilityLiveRegion="polite" style={s.error}>
              {t.mismatch}
            </Text>
          )}
          <TermsCheck
            lang={lang}
            checked={terms}
            open={read}
            toggle={() => {
              setErrorKey(null);
              acceptTermsBox(!terms);
            }}
          />
          {/* The texts open over the form, so nothing typed is lost. The
              welcome page shows the links once, under the form. */}
          <LegalDialog doc={reading} lang={lang} close={() => read(null)} />
        </>
      )}
      {verify && emailLinks && (
        <Text accessibilityLiveRegion="polite" style={s.muted}>
          {t.linkSent}
        </Text>
      )}
      {sent && (
        <Text accessibilityLiveRegion="polite" style={s.muted}>
          {t.resetSent}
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
            onChangeText={(value) => {
              setErrorKey(null);
              setCode(value);
            }}
            maxLength={8}
            style={s.field}
          />
        </>
      )}
      {errorKey && (
        <Text accessibilityRole="alert" style={s.error}>
          {errorKey === "failure" ? t.failure : t.errors[errorKey]}
        </Text>
      )}
      {(!verify || !emailLinks) && !sent && (
        <Button
          active
          wide={plain}
          colors={plain ? theme.welcomeAction : undefined}
          trailing={mode === "signup" ? "arrow" : undefined}
          disabled={disabled}
          label={
            mode === "verify"
              ? t.verify
              : mode === "send"
                ? t.sendLink
                : t[mode]
          }
          action={submit}
        />
      )}
      <View style={[s.row, plain && { justifyContent: "center" }]}>
        {(verify ||
          sent ||
          (tabs && mode === "login" && errorKey === "unconfirmed")) && (
          <Button
            disabled={busy || wait > 0}
            label={
              sent
                ? wait
                  ? t.resendIn.replace("{s}", String(wait))
                  : t.resendLink
                : emailLinks
                  ? t.resendLink
                  : t.resend
            }
            action={resend}
          />
        )}
        {mode === "login" ? (
          tabs ? (
            <Button
              link
              disabled={busy}
              label={t.reset}
              action={() => switchTo("send")}
            />
          ) : (
            <Text style={s.muted}>{t.browserOnly}</Text>
          )
        ) : mode === "signup" ? null : (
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

/**
 * Where the password reset email link lands. Shows the form while the link
 * can still work, then success or an expired link. The token leaves the
 * address once it is spent or refused.
 */
export function ResetPassword({
  lang,
  token,
  signIn,
}: {
  lang: Language;
  token: string | null;
  signIn: () => void;
}) {
  const t = accountCopy[lang];
  const [reset] = useState(() =>
    token && hasAccounts ? passwordReset(token) : null,
  );
  const [state, setState] = useState<"form" | "done" | "expired">(
    reset ? "form" : "expired",
  );
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (
      state !== "form" &&
      Platform.OS === "web" &&
      typeof window !== "undefined"
    )
      window.history.replaceState(window.history.state, "", "#reset");
  }, [state]);
  async function save() {
    if (!reset) return;
    setBusy(true);
    setError("");
    try {
      await reset(password);
      setPassword("");
      setRepeat("");
      setState("done");
    } catch (e) {
      const key = resetFailure(e);
      if (key === "expired") setState("expired");
      else if (key === "samePassword") setError(t.samePassword);
      else setError(key === "failure" ? t.failure : t.errors[key]);
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={[s.card, { gap: 16, padding: 24 }]}>
      <Text accessibilityRole="header" style={s.title}>
        {t.resetTitle}
      </Text>
      {state === "form" && (
        <>
          <Text style={s.muted}>{t.resetText}</Text>
          <Field
            label={t.newPassword}
            secureTextEntry
            autoFocus
            editable={!busy}
            autoComplete="new-password"
            value={password}
            onChangeText={(v) => {
              setError("");
              setPassword(v);
            }}
          />
          <PasswordTips password={password} lang={lang} />
          <Field
            label={t.repeat}
            secureTextEntry
            editable={!busy}
            autoComplete="new-password"
            value={repeat}
            onChangeText={(v) => {
              setError("");
              setRepeat(v);
            }}
          />
          {!!repeat && repeat !== password && (
            <Text accessibilityLiveRegion="polite" style={s.error}>
              {t.mismatch}
            </Text>
          )}
          {!!error && (
            <Text accessibilityRole="alert" style={s.error}>
              {error}
            </Text>
          )}
          <Button
            active
            wide
            icon="key"
            label={t.resetSave}
            disabled={busy || !passwordOk(password) || repeat !== password}
            action={() => void save()}
          />
        </>
      )}
      {state !== "form" && (
        <>
          <Text
            accessibilityRole="alert"
            style={state === "done" ? s.success : s.muted}
          >
            {state === "done" ? t.resetDone : t.resetExpired}
          </Text>
          <Button active wide label={t.toLogin} action={signIn} />
        </>
      )}
    </View>
  );
}

/**
 * Google's own button, drawn by Google Identity Services in a frame. If the
 * script is blocked (extension, network) the redirect button stands in.
 */
function GoogleIdentity({
  clientId,
  lang,
  disabled,
  signIn,
  unavailable,
}: {
  clientId: string;
  lang: Language;
  disabled: boolean;
  signIn: (token: string, rawNonce: string) => void;
  unavailable: React.ReactNode;
}) {
  const host = useRef<unknown>(null);
  const [blocked, setBlocked] = useState(false);
  const latest = useRef(signIn);
  latest.current = signIn;
  useEffect(() => {
    // On the web a View renders as a div.
    const parent = host.current as HTMLElement | null;
    if (!parent) return;
    let stop: (() => void) | undefined;
    let live = true;
    renderGoogleButton(parent, clientId, lang, (token, rawNonce) => {
      if (live) latest.current(token, rawNonce);
    }).then(
      (cleanup) => (live ? (stop = cleanup) : cleanup?.()),
      () => live && setBlocked(true),
    );
    return () => {
      live = false;
      stop?.();
    };
  }, [clientId, lang]);
  if (blocked) return <>{unavailable}</>;
  return (
    <View
      ref={host as React.Ref<never>}
      pointerEvents={disabled ? "none" : "auto"}
      style={{
        minHeight: 44,
        alignItems: "center",
        opacity: disabled ? 0.55 : 1,
      }}
    />
  );
}

/** White button with the Google mark, as Google's sign-in guidelines ask. */
function GoogleButton({
  label,
  disabled,
  action,
}: {
  label: string;
  disabled: boolean;
  action: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={action}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        minHeight: 52,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: "#8e918f",
        backgroundColor: "#131314",
        paddingHorizontal: 16,
        opacity: pressed || disabled ? 0.55 : 1,
      })}
    >
      <Svg
        width={20}
        height={20}
        viewBox="0 0 48 48"
        accessibilityElementsHidden
      >
        <Path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <Path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <Path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <Path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
      </Svg>
      <Text style={[s.strong, { color: "#e3e3e3", fontSize: 16 }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function Section({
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
function Field(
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
function useTask(lang: Language) {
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

// Owned by the account-keyed Dashboard so step and draft share one lifetime.
export type OnboardingDraft = {
  step: number;
  picked: string[];
  alias: string;
  area: Area;
  agreed: boolean;
  current: CloudProfile;
};

type Stage = "name" | "albums" | "area" | "notify" | "terms" | "joined";
/**
 * First sign-in wizard: username, albums, optional area, notifications (where
 * the browser supports them), terms when not yet accepted, then a welcome.
 */
export function Onboarding({
  owner,
  followed,
  draft,
  setDraft,
  saveAlbums,
  request,
  lang,
  profile,
  done,
}: {
  owner: string;
  followed: string[];
  draft?: OnboardingDraft;
  setDraft: (value: OnboardingDraft) => void;
  saveAlbums: (ids: string[]) => Promise<void>;
  request: (name: string) => void;
  lang: Language;
  profile: CloudProfile;
  done: (profile: CloudProfile) => void;
}) {
  const t = accountCopy[lang];
  const [reading, read] = useState<LegalDoc | null>(null);
  const state = draft ?? {
    step: 0,
    picked: followed,
    alias: profile.alias ?? "",
    area: profile.area,
    agreed: profile.termsAccepted,
    current: profile,
  };
  const { step, picked, alias, area, agreed, current } = state;
  const { busy, run, status } = useTask(lang);
  const p = pushCopy[lang];
  const support = pushSupport();
  const install = useInstallPrompt();
  const [push, setPush] = useState<
    "idle" | "busy" | "on" | "denied" | "failed"
  >("idle");
  const enable = () => {
    setPush("busy");
    void enablePush(owner, lang).then(
      () => setPush("on"),
      () =>
        setPush(
          typeof Notification !== "undefined" &&
            Notification.permission === "denied"
            ? "denied"
            : "failed",
        ),
    );
  };
  const proceed = (ids: string[]) =>
    run(async () => {
      await saveAlbums(ids);
      setDraft({ ...state, picked: ids, step: step + 1 });
    });
  // Notifications only where this browser can get them (iPhone: once
  // installed); terms only when not yet accepted at sign-up.
  const order: Stage[] = [
    "name",
    "albums",
    "area",
    ...(support !== "none" ? (["notify"] as const) : []),
    ...(profile.termsAccepted ? [] : (["terms"] as const)),
    "joined",
  ];
  const last = order.length - 1;
  const at = order[Math.min(step, last)] ?? "joined";
  const steps = last;
  const name = alias.trim();
  const refused = hasRefusedCharacter(name);
  const valid = name.length >= 2 && name.length <= 30 && !refused;
  // Each step saves at once, so a taken or refused name shows on its own step.
  const save = (patch: Partial<CloudProfile>, next: number) =>
    run(async () => {
      const saved = await remoteProfile(owner, {
        alias: name,
        language: lang,
        area,
        ...patch,
      });
      setDraft({ ...state, current: saved, step: next });
    });
  const finish = () =>
    run(async () => {
      if (!profile.termsAccepted) await acceptTerms(owner);
      setDraft({ ...state, step: last });
    });
  const back = step > 0 && at !== "joined" && (
    <Button
      link
      icon="left"
      label={t.back}
      disabled={busy}
      action={() => setDraft({ ...state, step: step - 1 })}
    />
  );
  const title = {
    name: t.nameTitle,
    albums: copy[lang].collect,
    area: t.areaTitle,
    notify: p.stepTitle,
    terms: t.termsTitle,
    joined: t.joinedTitle,
  }[at];
  return (
    <View style={[s.body, { maxWidth: 560 }]}>
      <View style={[s.card, { gap: 20, padding: 24 }]}>
        {at !== "joined" && (
          <View style={{ gap: 10 }}>
            <View
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 1, max: steps, now: step + 1 }}
              style={{ flexDirection: "row", gap: 6 }}
            >
              {Array.from({ length: steps }, (_, i) => (
                <View
                  key={i}
                  style={{
                    flex: 1,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: i <= step ? theme.brand : theme.line,
                  }}
                />
              ))}
            </View>
            <Text style={[s.label, { color: theme.muted }]}>
              {t.stepOf
                .replace("{n}", String(step + 1))
                .replace("{total}", String(steps))}
            </Text>
          </View>
        )}
        {at === "joined" && (
          <View style={{ alignItems: "center", paddingTop: 8 }}>
            <Avatar id={current.avatar} name={name} size={84} />
          </View>
        )}
        <Text
          accessibilityRole="header"
          style={[s.title, at === "joined" && { textAlign: "center" }]}
        >
          {title}
        </Text>
        {at === "name" && (
          <>
            <Text style={s.muted}>{t.welcomeText}</Text>
            <Field
              label={t.username}
              value={alias}
              maxLength={30}
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              editable={!busy}
              onChangeText={(alias) => setDraft({ ...state, alias })}
              onSubmitEditing={() => valid && !busy && save({}, step + 1)}
            />
            {refused && (
              <Text accessibilityRole="alert" style={s.error}>
                {t.nameCharacters}
              </Text>
            )}
          </>
        )}
        {at === "albums" && (
          <>
            <Text style={s.muted}>{copy[lang].chooseAlbums}</Text>
            <AlbumPicker
              multi
              lang={lang}
              followed={picked}
              change={(picked) => setDraft({ ...state, picked })}
              request={request}
            />
            <Button
              link
              disabled={busy}
              label={copy[lang].skipAlbums}
              action={() => proceed([defaultAlbum.id])}
            />
          </>
        )}
        {at === "area" && (
          <>
            <Text style={[s.strong, { color: theme.brand }]}>{t.areaHint}</Text>
            <AreaPicker
              value={area}
              onChange={(area) => setDraft({ ...state, area })}
              lang={lang}
              disabled={busy}
            />
            {!!area && (
              <View style={[s.row, { flexWrap: "nowrap", gap: 8 }]}>
                <Icon name="owned" color={theme.limeInk} size={18} />
                <Text style={[s.success, { flex: 1 }]}>
                  {t.areaChosen.replace("{area}", areaName(area, lang))}
                </Text>
              </View>
            )}
            <Text style={[s.muted, { fontSize: 13, lineHeight: 18 }]}>
              {t.areaPrivacy}
            </Text>
          </>
        )}
        {at === "notify" && (
          <>
            <Text style={[s.strong, { color: theme.brand, fontSize: 16 }]}>
              {p.stepText}
            </Text>
            {support === "ios" && <Text style={s.muted}>{p.stepIos}</Text>}
            {support === "available" && push !== "on" && (
              <Button
                active
                wide
                icon="bell"
                label={p.on}
                disabled={push === "busy"}
                action={enable}
              />
            )}
            {push === "on" && (
              <Text accessibilityLiveRegion="polite" style={s.success}>
                {p.enabled}
              </Text>
            )}
            {(push === "denied" || push === "failed") && (
              <Text accessibilityRole="alert" style={s.error}>
                {push === "denied" ? p.denied : p.failed}
              </Text>
            )}
            {install && (
              <>
                <Text style={s.muted}>{p.installHint}</Text>
                <Button icon="plus" label={p.install} action={install} />
              </>
            )}
          </>
        )}
        {at === "terms" && (
          <>
            <TermsCheck
              lang={lang}
              checked={agreed}
              open={read}
              toggle={() => setDraft({ ...state, agreed: !agreed })}
            />
            <LegalDialog doc={reading} lang={lang} close={() => read(null)} />
          </>
        )}
        {at === "joined" && (
          <Text
            style={[
              s.muted,
              { textAlign: "center", fontSize: 16, lineHeight: 23 },
            ]}
          >
            {t.joinedText}
          </Text>
        )}
        {status}
        <View
          style={[
            s.between,
            { flexWrap: "wrap" },
            at === "joined" && { justifyContent: "center" },
          ]}
        >
          {back || (at !== "joined" && <View />)}
          {at === "name" && (
            <Button
              active
              trailing="arrow"
              label={t.next}
              disabled={busy || !valid}
              action={() => save({}, step + 1)}
            />
          )}
          {at === "albums" && (
            <Button
              active
              trailing="arrow"
              label={t.next}
              disabled={busy || !picked.length}
              action={() => proceed(picked)}
            />
          )}
          {at === "area" && (
            <Button
              active
              trailing="arrow"
              label={t.next}
              disabled={busy}
              action={() => save({ area }, step + 1)}
            />
          )}
          {at === "notify" && (
            // Until notifications are on here, moving on is "Not now".
            <Button
              link={support === "available" && push !== "on"}
              active={support !== "available" || push === "on"}
              trailing={
                support !== "available" || push === "on" ? "arrow" : undefined
              }
              label={
                support === "available" && push !== "on" ? p.notNow : t.next
              }
              disabled={push === "busy"}
              action={() => setDraft({ ...state, step: step + 1 })}
            />
          )}
          {at === "terms" && (
            <Button
              active
              trailing="arrow"
              label={t.finish}
              disabled={busy || !agreed}
              action={finish}
            />
          )}
          {at === "joined" && (
            <Button
              active
              wide
              trailing="arrow"
              label={t.go}
              action={() => {
                done({ ...current, termsAccepted: true });
              }}
            />
          )}
        </View>
        {at !== "joined" && (
          <View style={{ alignItems: "center" }}>
            <Button
              link
              label={t.signOut}
              disabled={busy}
              action={() => void leaveAccount(owner).catch(() => undefined)}
            />
          </View>
        )}
      </View>
    </View>
  );
}

type ProfileProps = {
  owner: string;
  lang: Language;
  profile: CloudProfile;
  saved: (profile: CloudProfile) => void;
  importStock?: (stock: Library) => Promise<void>;
};
/** Username, avatar, area and the one-time guest collection copy. */
export function ProfilePanel({
  owner,
  lang,
  profile,
  saved,
  importStock,
}: ProfileProps) {
  const t = accountCopy[lang],
    labels = copy[lang];
  const [alias, setAlias] = useState(profile.alias ?? "");
  const [area, setArea] = useState<Area>(profile.area);
  const [consent, setConsent] = useState(!!profile.area);
  const [confirm, setConfirm] = useState(false);
  // A successful copy fills the account, so the parent stops passing importStock.
  // Keep the section until then so the confirmation stays visible.
  const [copied, setCopied] = useState(false);
  const [legacy, setLegacy] = useState<Library>();
  const { busy, run, setMessage, status, error, clearError } = useTask(lang);
  const avatar = useTask(lang);
  const copyTask = useTask(lang);
  useEffect(() => {
    readLocalInventory(owner)
      .then((book) => {
        if (Object.values(book).some((stock) => summarize(stock).owned))
          setLegacy(book);
      })
      .catch(() => {});
  }, [owner]);
  // Names saved before the rule (23 Dec 2026) stay until they are changed.
  const refused =
    hasRefusedCharacter(alias.trim()) && alias.trim() !== profile.alias;
  const valid = alias.trim().length >= 2 && !refused;
  return (
    <>
      <View style={[s.card, s.row, { flexWrap: "nowrap", gap: 16 }]}>
        <Avatar id={profile.avatar} name={profile.alias} size={72} />
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={s.section} numberOfLines={1}>
            {profile.alias}
          </Text>
          <View style={s.row}>
            <View
              style={{
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 12,
                backgroundColor: profile.emailVerified
                  ? theme.limeSoft
                  : theme.noticeBg,
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: "700",
                  color: profile.emailVerified
                    ? theme.limeInk
                    : theme.noticeInk,
                }}
              >
                {profile.emailVerified ? "✓ " + t.verified : t.unverified}
              </Text>
            </View>
          </View>
        </View>
      </View>
      <Section title={t.avatar}>
        <AvatarPicker
          value={profile.avatar}
          disabled={avatar.busy}
          label={(i) => `${t.avatarN} ${i}`}
          choose={(id) =>
            avatar.run(async () => {
              await saveAvatar(owner, id);
              saved({ ...profile, avatar: id });
            })
          }
        />
        {avatar.status}
      </Section>
      <Section title={t.publicInfo}>
        <Field
          label={t.username}
          editable={!busy}
          maxLength={30}
          autoCapitalize="none"
          autoCorrect={false}
          value={alias}
          onChangeText={(v) => {
            setAlias(v);
            clearError();
            setMessage("");
          }}
        />
        {!valid && (
          <Text accessibilityRole="alert" style={s.error}>
            {refused ? t.nameCharacters : t.shortName}
          </Text>
        )}
        {error && status}
        <Text style={s.strong}>{t.area}</Text>
        <AreaPicker
          value={area}
          lang={lang}
          disabled={busy}
          onChange={(a) => {
            if (area !== a) setConsent(false);
            setArea(a);
            setMessage("");
          }}
        />
        <Text style={s.muted}>{t.areaHint}</Text>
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
        {!error && status}
        <View style={s.row}>
          <Button
            active
            label={labels.apply}
            disabled={busy || !valid || (!!area && !consent)}
            action={() =>
              run(async () => {
                const next = await remoteProfile(owner, {
                  alias: alias.trim(),
                  language: lang,
                  area,
                });
                saved({ ...profile, ...next });
                setMessage(labels.updated);
              })
            }
          />
        </View>
      </Section>
      {(importStock || copied) && (
        <Section title={t.collection}>
          {importStock && legacy && (
            <>
              <Text style={s.muted}>{t.previous}</Text>
              <Button
                disabled={copyTask.busy}
                label={t.upload}
                action={() =>
                  copyTask.run(async () => {
                    await importStock(legacy);
                    setCopied(true);
                    copyTask.setMessage(t.uploaded);
                  })
                }
              />
            </>
          )}
          {importStock && (
            <>
              <Text style={s.muted}>{t.importInfo}</Text>
              <Button
                disabled={copyTask.busy}
                label={confirm ? t.confirm : t.import}
                action={() => {
                  if (!confirm) {
                    setConfirm(true);
                    return;
                  }
                  void copyTask.run(async () => {
                    const guest = await readLocalInventory();
                    if (
                      !Object.values(guest).some(
                        (stock) => summarize(stock).owned,
                      )
                    ) {
                      copyTask.setMessage(t.empty);
                      return;
                    }
                    await importStock(guest);
                    setCopied(true);
                    copyTask.setMessage(t.copied);
                  });
                }}
              />
            </>
          )}
          {copyTask.status}
        </Section>
      )}
    </>
  );
}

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

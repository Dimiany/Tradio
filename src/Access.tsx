import { parseAuthError } from "./authErrorParse";
import { resetFailure } from "./resetLink";
import { suggestEmail } from "./emailTypo";
import { useState, useEffect } from "react";
import { View, Text, Platform, Pressable, TextInput } from "react-native";
import { Icon, Button } from "./ui";
import { styles as s, theme, motion } from "./styles";
import { type Language, copy } from "./copy";
import { accountCopy } from "./accountCopy";
import {
  googleReturn,
  oauthFailed,
  hasAccounts,
  misconfigured,
  submitAccess,
  signInWithGoogleToken,
  signInWithGoogle,
  confirmSignup,
  googleSignIn,
  googleClientId,
  passwordReset,
} from "./accounts";
import { LegalDialog } from "./Legal";
import { passwordChecks, passwordOk } from "./password";
import type { LegalDoc } from "./legalCopy";
import { useEmbeddedGoogle } from "./CookieOptions";
import { GoogleIdentity, GoogleButton } from "./GoogleSignIn";
import { TermsCheck, Field } from "./AccountParts";

type Mode = "login" | "signup" | "verify" | "send" | "sent";

/**
 * Live password guidance: the rules Auth enforces (see password.ts), each
 * marked by icon and text, not colour alone.
 */
export function PasswordTips({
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
  waiting,
}: {
  lang: Language;
  /** Borderless form with visible labels, for the welcome page. */
  plain?: boolean;
  /** Opens a tab from outside the form; `n` changes on every request. */
  request?: { mode: "login" | "signup"; n: number };
  /** Hears when the form gives way to "check your email" and back. */
  waiting?: (on: boolean) => void;
}) {
  const t = accountCopy[lang];
  const [mode, setMode] = useState<Mode>(request?.mode ?? "login");
  useEffect(() => {
    if (request) {
      setMode(request.mode);
      setErrorKey(null);
    }
  }, [request]);
  useEffect(() => waiting?.(mode === "verify"), [mode, waiting]);
  const [email, setEmail] = useState("");
  // The address is judged once the person leaves the field, not while typing.
  const [emailLeft, leaveEmail] = useState(false);
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [terms, acceptTermsBox] = useState(false);
  const [reading, read] = useState<LegalDoc | null>(null);
  const [busy, setBusy] = useState(googleReturn !== null);
  const [errorKey, setErrorKey] = useState<ReturnType<
    typeof parseAuthError
  > | null>(null);
  const [reveal, setReveal] = useState(false);
  const [googleFailed, setGoogleFailed] = useState(oauthFailed);
  const embeddedGoogle = useEmbeddedGoogle();
  useEffect(() => {
    let live = true;
    void googleReturn?.then((failed) => {
      if (!live) return;
      setBusy(false);
      if (failed) setGoogleFailed(true);
    });
    return () => {
      live = false;
    };
  }, []);

  if (!hasAccounts)
    return <Text style={s.muted}>{misconfigured ? t.invalid : t.offline}</Text>;
  const mail = email.trim();
  const verify = mode === "verify";
  const sent = mode === "sent";
  const secret = mode === "login" || mode === "signup";
  const badEmail = !/^[^\s@]+@[^\s@]+\.[^\s@.]+$/.test(mail);
  const suggestion = suggestEmail(mail);
  const disabled =
    busy ||
    badEmail ||
    // A misspelt provider would send the link to nobody.
    (mode !== "login" && !!suggestion) ||
    (secret && !password) ||
    (mode === "signup" &&
      (!terms || !passwordOk(password) || repeat !== password));
  function switchTo(next: Mode) {
    setMode(next);
    setErrorKey(null);
    setGoogleFailed(false);
    setPassword("");
    setReveal(false);
    setRepeat("");
    acceptTermsBox(false);
  }
  // The reset answer never says whether an account exists: Auth answers an
  // unknown address like a known one, and a rate limit (which only a known
  // address can hit) reads as sent too.
  const quietLimit = (error: unknown) =>
    mode === "send" && parseAuthError(error) === "rateLimit";
  // Email links return to the landing page they were requested from (/ or /en/),
  // so its default language survives the round trip.
  const returnTo =
    Platform.OS === "web" && typeof window !== "undefined"
      ? window.location.origin + window.location.pathname
      : undefined;
  async function submit() {
    if (!hasAccounts || disabled || verify || sent) return;
    setBusy(true);
    setErrorKey(null);
    try {
      const result = await submitAccess(mode, mail, password, lang, returnTo);
      if (result.error && !quietLimit(result.error)) throw result.error;
      if (mode === "signup") switchTo("verify");
      if (mode === "send") switchTo("sent");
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
  // Registration and recovery links open the web app.
  const tabs = (mode === "login" || mode === "signup") && Platform.OS === "web";
  const label = (text: string) =>
    plain ? <Text style={[s.strong, { fontSize: 14 }]}>{text}</Text> : null;
  return (
    <View style={plain ? { gap: 14 } : s.card}>
      {!plain && !verify && (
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
      {!verify && (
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
              leaveEmail(false);
              setEmail(value);
            }}
            onBlur={() => leaveEmail(true)}
            onSubmitEditing={() => {
              leaveEmail(true);
              void submit();
            }}
            style={[s.field, plain && { minHeight: 52 }]}
          />
          {emailLeft && !!mail && (suggestion || badEmail) && (
            <View style={[s.row, { rowGap: 0 }]}>
              <Text accessibilityLiveRegion="polite" style={s.error}>
                {suggestion
                  ? t.emailTypo.replace("{mail}", () => suggestion)
                  : t.errors.email}
              </Text>
              {!!suggestion && (
                <Button
                  link
                  disabled={busy}
                  label={t.fixEmail}
                  action={() => setEmail(suggestion)}
                />
              )}
            </View>
          )}
        </View>
      )}
      {secret && (
        <View style={s.input}>
          {label(t.password)}
          <View style={{ justifyContent: "center" }}>
            <TextInput
              onSubmitEditing={() => void submit()}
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
              onSubmitEditing={() => void submit()}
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
      {verify && (
        <View style={{ gap: 12 }}>
          <Text accessibilityRole="header" style={s.title}>
            {t.checkInbox}
          </Text>
          <Text style={s.muted}>
            {t.sentTo} <Text style={s.strong}>{mail}</Text>
          </Text>
          <Text accessibilityLiveRegion="polite" style={s.strong}>
            {t.linkSent}
          </Text>
          <Text style={s.muted}>{t.spamHint}</Text>
        </View>
      )}
      {sent && (
        <Text accessibilityLiveRegion="polite" style={s.muted}>
          {t.resetSent}
        </Text>
      )}
      {errorKey && (
        <Text accessibilityRole="alert" style={s.error}>
          {errorKey === "failure" ? t.failure : t.errors[errorKey]}
        </Text>
      )}
      {!verify && !sent && (
        <Button
          active
          wide={plain}
          colors={plain ? theme.welcomeAction : undefined}
          trailing={mode === "signup" ? "arrow" : undefined}
          disabled={disabled}
          label={mode === "send" ? t.sendLink : t[mode]}
          action={submit}
        />
      )}
      <View style={[s.row, plain && { justifyContent: "center" }]}>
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
            label={verify ? t.login : copy[lang].back}
            action={() => switchTo("login")}
          />
        )}
      </View>
    </View>
  );
}

// The app remounts whenever the session changes: when a stored one loads after
// the page opens, and when a reset signs out. What a link already did is kept
// here, so the new screen shows that result and not "expired".
let finishedReset: string | null = null;
let confirmation: {
  token: string;
  result?: ReturnType<typeof confirmSignup>;
} | null = null;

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
    token && hasAccounts
      ? passwordReset(token, () => {
          finishedReset = token;
        })
      : null,
  );
  const [state, setState] = useState<"form" | "done" | "expired">(
    finishedReset && (!token || token === finishedReset)
      ? "done"
      : reset
        ? "form"
        : "expired",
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

export function ConfirmSignup({
  lang,
  token,
  go,
  signedIn,
  switchAccount,
}: {
  lang: Language;
  token: string | null;
  go: (tab: "home" | "login") => void;
  signedIn: boolean;
  /** Signs out of the open account and shows the sign-in form. */
  switchAccount: () => void;
}) {
  const t = accountCopy[lang];
  const [state, setState] = useState<
    "checking" | "confirmed" | "expired" | "failure" | "offline" | "rateLimit"
  >(token || confirmation ? "checking" : "expired");
  useEffect(() => {
    if (Platform.OS !== "web") return;
    window.history.replaceState(null, "", "#confirm");
    if (token && confirmation?.token !== token) confirmation = { token };
    const link = confirmation;
    if (!link || state !== "checking") return;
    let active = true;
    link.result ??= confirmSignup(link.token);
    link.result
      .then((result) => {
        if (!active) return;
        if (result === "home") go("home");
        else setState("confirmed");
      })
      .catch((error) => {
        if (!active) return;
        const key = parseAuthError(error);
        if (key !== "code") link.result = undefined; // "Try again" asks anew
        setState(
          key === "code"
            ? "expired"
            : key === "rateLimit" || key === "offline"
              ? key
              : "failure",
        );
      });
    return () => {
      active = false;
    };
  }, [token, state]);
  const retry =
    state === "failure" || state === "offline" || state === "rateLimit";
  return (
    <View style={s.card}>
      <Text accessibilityLiveRegion="polite" style={s.section}>
        {state === "checking"
          ? t.checking
          : state === "confirmed"
            ? signedIn
              ? t.confirmedOther
              : t.confirmed
            : state === "expired"
              ? t.expired
              : state === "failure"
                ? t.failure
                : t.errors[state]}
      </Text>
      {retry && (
        <Button active label={t.retry} action={() => setState("checking")} />
      )}
      {state === "confirmed" && signedIn && (
        <Button active label={t.switchAccount} action={switchAccount} />
      )}
      {state !== "checking" && (
        <Button
          active={!retry && !(state === "confirmed" && signedIn)}
          label={signedIn ? copy[lang].back : t.login}
          action={() => go(signedIn ? "home" : "login")}
        />
      )}
    </View>
  );
}

import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { AppState, Platform } from "react-native";
import type { Language } from "./copy";
import {
  googleAddress,
  readGoogleReturn,
  stripOAuthError,
  type GoogleRequest,
} from "./oauthReturn";
import { identityOrigins, nonce } from "./googleIdentity";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const web = Platform.OS === "web" && typeof window !== "undefined";
/** Google sign-in: web only, switched on per build with EXPO_PUBLIC_AUTH_GOOGLE=1. */
export const googleSignIn = web && process.env.EXPO_PUBLIC_AUTH_GOOGLE === "1";
const clientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ?? "";
/**
 * The public Google OAuth client ID when this page may use Google's own button
 * (EXPO_PUBLIC_GOOGLE_CLIENT_ID set and the origin registered with Google);
 * otherwise empty, and Google sign-in falls back to the redirect flow.
 */
export const googleClientId =
  googleSignIn &&
  /^\d+-[a-z\d]+\.apps\.googleusercontent\.com$/.test(clientId) &&
  identityOrigins.includes(window.location.origin)
    ? clientId
    : "";
const pkceBrowser = googleSignIn;
/**
 * True when the browser came back from a cancelled or failed Google sign-in.
 * The error parameters are removed from the address before the client starts,
 * so they are shown once and not kept in history.
 */
export const oauthFailed = googleSignIn && takeOAuthError();
function takeOAuthError() {
  const { pathname, search, hash } = window.location;
  const { failed, address } = stripOAuthError(pathname, search, hash);
  if (failed) window.history.replaceState(null, "", address);
  return failed;
}
const googleRequest = "tradio.googleRequest.v1";
// Read before the client and the router see the fragment. The token leaves the
// address at once and the request works a single time.
const googleAnswer = googleClientId ? takeGoogleReturn() : undefined;
function takeGoogleReturn() {
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem(googleRequest);
  } catch {
    // Without storage the answer cannot be matched and is refused.
  }
  const { pathname, search, hash } = window.location;
  const answer = readGoogleReturn(hash, saved, Date.now());
  if (answer !== undefined) {
    window.history.replaceState(null, "", pathname + search);
    try {
      window.localStorage.removeItem(googleRequest);
    } catch {
      // Nothing was stored.
    }
  }
  return answer;
}
// Sessions persist so collectors stay signed in across reloads and restarts:
// localStorage on the web, AsyncStorage on phones. Signing out clears them.
// Trade-off recorded in docs/decisions/2026-12-16-persistent-sessions.md.
const valid =
  (url && /^https:\/\/[a-z\d.-]+(?::\d+)?\/?$/i.test(url)) ||
  (url && /^http:\/\/(127\.0\.0\.1|localhost|10\.0\.2\.2):\d+$/.test(url));
export const accounts =
  valid && url && key?.startsWith("sb_publishable_")
    ? createClient(url, key, {
        auth: {
          persistSession: true,
          storage: web ? window.localStorage : AsyncStorage,
          ...(pkceBrowser ? { flowType: "pkce" as const } : {}),
          detectSessionInUrl: pkceBrowser,
          autoRefreshToken: true,
        },
      })
    : null;
export const misconfigured = !!(url || key) && !accounts;

/**
 * Calls refresh when the owner's row in a version table changes, and once
 * changes are actually flowing. Without `wait`, SUBSCRIBED arrives when the
 * channel joins, which can be seconds before the server streams the table,
 * and a change in that gap is lost until the next timer refresh. Callers
 * still refresh on resume and on a timer for dropped events.
 */
export function watchVersions(
  table: "inventory_versions" | "chat_versions",
  owner: string,
  refresh: () => void,
) {
  const client = accounts;
  if (!client) return () => {};
  const filter = { schema: "public", table, filter: "user_id=eq." + owner };
  const channel = client
    .channel(table + ":" + owner, {
      config: { postgres_changes_options: { wait: true } },
    })
    .on("postgres_changes", { ...filter, event: "INSERT" }, refresh)
    .on("postgres_changes", { ...filter, event: "UPDATE" }, refresh)
    .subscribe((status) => {
      if (status === "SUBSCRIBED") refresh();
    });
  return () => void client.removeChannel(channel);
}

export function useAccount() {
  const [owner, setOwner] = useState<string>();
  useEffect(() => {
    if (!accounts) return;
    const { auth } = accounts;
    const { data } = auth.onAuthStateChange((_event, session) =>
      setOwner(session?.user.id),
    );
    const subscription =
      Platform.OS !== "web"
        ? AppState.addEventListener("change", (state) => {
            if (state === "active") void auth.startAutoRefresh();
            else void auth.stopAutoRefresh();
          })
        : undefined;
    return () => {
      data.subscription.unsubscribe();
      subscription?.remove();
    };
  }, []);
  return owner;
}
export type { Area } from "./areas";
import { parseProfile, type CloudProfile } from "./profileParse";
export type { CloudProfile } from "./profileParse";

export async function rpc(
  name: string,
  params: Record<string, unknown> = {},
  timeout = 15000,
): Promise<unknown> {
  if (!accounts) throw Error("Missing configuration");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const { data, error } = await accounts
      .rpc(name, params)
      .abortSignal(controller.signal);
    if (error) throw error;
    return data;
  } finally {
    clearTimeout(timer);
  }
}
/** The current terms version. The server rejects any other. */
export const termsVersion = 1;
export async function remoteProfile(
  owner: string,
  value?: Pick<CloudProfile, "alias" | "language" | "area">,
): Promise<CloudProfile> {
  const data = value
    ? await rpc("save_collector_profile", {
        p_owner: owner,
        p_alias: value.alias,
        p_language: value.language,
        p_area: value.area,
        p_consent: !!value.area,
      })
    : await rpc("collector_profile", { p_owner: owner });
  return parseProfile(data);
}
export const acceptTerms = (owner: string) =>
  rpc("accept_terms", { p_owner: owner, p_version: termsVersion });
export const saveAvatar = (owner: string, avatar: string | null) =>
  rpc("save_avatar", { p_owner: owner, p_avatar: avatar });
/** Erases the account on the server, then drops the local session. */
export async function deleteAccount(owner: string) {
  await rpc("delete_account", { p_owner: owner });
  await accounts?.auth.signOut({ scope: "local" });
}
/**
 * Leaves the page for Google and comes back to the app root. On registered
 * origins Google returns an ID token straight to this site, so its page names
 * tradio.gr; the address must be an Authorized redirect URI of the OAuth
 * client. Other origins go through Supabase and return with a PKCE code; their
 * address must be allowed in the Supabase Auth redirect list.
 */
export async function signInWithGoogle() {
  if (!accounts || !googleSignIn) throw new Error("Google sign-in is off");
  if (googleClientId) {
    const [pair, state] = await Promise.all([nonce(), nonce()]);
    const request: GoogleRequest = {
      state: state.raw,
      nonce: pair.raw,
      started: Date.now(),
    };
    window.localStorage.setItem(googleRequest, JSON.stringify(request));
    window.location.assign(
      googleAddress(
        googleClientId,
        window.location.origin + "/",
        request.state,
        pair.hashed,
      ),
    );
    return;
  }
  const { error } = await accounts.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: window.location.origin + "/" },
  });
  if (error) throw error;
}
/** Exchanges an ID token from Google's button for a Supabase session. */
export async function signInWithGoogleToken(token: string, rawNonce: string) {
  if (!accounts || !googleClientId) throw new Error("Google sign-in is off");
  const { error } = await accounts.auth.signInWithIdToken({
    provider: "google",
    token,
    nonce: rawNonce,
  });
  if (error) throw error;
}
/**
 * Finishes a return from Google's page; the session arrives through
 * onAuthStateChange. Resolves to whether the sign-in failed.
 */
export const googleReturn: Promise<boolean> | null =
  googleAnswer === undefined
    ? null
    : googleAnswer === null
      ? Promise.resolve(true)
      : signInWithGoogleToken(googleAnswer.token, googleAnswer.nonce).then(
          () => false,
          () => true,
        );
export async function accountEmail() {
  const { data } = (await accounts?.auth.getSession()) ?? { data: null };
  return data?.session?.user.email ?? "";
}
/** Maps server error codes the screens explain to the user. */
export function errorCode(e: unknown) {
  return e && typeof e === "object" && "code" in e && typeof e.code === "string"
    ? e.code
    : "";
}

export const hasAccounts = !!accounts;
/**
 * Password reset from an email link (#reset/<token>). Returns a function that
 * sets the new password. The token is spent only when it is first called, not
 * when the page opens, so mail scanners that open links cannot use it up. It
 * runs in a client of its own that stores nothing, so the app's session is
 * untouched until the reset succeeds. A failed password change (same as the
 * old one, say) keeps the verified session, so the person can try again.
 * Success calls `done`, then signs the account out everywhere, this device
 * included.
 */
export function passwordReset(tokenHash: string, done: () => void) {
  if (!url || !accounts) throw Error("Missing configuration");
  const client = createClient(url, key!, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: "tradio-password-reset",
    },
  });
  let verified = false;
  return async (password: string) => {
    if (!verified) {
      const { error } = await client.auth.verifyOtp({
        token_hash: tokenHash,
        type: "recovery",
      });
      // Any refusal other than a rate limit or an outage means the link is dead.
      if (error)
        throw error.status && error.status < 500 && error.status !== 429
          ? { code: "reset_link_invalid", status: error.status }
          : error;
      verified = true;
    }
    const { error } = await client.auth.updateUser({ password });
    if (error) throw error;
    done();
    await client.auth.signOut({ scope: "global" });
    await accounts?.auth.signOut({ scope: "local" });
  };
}
// A forwarded link may confirm an email but must never silently sign this
// browser into another collector's account. Only resume a matching signup.
const pendingSignup = "tradio-pending-signup";
/** How long an email link works: auth.email.otp_expiry on the server. */
const linkLife = 24 * 3600 * 1000;
export async function submitAccess(
  mode: "login" | "signup" | "send",
  mail: string,
  password: string,
  lang: Language,
  returnTo?: string,
) {
  const auth = accounts!.auth;
  if (mode === "login")
    return auth.signInWithPassword({ email: mail, password });
  if (mode === "send")
    return auth.resetPasswordForEmail(mail, { redirectTo: returnTo });
  const result = await auth.signUp({
    email: mail,
    password,
    options: {
      data: { language: lang, terms: termsVersion },
      emailRedirectTo: returnTo,
    },
  });
  if (web && result.data.user && !result.data.session) {
    try {
      localStorage.setItem(
        pendingSignup,
        result.data.user.id + ":" + Date.now(),
      );
    } catch {
      /* Confirmation still works with a manual sign-in. */
    }
  }
  return result;
}

export async function confirmSignup(token: string) {
  if (!accounts || !url || !web) throw Error("Missing configuration");
  const isolated = createClient(url, key!, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: "tradio-confirm",
    },
  });
  const { data, error } = await isolated.auth.verifyOtp({
    token_hash: token,
    type: "signup",
  });
  if (error) throw error;
  if (!data.session || !data.user) throw Error("Missing session");
  let resume = false;
  try {
    const [id, started] = (localStorage.getItem(pendingSignup) ?? "").split(
      ":",
    );
    if (id === data.user.id) {
      localStorage.removeItem(pendingSignup);
      const age = Date.now() - Number(started);
      resume = age >= 0 && age <= linkLife;
    }
  } catch {
    /* Other devices sign in normally. */
  }
  if (
    resume &&
    window.location.hash === "#confirm" &&
    !(await accounts.auth.getSession()).data.session
  ) {
    // The session change remounts Dashboard with a fresh route.
    window.history.replaceState(null, "", "#home");
    const installed = await accounts.auth.setSession(data.session);
    if (!installed.error) return "home";
  }
  await isolated.auth.signOut({ scope: "local" }).catch(() => undefined);
  return "confirmed";
}
export function authPassword(input: { password: string }) {
  return accounts!.auth.updateUser(input);
}

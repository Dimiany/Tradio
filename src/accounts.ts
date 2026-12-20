import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { AppState, Platform } from "react-native";
import type { Language } from "./copy";
import { stripOAuthError } from "./oauthReturn";
import { identityOrigins } from "./googleIdentity";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const emailLinks = process.env.EXPO_PUBLIC_AUTH_EMAIL_MODE === "link";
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
const linkBrowser = emailLinks && web;
// Email links and Google both return to the web app with a one-time code that
// the client exchanges for a session (PKCE).
const pkceBrowser = linkBrowser || googleSignIn;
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
// Sessions persist so collectors stay signed in across reloads and restarts:
// localStorage on the web, AsyncStorage on phones. Signing out clears them.
// Trade-off recorded in docs/decisions/2026-12-16-persistent-sessions.md.
if (linkBrowser && new URLSearchParams(window.location.search).has("code")) {
  window.history.replaceState(
    null,
    "",
    window.location.pathname + window.location.search + "#profile",
  );
}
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
import { isArea, type Area } from "./areas";
export type CloudProfile = {
  alias: string | null;
  language: Language;
  area: Area;
  avatar: string | null;
  termsAccepted: boolean;
  emailVerified: boolean;
};
/** The current terms version. The server rejects any other. */
export const termsVersion = 1;
export async function remoteProfile(
  value?: Pick<CloudProfile, "alias" | "language" | "area">,
): Promise<CloudProfile> {
  if (!accounts) throw Error("Missing configuration");
  const { data, error } = value
    ? await accounts.rpc("save_collector_profile", {
        p_alias: value.alias,
        p_language: value.language,
        p_area: value.area,
        p_consent: !!value.area,
      })
    : await accounts.rpc("collector_profile");
  if (error) throw error;
  if (
    !data ||
    (data.alias !== null && typeof data.alias !== "string") ||
    (data.language !== "el" && data.language !== "en") ||
    (data.area !== null && !isArea(data.area)) ||
    (data.avatar != null && !/^a(0[1-9]|1[0-2])$/.test(data.avatar))
  )
    throw Error("Invalid profile");
  return {
    alias: data.alias,
    language: data.language,
    area: data.area,
    avatar: data.avatar ?? null,
    termsAccepted: data.termsAccepted === true,
    emailVerified: data.emailVerified === true,
  };
}
async function call(name: string, params: Record<string, unknown>) {
  if (!accounts) throw Error("Missing configuration");
  const { error } = await accounts.rpc(name, params);
  if (error) throw error;
}
export const acceptTerms = (owner: string) =>
  call("accept_terms", { p_owner: owner, p_version: termsVersion });
export const saveAvatar = (owner: string, avatar: string | null) =>
  call("save_avatar", { p_owner: owner, p_avatar: avatar });
/** Erases the account on the server, then drops the local session. */
export async function deleteAccount(owner: string) {
  await call("delete_account", { p_owner: owner });
  await accounts?.auth.signOut({ scope: "local" });
}
/**
 * Leaves the page for Google and comes back to the app root with a PKCE code.
 * The return address must be allowed in the Supabase Auth redirect list.
 */
export async function signInWithGoogle() {
  if (!accounts || !googleSignIn) throw new Error("Google sign-in is off");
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
export async function accountEmail() {
  const { data } = (await accounts?.auth.getSession()) ?? { data: null };
  return data?.session?.user.email ?? "";
}
/** Maps server error codes the screens explain to the user. */
export function errorCode(e: unknown) {
  return (e as { code?: string } | null)?.code ?? "";
}

export const hasAccounts = !!accounts;
export function resendAccess(mode: string, mail: string, returnTo?: string) {
  const auth = accounts!.auth;
  return mode === "verify"
    ? auth.resend({
        type: "signup",
        email: mail,
        options: { emailRedirectTo: returnTo },
      })
    : auth.resetPasswordForEmail(mail, { redirectTo: returnTo });
}
export function submitAccess(
  mode: string,
  mail: string,
  password: string,
  code: string,
  lang: Language,
  returnTo?: string,
) {
  const auth = accounts!.auth;
  return mode === "login"
    ? auth.signInWithPassword({ email: mail, password })
    : mode === "signup"
      ? auth.signUp({
          email: mail,
          password,
          // Recorded by the server as acceptance of this terms version.
          options: {
            data: { language: lang, terms: termsVersion },
            emailRedirectTo: returnTo,
          },
        })
      : mode === "send"
        ? auth.resetPasswordForEmail(mail, {
            redirectTo: returnTo,
          })
        : auth.verifyOtp({
            email: mail,
            token: code,
            type: mode === "verify" ? "signup" : "recovery",
          });
}
export function authPassword(input: { password: string }) {
  return accounts!.auth.updateUser(input);
}

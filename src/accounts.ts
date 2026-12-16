import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { AppState, Platform } from "react-native";
import type { Language } from "./copy";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const emailLinks = process.env.EXPO_PUBLIC_AUTH_EMAIL_MODE === "link";
const web = Platform.OS === "web" && typeof window !== "undefined";
const linkBrowser = emailLinks && web;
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
          ...(linkBrowser ? { flowType: "pkce" as const } : {}),
          detectSessionInUrl: linkBrowser,
          autoRefreshToken: true,
        },
      })
    : null;
export const misconfigured = !!(url || key) && !accounts;

/**
 * Calls refresh when the owner's row in a version table changes, and once the
 * channel is subscribed. The channel joins only after Realtime holds the
 * owner's session token: a join sent without it is accepted as anon, and RLS
 * then hides every change from that channel. Callers still refresh on resume
 * and on a timer, which covers a failed or missing subscription.
 */
export function watchVersions(
  table: "inventory_versions" | "chat_versions",
  owner: string,
  refresh: () => void,
) {
  const client = accounts;
  if (!client) return () => {};
  let channel: ReturnType<typeof client.channel> | undefined;
  let stopped = false;
  void (async () => {
    const { data } = await client.auth.getSession();
    const session = data.session;
    if (stopped || session?.user.id !== owner) return;
    await client.realtime.setAuth(session.access_token);
    if (stopped) return;
    const filter = { schema: "public", table, filter: "user_id=eq." + owner };
    channel = client
      .channel(table + ":" + owner)
      .on("postgres_changes", { ...filter, event: "INSERT" }, refresh)
      .on("postgres_changes", { ...filter, event: "UPDATE" }, refresh)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") refresh();
      });
  })().catch(() => undefined);
  return () => {
    stopped = true;
    if (channel) void client.removeChannel(channel);
  };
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
export type Area = "athens" | "piraeus" | null;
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
    ![null, "athens", "piraeus"].includes(data.area) ||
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
export async function accountEmail() {
  const { data } = (await accounts?.auth.getSession()) ?? { data: null };
  return data?.session?.user.email ?? "";
}
/** Maps server error codes the screens explain to the user. */
export function errorCode(e: unknown) {
  return (e as { code?: string } | null)?.code ?? "";
}

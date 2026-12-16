import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { AppState, Platform } from "react-native";
import type { Language } from "./copy";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const valid =
  (url && /^https:\/\/[a-z\d.-]+(?::\d+)?\/?$/i.test(url)) ||
  (url && /^http:\/\/(127\.0\.0\.1|localhost|10\.0\.2\.2):\d+$/.test(url));
export const accounts =
  valid && url && key?.startsWith("sb_publishable_")
    ? createClient(url, key, {
        auth: {
          persistSession: false,
          detectSessionInUrl: false,
          autoRefreshToken: true,
        },
      })
    : null;
export const misconfigured = !!(url || key) && !accounts;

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
type CloudProfile = { alias: string | null; language: Language; area: Area };
export async function remoteProfile(
  value?: CloudProfile,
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
    ![null, "athens", "piraeus"].includes(data.area)
  )
    throw Error("Invalid profile");
  return data;
}

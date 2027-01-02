import { accounts, rpc, deleteAccount } from "./accounts";
import type { Language } from "./copy";
import { parsePushResult } from "./notificationParse";

// VAPID public keys are public by design. Builds against a hosted Supabase
// project use its key unless the build variable overrides it.
const projectKeys = {
  // Production
  zztwmvjrddrvnxcpnvba:
    "BF3AG74F2piEoASkLt-EY9gRSmkOI63_PfYsudFAwMeUF_IMN3ubKv8ayC5orS2pcIizWCJzP6phISbsIyUsRh8",
  // Staging
  bdbvleiixcpfplpuyepx:
    "BP-IlTSEGloC-sb-1jGa4AZeeYnjqb1k6v_KJwKbuJ8_tkg69a6-QuizUq1nGcs_YPzRgTk9v9F9jeVS4CQSrBA",
};
const publicKey =
  process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY ||
  Object.entries(projectKeys).find(([project]) =>
    process.env.EXPO_PUBLIC_SUPABASE_URL?.includes(project),
  )?.[1];
const cacheName = "tradio-push";
// The account that had notifications on when it signed out of this device.
const resumeKey = "tradio-push-resume";
const enabled = () =>
  typeof window !== "undefined" &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;
export function pushSupport() {
  if (!publicKey || typeof window === "undefined") return "none";
  if (
    (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) &&
    !window.matchMedia("(display-mode: standalone)").matches &&
    !("standalone" in navigator && navigator.standalone)
  )
    return "ios";
  return enabled() ? "available" : "none";
}
async function current() {
  if (!enabled()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager?.getSubscription()) ?? null;
}
export async function subscribed(owner: string) {
  const marker = await (await caches.open(cacheName)).match("/push-owner");
  return (await marker?.text()) === owner && !!(await current());
}
async function pushRequest(
  name: string,
  args: Record<string, string>,
  timeout = 8000,
) {
  parsePushResult(await rpc(name, args, timeout));
}
export async function enablePush(owner: string, lang: Language) {
  if (!publicKey || (await Notification.requestPermission()) !== "granted")
    throw Error();
  // ready can remain pending indefinitely when registration failed.
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration?.active) throw Error();
  const existing = await registration.pushManager.getSubscription();
  const subscription =
    existing ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: publicKey,
    }));
  try {
    const keys = subscription.toJSON().keys;
    if (!keys?.p256dh || !keys.auth) throw Error();
    const cache = await caches.open(cacheName);
    await pushRequest("save_push_subscription", {
      p_owner: owner,
      p_endpoint: subscription.endpoint,
      p_p256dh: keys.p256dh,
      p_auth: keys.auth,
      p_lang: lang,
    });
    await cache.put("/push-owner", new Response(owner));
    await cache.put("/push-language", new Response(lang));
  } catch (error) {
    if (!existing) await subscription.unsubscribe();
    throw error;
  }
}
export async function disablePush(owner: string, timeout = 8000) {
  if (!enabled()) return;
  await caches.delete(cacheName).catch(() => false);
  const sub = await current();
  if (!sub) return;
  const outcomes = await Promise.allSettled([
    sub.unsubscribe(),
    pushRequest(
      "delete_push_subscription",
      { p_owner: owner, p_endpoint: sub.endpoint },
      timeout,
    ),
  ]);
  if (outcomes.some((result) => result.status === "rejected")) throw Error();
}
/** Turns notifications back on for the account that left with them on. */
export async function resumePush(owner: string, lang: Language) {
  if (
    pushSupport() !== "available" ||
    Notification.permission !== "granted" ||
    localStorage.getItem(resumeKey) !== owner
  )
    return false;
  // A failure keeps the choice, so the next visit tries again.
  await enablePush(owner, lang);
  localStorage.removeItem(resumeKey);
  return true;
}
// A network failure must never trap someone in a shared device session.
export async function leaveAccount(owner: string, erase = false) {
  try {
    if (erase) {
      if (localStorage.getItem(resumeKey) === owner)
        localStorage.removeItem(resumeKey);
    } else if (enabled() && (await subscribed(owner)))
      localStorage.setItem(resumeKey, owner);
  } catch {
    // Storage is blocked or absent; signing out matters more.
  }
  // Bounded: offline, the provider retires the endpoint once the browser unsubscribed.
  await disablePush(owner, 3000).catch(() => undefined);
  if (erase) return deleteAccount(owner);
  const result = await accounts?.auth.signOut({ scope: "local" });
  if (result?.error) throw result.error;
}

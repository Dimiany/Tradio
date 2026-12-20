import { accounts, deleteAccount } from "./accounts";
import type { Language } from "./copy";
import { parsePushResult } from "./notificationParse";

// The VAPID public key is public by design. Builds against production Supabase
// use the production key unless the build variable overrides it.
const productionKey =
  "BF3AG74F2piEoASkLt-EY9gRSmkOI63_PfYsudFAwMeUF_IMN3ubKv8ayC5orS2pcIizWCJzP6phISbsIyUsRh8";
const publicKey =
  process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY ||
  (process.env.EXPO_PUBLIC_SUPABASE_URL?.includes("zztwmvjrddrvnxcpnvba")
    ? productionKey
    : undefined);
const cacheName = "tradio-push";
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
async function rpc(name: string, args: Record<string, string>, timeout = 8000) {
  if (!accounts) throw Error();
  const { data, error } = await accounts
    .rpc(name, args)
    .abortSignal(AbortSignal.timeout(timeout));
  if (error) throw error;
  parsePushResult(data);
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
    await rpc("save_push_subscription", {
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
    rpc(
      "delete_push_subscription",
      { p_owner: owner, p_endpoint: sub.endpoint },
      timeout,
    ),
  ]);
  if (outcomes.some((result) => result.status === "rejected")) throw Error();
}
// A network failure must never trap someone in a shared device session.
export async function leaveAccount(owner: string, erase = false) {
  // Bounded: offline, the provider retires the endpoint once the browser unsubscribed.
  await disablePush(owner, 3000).catch(() => undefined);
  if (erase) return deleteAccount(owner);
  const result = await accounts?.auth.signOut({ scope: "local" });
  if (result?.error) throw result.error;
}

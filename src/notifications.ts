// Notifications for the bell: network calls. The UI lives in NotificationBell.tsx.
import { useCallback, useEffect, useRef, useState } from "react";
import { accounts } from "./accounts";
import { parseNotifications, type Notifications } from "./notificationParse";
export * from "./notificationParse";

async function request(name: string, params: Record<string, unknown>) {
  if (!accounts) throw Error("Missing configuration");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await accounts
      .rpc(name, params)
      .abortSignal(controller.signal);
    if (response.error) throw response.error;
    return response.data as unknown;
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchNotifications(owner: string, before?: number) {
  return parseNotifications(
    await request("my_notifications", {
      p_owner: owner,
      p_before: before ?? null,
      p_limit: 30,
    }),
  );
}

/** Marks rows up to `upto` as read and returns the remaining unread count. */
export async function markNotificationsRead(owner: string, upto: number) {
  const unread = await request("mark_notifications_read", {
    p_owner: owner,
    p_upto: upto,
  });
  if (typeof unread !== "number") throw Error("Invalid unread count");
  return unread;
}

/**
 * Every source event also bumps the chat counter, so `hint` (the chat inbox
 * object, replaced on each chat refresh) tells when to refetch.
 */
export function useNotifications(owner: string | undefined, hint: unknown) {
  const [data, setData] = useState<Notifications>();
  const generation = useRef(0);
  const refresh = useCallback(() => {
    if (!owner) return;
    const requestId = ++generation.current;
    fetchNotifications(owner).then(
      (value) => {
        if (requestId === generation.current) setData(value);
      },
      () => {
        // Keep what we have; the next hint or resume retries.
      },
    );
  }, [owner]);
  useEffect(refresh, [refresh, hint]);
  const markRead = useCallback(async () => {
    const top = data?.items[0];
    if (!owner || !top || !data.unread) return;
    try {
      const remaining = await markNotificationsRead(owner, top.id);
      // A newer page may have arrived while the receipt was in flight.
      setData((current) =>
        current === data
          ? {
              ...data,
              unread: remaining,
              items: data.items.map((i) => ({ ...i, read: true })),
            }
          : current,
      );
    } catch {
      // Keep unread state when offline. Closing the panel again retries.
    } finally {
      refresh();
    }
  }, [owner, data, refresh]);
  return { data, refresh, markRead };
}

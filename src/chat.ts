// Chat between collectors: network calls. Screens live in ChatScreens.tsx.
import { accounts } from "./accounts";
import {
  count,
  isFriend,
  parseFriends,
  parseInbox,
  parseMessage,
  parseThread,
  type FriendState,
} from "./chatParse";
export * from "./chatParse";

async function chatRequest(name: string, params: Record<string, unknown>) {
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

/** Keep clientId for retries: the server returns the stored message instead of a copy. */
export async function sendMessage(
  owner: string,
  partner: string,
  clientId: string,
  body: string,
) {
  return parseMessage(
    await chatRequest("send_message", {
      p_owner: owner,
      p_partner: partner,
      p_client_id: clientId,
      p_body: body,
    }),
  );
}

export async function fetchThread(
  owner: string,
  partner: string,
  before?: number,
) {
  return parseThread(
    await chatRequest("chat_messages", {
      p_owner: owner,
      p_partner: partner,
      p_before: before ?? null,
      p_limit: 50,
    }),
  );
}

export async function fetchInbox(owner: string) {
  return parseInbox(
    await chatRequest("chat_conversations", { p_owner: owner }),
  );
}

export async function markRead(owner: string, partner: string, until?: number) {
  const unread = await chatRequest("mark_chat_read", {
    p_owner: owner,
    p_partner: partner,
    p_until: until ?? null,
  });
  if (!count(unread)) throw Error("Invalid unread count");
  return unread as number;
}

export async function reportMessage(
  owner: string,
  message: number,
  reason: "spam" | "abuse" | "scam" | "other",
) {
  await chatRequest("report_message", {
    p_owner: owner,
    p_message: message,
    p_reason: reason,
  });
}

export async function fetchFriends(owner: string) {
  return parseFriends(await chatRequest("my_friends", { p_owner: owner }));
}

/** A random v4 UUID for idempotent retries, with or without crypto.randomUUID. */
export function clientId() {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  const b = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export async function requestFriend(owner: string, partner: string) {
  const state = await chatRequest("request_friend", {
    p_owner: owner,
    p_partner: partner,
  });
  if (!isFriend(state)) throw Error("Invalid friend state");
  return state;
}

export async function removeFriend(owner: string, partner: string) {
  await chatRequest("remove_friend", { p_owner: owner, p_partner: partner });
}

export async function blockCollector(owner: string, partner: string) {
  await chatRequest("block_collector", { p_owner: owner, p_partner: partner });
}

/**
 * Calls refresh whenever the account's chat counter changes. The channel carries
 * no message content. Callers should also refresh on resume and every 60 s.
 */
export function watchChat(owner: string, refresh: () => void) {
  const client = accounts;
  if (!client) return () => {};
  const filter = {
    schema: "public",
    table: "chat_versions",
    filter: "user_id=eq." + owner,
  };
  const channel = client
    .channel("chat:" + owner)
    .on("postgres_changes", { ...filter, event: "INSERT" }, () => refresh())
    .on("postgres_changes", { ...filter, event: "UPDATE" }, () => refresh())
    .subscribe((status) => {
      if (status === "SUBSCRIBED") refresh();
    });
  return () => void client.removeChannel(channel);
}

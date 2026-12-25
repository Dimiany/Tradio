// Chat between collectors: network calls. Screens live in ChatScreens.tsx.
import { rpc, watchVersions } from "./accounts";
import {
  count,
  isFriend,
  parseBlocks,
  parseFriends,
  parseInbox,
  parseMessage,
  parseThread,
  type FriendState,
} from "./chatParse";
export * from "./chatParse";

/** Keep clientId for retries: the server returns the stored message instead of a copy. */
export async function sendMessage(
  owner: string,
  partner: string,
  clientId: string,
  body: string,
) {
  return parseMessage(
    await rpc("send_message", {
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
    await rpc("chat_messages", {
      p_owner: owner,
      p_partner: partner,
      p_before: before ?? null,
      p_limit: 50,
    }),
  );
}

export async function fetchInbox(owner: string) {
  return parseInbox(await rpc("chat_conversations", { p_owner: owner }));
}

export async function markRead(owner: string, partner: string, until?: number) {
  const unread = await rpc("mark_chat_read", {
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
  await rpc("report_message", {
    p_owner: owner,
    p_message: message,
    p_reason: reason,
  });
}

export async function fetchFriends(owner: string) {
  return parseFriends(await rpc("my_friends", { p_owner: owner }));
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
  const state = await rpc("request_friend", {
    p_owner: owner,
    p_partner: partner,
  });
  if (!isFriend(state)) throw Error("Invalid friend state");
  return state;
}

export async function removeFriend(owner: string, partner: string) {
  await rpc("remove_friend", { p_owner: owner, p_partner: partner });
}

export async function blockCollector(owner: string, partner: string) {
  await rpc("block_collector", { p_owner: owner, p_partner: partner });
}

export async function fetchBlocks(owner: string) {
  return parseBlocks(await rpc("my_blocks", { p_owner: owner }));
}

export async function unblockCollector(owner: string, partner: string) {
  await rpc("unblock_collector", { p_owner: owner, p_partner: partner });
}

/**
 * Calls refresh whenever the account's chat counter changes. The channel carries
 * no message content. Callers should also refresh on resume and every 60 s.
 */
export function watchChat(owner: string, refresh: () => void) {
  return watchVersions("chat_versions", owner, () => refresh());
}

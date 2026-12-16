// Chat between collectors. Screens come in sprint 9; this module holds the calls.
import { accounts } from "./accounts";
import {
  count,
  isFriend,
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

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AppState,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import {
  blockCollector,
  clientId,
  fetchFriends,
  fetchInbox,
  fetchThread,
  markRead,
  maxMessageLength,
  removeFriend,
  reportMessage,
  requestFriend,
  sendMessage,
  watchChat,
  type ChatMessage,
  type Friends,
  type FriendState,
  followState,
  type Inbox,
  type Thread,
} from "./chat";
import { chatCopy } from "./chatCopy";
import { errorCode } from "./accounts";
import { Avatar } from "./Avatar";
import { BackButton, Button, Icon, IconButton, Notice } from "./ui";
import { paper, styles as s, theme } from "./styles";
import type { Language } from "./copy";

const locale = (lang: Language) => (lang === "el" ? "el-GR" : "en-GB");
function when(iso: string, lang: Language) {
  const date = new Date(iso);
  const today = new Date().toDateString() === date.toDateString();
  return new Intl.DateTimeFormat(
    locale(lang),
    today
      ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }
      : { day: "numeric", month: "short" },
  ).format(date);
}
function preview(m: ChatMessage | null, lang: Language) {
  const t = chatCopy[lang];
  if (!m) return "";
  if (m.kind === "system") return t.events[m.body];
  if (m.hidden || m.body === null) return t.hidden;
  return (m.from === "me" ? t.you + ": " : "") + m.body;
}

/** Inbox and friends, refreshed by the Realtime hint and every minute. */
export function useChat(owner?: string) {
  const [inbox, setInbox] = useState<Inbox>();
  const [friends, setFriends] = useState<Friends>();
  const [failed, setFailed] = useState(false);
  const refresh = useCallback(() => {
    if (!owner) return;
    Promise.all([fetchInbox(owner), fetchFriends(owner)])
      .then(([i, f]) => {
        setInbox(i);
        setFriends(f);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, [owner]);
  useEffect(() => {
    if (!owner) return;
    // Realtime is only a hint: a network that blocks it must not delay the inbox.
    refresh();
    const stop = watchChat(owner, refresh);
    const timer = setInterval(refresh, 60000);
    const resume = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => {
      resume.remove();
      stop();
      clearInterval(timer);
    };
  }, [owner, refresh]);
  return { inbox, friends, failed, refresh };
}

function Row({
  children,
  onPress,
  label,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  label: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({
        pressed,
        hovered,
      }: {
        pressed: boolean;
        hovered?: boolean;
      }) => [
        s.row,
        {
          flexWrap: "nowrap",
          paddingVertical: 12,
          paddingHorizontal: 12,
          borderRadius: 14,
          backgroundColor: pressed || hovered ? theme.brandSoft : "transparent",
        },
      ]}
    >
      {children}
    </Pressable>
  );
}

export function ChatInbox({
  requests,
  owner,
  lang,
  chat,
  open,
  profile,
}: {
  owner: string;
  lang: Language;
  chat: ReturnType<typeof useChat>;
  requests: boolean;
  open: (partner: string) => void;
  /** Opens the page of a collector. */
  profile: (partner: string) => void;
}) {
  const t = chatCopy[lang];
  const { inbox, friends, failed, refresh } = chat;
  if (!inbox)
    return (
      <View style={s.card}>
        <Text style={s.muted}>{failed ? t.loadFailed : "…"}</Text>
        {failed && <Button label={t.retry} action={refresh} />}
      </View>
    );
  if (requests)
    return friends ? (
      <Follows
        owner={owner}
        lang={lang}
        lists={friends}
        {...{ open, profile, refresh }}
      />
    ) : null;
  return (
    <>
      {friends && (
        <View style={s.row}>
          <Button
            icon="friend"
            label={`${t.followers} (${friends.friends.length + friends.incoming.length}) · ${t.following} (${friends.friends.length + friends.outgoing.length})`}
            action={() => open("requests")}
          />
        </View>
      )}
      <View style={[s.card, { padding: 8, gap: 0 }]}>
        {!inbox.conversations.length && (
          <View style={{ padding: 16, gap: 8, alignItems: "center" }}>
            <Icon name="chat" size={36} color={theme.brandLine} />
            <Text style={s.section}>{t.empty}</Text>
            <Text style={[s.muted, { textAlign: "center", maxWidth: 420 }]}>
              {t.emptyTip}
            </Text>
          </View>
        )}
        {inbox.conversations.map((c, i) => (
          <View
            key={c.partner.id}
            style={
              i ? { borderTopWidth: 1, borderColor: theme.line } : undefined
            }
          >
            <Row
              label={
                c.partner.alias + (c.unread ? `, ${c.unread} ${t.unread}` : "")
              }
              onPress={() => open(c.partner.id)}
            >
              <Avatar id={c.partner.avatar} name={c.partner.alias} size={48} />
              <View style={{ flex: 1, gap: 3 }}>
                <View style={[s.between, { flexWrap: "nowrap" }]}>
                  <Text style={[s.strong, { flex: 1 }]} numberOfLines={1}>
                    {c.partner.alias}
                    {c.partner.verified ? " ✓" : ""}
                  </Text>
                  {c.last && (
                    <Text style={[s.muted, { fontSize: 12 }]}>
                      {when(c.last.createdAt, lang)}
                    </Text>
                  )}
                </View>
                <View style={[s.between, { flexWrap: "nowrap" }]}>
                  <Text
                    numberOfLines={1}
                    style={[
                      s.muted,
                      { flex: 1 },
                      !!c.unread && { color: theme.ink, fontWeight: "600" },
                    ]}
                  >
                    {preview(c.last, lang)}
                  </Text>
                  {!!c.unread && (
                    <View
                      style={{
                        minWidth: 22,
                        height: 22,
                        borderRadius: 11,
                        backgroundColor: theme.signup,
                        alignItems: "center",
                        justifyContent: "center",
                        paddingHorizontal: 6,
                      }}
                    >
                      <Text
                        style={{
                          color: "#ffffff",
                          fontSize: 12,
                          fontWeight: "800",
                        }}
                      >
                        {c.unread}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </Row>
          </View>
        ))}
      </View>
    </>
  );
}

/** Opens the conversation with a collector, beside the follow button. */
export function ChatButton({
  label,
  alias,
  action,
}: {
  label: string;
  alias: string;
  action: () => void;
}) {
  const narrow = useWindowDimensions().width < 380;
  return (
    <Button
      pill
      icon={narrow ? undefined : "chat"}
      label={label}
      hint={`${label} · ${alias}`}
      action={action}
    />
  );
}

/** Follows with a labelled button; once following, an icon unfollows. */
export function FollowButton({
  owner,
  lang,
  partner,
  alias,
  state,
  changed,
}: {
  owner: string;
  lang: Language;
  partner: string;
  alias: string;
  state: FriendState;
  changed: () => void;
}) {
  const t = chatCopy[lang];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // The label keeps its words whole beside the message and block buttons.
  const narrow = useWindowDimensions().width < 380;
  const following = state === "friends" || state === "outgoing";
  const label = state === "incoming" ? t.followBack : t.follow;
  async function toggle() {
    setBusy(true);
    setError("");
    try {
      await (following ? removeFriend : requestFriend)(owner, partner);
    } catch (e) {
      setError(errorCode(e) === "PT429" ? t.followLimit : t.followFailed);
    } finally {
      setBusy(false);
      changed();
    }
  }
  return (
    <View style={{ flexShrink: 1, alignItems: "flex-start", gap: 4 }}>
      {following ? (
        <IconButton
          icon="unfriend"
          label={t.unfollowHint(alias)}
          disabled={busy}
          action={() => void toggle()}
        />
      ) : (
        <Button
          pill
          icon={narrow ? undefined : "friend"}
          label={label}
          hint={`${label} · ${alias}`}
          disabled={busy}
          action={() => void toggle()}
        />
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
    </View>
  );
}

function Follows({
  owner,
  lang,
  lists,
  open,
  profile,
  refresh,
}: {
  owner: string;
  lang: Language;
  lists: Friends;
  open: (partner: string) => void;
  profile: (partner: string) => void;
  refresh: () => void;
}) {
  const t = chatCopy[lang];
  const [busy, setBusy] = useState("");
  const [failed, setFailed] = useState(false);
  async function remove(partner: string) {
    setBusy(partner);
    setFailed(false);
    try {
      await removeFriend(owner, partner);
    } catch {
      setFailed(true);
    } finally {
      setBusy("");
      refresh();
    }
  }
  const sections = [
    {
      title: t.followers,
      empty: t.noFollowers,
      people: [...lists.incoming, ...lists.friends],
    },
    {
      title: t.following,
      empty: t.noFollowing,
      people: [...lists.outgoing, ...lists.friends],
    },
  ];
  return (
    <>
      {failed && <Notice text={t.followFailed} />}
      {sections.map(({ title, empty, people }) => (
        <View key={title} role="region" aria-label={title} style={s.card}>
          <Text accessibilityRole="header" style={s.section}>
            {title} ({people.length})
          </Text>
          {!people.length && <Text style={s.muted}>{empty}</Text>}
          {people.map((f) => {
            const state = followState(lists, f.id);
            return (
              <View key={f.id} role="group" aria-label={f.alias} style={s.row}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t.profile(f.alias)}
                  onPress={() => profile(f.id)}
                  style={({ pressed }) => [
                    {
                      flex: 1,
                      minWidth: "60%",
                      minHeight: 44,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                    },
                    pressed && { opacity: 0.55 },
                  ]}
                >
                  <Avatar id={f.avatar} name={f.alias} size={40} />
                  <Text style={[s.strong, { flexShrink: 1 }]} numberOfLines={1}>
                    {f.alias}
                  </Text>
                </Pressable>
                <View style={[s.row, { gap: 8, maxWidth: "100%" }]}>
                  <FollowButton
                    owner={owner}
                    lang={lang}
                    partner={f.id}
                    alias={f.alias}
                    state={state}
                    changed={refresh}
                  />
                  <ChatButton
                    label={t.message}
                    alias={f.alias}
                    action={() => open(f.id)}
                  />
                  {state === "incoming" && (
                    <Button
                      link
                      label={t.removeFollower}
                      hint={`${t.removeFollower} · ${f.alias}`}
                      disabled={busy === f.id}
                      action={() => void remove(f.id)}
                    />
                  )}
                </View>
              </View>
            );
          })}
        </View>
      ))}
    </>
  );
}

// Mobile Safari pans and shrinks the visual viewport while the layout
// viewport stays tall. Keep the whole thread, including the tabs, inside it.
export function ThreadViewport({ children }: { children: React.ReactNode }) {
  const [insets, setInsets] = useState({ paddingTop: 0, paddingBottom: 0 });
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const viewport = window.visualViewport;
    if (!viewport) return;
    function fit() {
      if (!viewport) return;
      const top = viewport.scale === 1 ? Math.max(0, viewport.offsetTop) : 0;
      const bottom =
        viewport.scale === 1
          ? Math.max(0, window.innerHeight - viewport.height - top)
          : 0;
      setInsets({ paddingTop: top, paddingBottom: bottom });
    }
    fit();
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
    };
  }, []);
  return (
    <KeyboardAvoidingView
      style={[{ flex: 1 }, insets]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {children}
    </KeyboardAvoidingView>
  );
}

const wrapMessage =
  Platform.OS === "web" ? ({ overflowWrap: "anywhere" } as const) : {};
type Pending = { clientId: string; body: string; failed?: boolean };

export function ChatThread({
  owner,
  lang,
  partner,
  inbox,
  back,
  changed,
}: {
  owner: string;
  lang: Language;
  partner: string;
  inbox?: Inbox;
  back: () => void;
  /** Called after reading or sending, so the inbox and badge refresh. */
  changed: () => void;
}) {
  const t = chatCopy[lang];
  const [thread, setThread] = useState<Thread>();
  const [older, setOlder] = useState<ChatMessage[]>([]);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState("");
  const [pending, setPending] = useState<Pending>();
  const [notice, setNotice] = useState("");
  const [reporting, setReporting] = useState<number>();
  const [confirmBlock, setConfirmBlock] = useState(false);
  const lastRead = useRef(0);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const history = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [focused, focus] = useState(false);
  const atEnd = useRef(true);
  function showLatest() {
    if (atEnd.current) history.current?.scrollToEnd({ animated: false });
  }

  const load = useCallback(() => {
    fetchThread(owner, partner)
      .then((next) => {
        setThread(next);
        setFailed(false);
        const newest = next.messages[0]?.id ?? 0;
        if (newest > lastRead.current) {
          lastRead.current = newest;
          markRead(owner, partner, newest).then(changed, () => {});
        }
      })
      .catch(() => setFailed(true));
  }, [owner, partner, changed]);
  // useChat owns the account's channel and fallback poll. Supabase reuses
  // channels by topic and rejects a second listener after subscription.
  useEffect(() => {
    load();
  }, [inbox, load]);

  async function send(retry?: Pending) {
    const item = retry ?? { clientId: clientId(), body: text.trim() };
    if (!item.body || (pending && !pending.failed)) return;
    if (!retry) input.current?.focus();
    atEnd.current = true;
    setPending(item);
    setNotice("");
    if (!retry) setText("");
    try {
      await sendMessage(owner, partner, item.clientId, item.body);
      setPending(undefined);
      load();
      changed();
    } catch (e) {
      const code = errorCode(e);
      setPending({ ...item, failed: true });
      const message = (e as { message?: unknown } | null)?.message;
      setNotice(
        code !== "PT429"
          ? t.failed
          : message === "New chat limit"
            ? t.newLimit
            : t.limit,
      );
      if (code === "42501" || code === "PT403") load();
    }
  }
  async function loadOlder() {
    const all = [...(thread?.messages ?? []), ...older];
    const oldest = all[all.length - 1]?.id;
    if (!oldest) return;
    try {
      const page = await fetchThread(owner, partner, oldest);
      setOlder([...older, ...page.messages]);
      if (thread) setThread({ ...thread, hasMore: page.hasMore });
    } catch {
      setNotice(t.loadFailed);
    }
  }
  if (!thread)
    return (
      <View style={[s.card, { flex: 1 }]}>
        <BackButton lang={lang} action={back} />
        <Text style={s.muted}>{failed ? t.loadFailed : "…"}</Text>
        {failed && <Button label={t.retry} action={load} />}
      </View>
    );
  const p = thread.partner;
  const messages = [...thread.messages, ...older].reverse();
  return (
    <View
      style={{
        flex: 1,
        width: "100%",
        maxWidth: 820,
        alignSelf: "center",
        paddingHorizontal: 10,
      }}
    >
      <View style={[s.row, { flexWrap: "nowrap" }]}>
        <BackButton lang={lang} action={back} />
        <Avatar id={p.avatar} name={p.alias} size={36} />
        <Text
          accessibilityRole="header"
          accessibilityLabel={p.alias}
          style={[s.strong, { flex: 1 }]}
          numberOfLines={1}
        >
          {p.alias}
        </Text>
      </View>
      <ScrollView
        ref={history}
        style={{ flex: 1, minHeight: 0 }}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={showLatest}
        onLayout={showLatest}
        scrollEventThrottle={64}
        onScroll={(e) => {
          const { contentOffset, layoutMeasurement, contentSize } =
            e.nativeEvent;
          atEnd.current =
            contentOffset.y + layoutMeasurement.height >=
            contentSize.height - 40;
        }}
      >
        <View
          style={[
            s.row,
            {
              padding: 12,
              borderBottomWidth: 1,
              borderColor: theme.line,
              flexWrap: "wrap",
            },
          ]}
        >
          {p.verified && (
            <Text style={[s.muted, { fontSize: 12, color: theme.limeInk }]}>
              ✓ {t.verified}
            </Text>
          )}
          <FollowButton
            owner={owner}
            lang={lang}
            partner={partner}
            alias={p.alias}
            state={thread.friend}
            changed={() => {
              load();
              changed();
            }}
          />
        </View>
        <View style={{ paddingHorizontal: 12 }}>
          <Notice text={t.warning} />
        </View>
        <View
          style={[
            s.row,
            {
              paddingHorizontal: 12,
              paddingBottom: 12,
              justifyContent: "flex-end",
            },
          ]}
        >
          {confirmBlock ? (
            <>
              <Text style={[s.muted, { flex: 1 }]}>{t.blockConfirm}</Text>
              <Button
                label={t.block}
                colors={{ bg: theme.dangerStrong, fg: "white" }}
                action={() =>
                  blockCollector(owner, partner).then(
                    () => {
                      changed();
                      back();
                    },
                    () => setNotice(t.failed),
                  )
                }
              />
              <Button
                link
                label={t.cancel}
                action={() => setConfirmBlock(false)}
              />
            </>
          ) : (
            <Button
              link
              icon="block"
              label={t.block}
              colors={{ bg: "transparent", fg: theme.danger }}
              action={() => setConfirmBlock(true)}
            />
          )}
        </View>
        <View style={{ padding: 14, gap: 8, backgroundColor: theme.bg }}>
          {thread.hasMore && (
            <View style={{ alignItems: "center" }}>
              <Button link label={t.older} action={() => void loadOlder()} />
            </View>
          )}
          {messages.map((m) =>
            m.kind === "system" ? (
              <Text
                key={m.id}
                style={[
                  s.muted,
                  {
                    alignSelf: "center",
                    fontSize: 12,
                    backgroundColor: theme.orangeSoft,
                    color: theme.orange,
                    paddingHorizontal: 12,
                    paddingVertical: 4,
                    borderRadius: 12,
                    overflow: "hidden",
                  },
                ]}
              >
                {t.events[m.body]} · {when(m.createdAt, lang)}
              </Text>
            ) : (
              <View
                key={m.id}
                style={{
                  alignSelf: m.from === "me" ? "flex-end" : "flex-start",
                  maxWidth: "82%",
                  gap: 4,
                }}
              >
                <View
                  style={{
                    backgroundColor:
                      m.from === "me" ? paper.sheet : theme.surfaceStrong,
                    borderWidth: 1,
                    borderColor: m.from === "me" ? paper.line : theme.line,
                    borderRadius: 14,
                    borderBottomRightRadius: m.from === "me" ? 4 : 14,
                    borderBottomLeftRadius: m.from === "me" ? 14 : 4,
                    paddingHorizontal: 14,
                    paddingVertical: 9,
                  }}
                >
                  <Text
                    selectable
                    style={{
                      ...wrapMessage,
                      color: m.from === "me" ? paper.ink : theme.ink,
                      fontSize: 15,
                      lineHeight: 21,
                      fontStyle: m.hidden ? "italic" : "normal",
                    }}
                  >
                    {m.hidden || m.body === null ? t.hidden : m.body}
                  </Text>
                </View>
                <View
                  style={[
                    s.row,
                    {
                      gap: 8,
                      alignSelf: m.from === "me" ? "flex-end" : "flex-start",
                    },
                  ]}
                >
                  <Text style={[s.muted, { fontSize: 12 }]}>
                    {when(m.createdAt, lang)}
                  </Text>
                  {m.from === "partner" && !m.hidden && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t.report}
                      onPress={() => setReporting(m.id)}
                      hitSlop={8}
                    >
                      <Icon name="flag" size={13} color={theme.muted} />
                    </Pressable>
                  )}
                </View>
                {reporting === m.id && (
                  <View style={[s.card, { padding: 12, gap: 8 }]}>
                    <Text style={s.strong}>{t.reportReason}</Text>
                    <View style={s.row}>
                      {(["spam", "abuse", "scam", "other"] as const).map(
                        (r) => (
                          <Button
                            key={r}
                            label={t.reasons[r]}
                            action={() => {
                              setReporting(undefined);
                              reportMessage(owner, m.id, r).then(
                                () => setNotice(t.reported),
                                () => setNotice(t.failed),
                              );
                            }}
                          />
                        ),
                      )}
                      <Button
                        link
                        label={t.cancel}
                        action={() => setReporting(undefined)}
                      />
                    </View>
                  </View>
                )}
              </View>
            ),
          )}
          {pending && (
            <View style={{ alignSelf: "flex-end", maxWidth: "82%", gap: 4 }}>
              <View
                style={{
                  backgroundColor: pending.failed
                    ? theme.dangerSoft
                    : paper.sheet,
                  opacity: pending.failed ? 1 : 0.6,
                  borderRadius: 14,
                  borderBottomRightRadius: 4,
                  paddingHorizontal: 14,
                  paddingVertical: 9,
                }}
              >
                <Text
                  style={{
                    ...wrapMessage,
                    color: pending.failed ? theme.danger : paper.ink,
                    fontSize: 15,
                  }}
                >
                  {pending.body}
                </Text>
              </View>
              {pending.failed && (
                <Button
                  link
                  label={t.retry}
                  action={() => void send({ ...pending, failed: false })}
                />
              )}
            </View>
          )}
        </View>
      </ScrollView>
      {!!notice && (
        <Text
          accessibilityLiveRegion="polite"
          style={{ paddingHorizontal: 16, paddingTop: 8, color: theme.muted }}
        >
          {notice}
        </Text>
      )}
      {thread.canSend ? (
        <View
          style={[
            s.row,
            {
              padding: 12,
              borderTopWidth: 1,
              borderColor: theme.line,
              flexWrap: "nowrap",
              alignItems: "flex-end",
            },
          ]}
        >
          <TextInput
            ref={input}
            onFocus={() => {
              focus(true);
              atEnd.current = true;
              showLatest();
            }}
            onBlur={() => focus(false)}
            accessibilityLabel={t.placeholder}
            placeholder={t.placeholder}
            placeholderTextColor={theme.muted}
            multiline
            maxLength={maxMessageLength}
            value={text}
            onChangeText={setText}
            onKeyPress={(e) => {
              const key = e.nativeEvent as {
                key: string;
                shiftKey?: boolean;
                isComposing?: boolean;
              };
              if (key.key === "Enter" && !key.shiftKey && !key.isComposing) {
                e.preventDefault();
                void send();
              }
            }}
            style={[
              s.field,
              { flex: 1, minWidth: 0, maxHeight: 88, borderRadius: 12 },
              focused && {
                outlineWidth: 2,
                outlineStyle: "solid",
                outlineColor: theme.ink,
              },
            ]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.send}
            onPressIn={() => input.current?.focus()}
            disabled={!text.trim() || (!!pending && !pending.failed)}
            onPress={() => void send()}
            style={({ pressed }) => ({
              width: 46,
              height: 46,
              borderRadius: 12,
              backgroundColor: theme.signup,
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed || !text.trim() ? 0.5 : 1,
            })}
          >
            <Icon name="send" color="#ffffff" size={20} />
          </Pressable>
        </View>
      ) : (
        <Text style={[s.muted, { padding: 16 }]}>{t.closed}</Text>
      )}
    </View>
  );
}

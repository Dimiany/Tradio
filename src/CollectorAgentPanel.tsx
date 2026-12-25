import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  AppState,
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThreadViewport } from "./ChatScreens";
import { CollectorAgentProposal } from "./CollectorAgentProposal";
import { collectAgent } from "./collectorAgent";
import { collectorAgentCopy } from "./collectorAgentCopy";
import {
  applyCollectorProposal,
  collectorProposalQuantity,
} from "./collectorAgentEdit";
import { nudgeDue, nudged } from "./collectorAgentNudge";
import type { Proposal } from "./collectorAgentParse";
import type { Language } from "./copy";
import {
  albumTitle,
  collectionMode,
  displayCode,
  findAlbum,
  type Album,
  type Collection,
} from "./domain";
import { labels } from "./matchingCopy";
import { slotStyle } from "./paper";
import { paper, radius, styles as s, theme } from "./styles";
import { tradeCopy } from "./tradeCopy";
import { canvas, glass, glassAction } from "./WelcomeStyles";
import { Button, CtaGradient, Icon, Mark, type Glyph } from "./ui";
import {
  albumChoices,
  starters,
  useCollectorAgent,
  type AgentContext,
  type Item,
  type Row,
  type Suggestion,
} from "./useCollectorAgent";

type Props = AgentContext & {
  /** The current screen; on a phone the window closes when it changes. */
  place: string;
  /** Height of the phone navigation the button floats above. */
  clearance: number;
  hidden: boolean;
};
const violet = { bg: theme.ctaMid, fg: theme.onCta };
// Glass for the many small surfaces: each blur costs a pass, so only the two
// bars have one.
const softGlass: ViewStyle = {
  ...glass,
  ...(Platform.OS === "web" && {
    backdropFilter: "none",
    WebkitBackdropFilter: "none",
    boxShadow: "inset 0 1px 0 #ffffff2e, 0 4px 14px #09031826",
  }),
};
const glow =
  Platform.OS === "web"
    ? { boxShadow: "0 0 0 1px #ffffff2e, 0 8px 28px #9e52ffa6" }
    : {};

// One answer per account and page load: each check costs an Auth and an RPC
// call on the server. A refusal is an answer; a failed call is forgotten, so
// the next screen can try again.
const access = new Map<string, Promise<boolean>>();
function checkAccess(owner: string, lang: Language) {
  let known = access.get(owner);
  if (!known) {
    known = collectAgent(owner, lang).then(
      (result) => result.result === "access",
      (error: unknown) => {
        if (!(error instanceof Error && error.message === "disabled"))
          access.delete(owner);
        return false;
      },
    );
    access.set(owner, known);
  }
  return known;
}

/** The floating button on every screen and the chat window it opens. */
export function CollectorAgent(props: Props) {
  const { owner, lang, place, clearance, hidden } = props;
  const t = collectorAgentCopy[lang];
  const [allowed, setAllowed] = useState(false);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [hint, setHint] = useState(false);
  const [nudge, setNudge] = useState<number>();
  const agent = useCollectorAgent(props);
  const { width, height } = useWindowDimensions();
  const phone = width < 780;
  const launcher = useRef<React.ComponentRef<typeof Pressable>>(null);
  const panel = useRef<React.ComponentRef<typeof View>>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    let active = true;
    void checkAccess(owner, lang).then((allowed) => {
      if (active) setAllowed(allowed);
    });
    return () => {
      active = false;
    };
  }, [owner, place]);
  // A phone shows the screen the assistant or a button led to.
  const from = useRef(place);
  useEffect(() => {
    if (from.current === place) return;
    from.current = place;
    if (phone) setOpen(false);
  }, [place, phone]);
  // Focus goes back to the button that opened the window.
  useEffect(() => {
    if (wasOpen.current && !open) launcher.current?.focus();
    wasOpen.current = open;
  }, [open]);
  // react-native-web's Modal ignores Escape. On a wide screen the page stays
  // usable beside the window, so only an Escape typed inside it counts.
  useEffect(() => {
    if (!open || Platform.OS !== "web" || typeof document === "undefined")
      return;
    const onKey = (event: KeyboardEvent) => {
      const inside = (panel.current as unknown as HTMLElement | null)?.contains(
        event.target as Node,
      );
      if (event.key === "Escape" && (phone || inside)) setOpen(false);
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [open, phone]);

  // Now and then it offers its help: once a day at most, after a while on the
  // app, never over an open window or a conversation that waits.
  const quiet = !allowed || open || hidden || agent.items.length > 0;
  useEffect(() => {
    if (open) void nudged();
    if (quiet) return;
    let hide: ReturnType<typeof setTimeout> | undefined;
    let active = true;
    const show = setTimeout(async () => {
      if (AppState.currentState !== "active" || !(await nudgeDue()) || !active)
        return;
      void nudged();
      setNudge(new Date().getDate() % t.nudges.length);
      hide = setTimeout(() => setNudge(undefined), 12_000);
    }, 25_000);
    return () => {
      active = false;
      clearTimeout(show);
      clearTimeout(hide);
      setNudge(undefined);
    };
  }, [quiet, open]);

  if (!allowed) return null;
  const start = () => {
    agent.expire();
    setHint(false);
    setOpen(true);
  };
  const chat = (
    <Conversation
      {...props}
      agent={agent}
      draft={draft}
      setDraft={setDraft}
      phone={phone}
      minimize={() => setOpen(false)}
      close={() => {
        agent.reset();
        setDraft("");
        setOpen(false);
      }}
    />
  );
  if (open && phone)
    return (
      <Modal visible animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: theme.bg }}>
          <ThreadViewport>{chat}</ThreadViewport>
        </View>
      </Modal>
    );
  if (open)
    return (
      <View
        ref={panel}
        role="dialog"
        accessibilityLabel={t.title}
        style={[
          {
            position: "absolute",
            right: 24,
            bottom: clearance + 24,
            width: 420,
            height: Math.min(700, height - clearance - 110),
            zIndex: 40,
            borderRadius: radius.sheet + 4,
            overflow: "hidden",
            backgroundColor: theme.bg,
            borderWidth: 1,
            borderColor: theme.searchRing,
          },
          glow,
        ]}
      >
        {chat}
      </View>
    );
  if (hidden) return null;
  const button = (
    <Pressable
      ref={launcher}
      nativeID="collector-agent-open"
      accessibilityRole="button"
      accessibilityLabel={t.open}
      onPress={start}
      onHoverIn={() => setHint(true)}
      onHoverOut={() => setHint(false)}
      style={({ pressed }) => [
        {
          position: "absolute",
          right: phone ? 14 : 28,
          bottom: clearance + (phone ? 12 : 28),
          zIndex: 20,
          width: 64,
          height: 64,
          borderRadius: 32,
          alignItems: "center",
          justifyContent: "center",
        },
        glow,
        pressed && { transform: [{ scale: 0.94 }] },
      ]}
    >
      {/* The gradient shows as a thin ring around the dark face. */}
      <CtaGradient />
      <View
        style={{
          width: 59,
          height: 59,
          borderRadius: 30,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.solid,
        }}
      >
        <Mark size={46} />
      </View>
      <Spark size={24} style={{ position: "absolute", top: -3, right: -3 }} />
      {hint && !phone && nudge === undefined && (
        <View
          pointerEvents="none"
          aria-hidden
          style={{
            position: "absolute",
            right: 76,
            paddingHorizontal: 14,
            paddingVertical: 9,
            borderRadius: radius.pill,
            backgroundColor: theme.solid,
            borderWidth: 1,
            borderColor: theme.searchRing,
          }}
        >
          <Text
            numberOfLines={1}
            style={{ color: theme.ink, fontSize: 14, fontWeight: "700" }}
          >
            {t.title}
          </Text>
        </View>
      )}
    </Pressable>
  );
  return (
    <>
      {nudge !== undefined && (
        <View
          role="status"
          style={[
            {
              position: "absolute",
              right: phone ? 14 : 28,
              bottom: clearance + (phone ? 88 : 104),
              zIndex: 20,
              maxWidth: 280,
              flexDirection: "row",
              alignItems: "center",
              borderRadius: 18,
              borderBottomRightRadius: 5,
              backgroundColor: theme.solid,
              borderWidth: 1,
              borderColor: theme.searchRing,
            },
            glow,
          ]}
        >
          <Pressable
            accessibilityRole="button"
            onPress={start}
            style={{
              flexShrink: 1,
              minHeight: 48,
              justifyContent: "center",
              paddingLeft: 16,
              paddingVertical: 10,
            }}
          >
            <Text
              style={{
                color: theme.ink,
                fontSize: 15,
                lineHeight: 21,
                fontWeight: "600",
              }}
            >
              {t.nudges[nudge]}
            </Text>
          </Pressable>
          <IconButton
            icon="close"
            label={t.dismiss}
            action={() => setNudge(undefined)}
          />
        </View>
      )}
      {button}
    </>
  );
}

/** The assistant's spark, a small badge on the pack mark. */
function Spark({ size, style }: { size: number; style: ViewStyle }) {
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.ink,
        },
        style,
      ]}
    >
      <Icon name="spark" size={size * 0.7} color={theme.ctaMid} />
    </View>
  );
}

function Conversation({
  lang,
  alias,
  album,
  albums,
  collection,
  navigate,
  agent,
  draft,
  setDraft,
  phone,
  minimize,
  close,
}: Props & {
  agent: ReturnType<typeof useCollectorAgent>;
  draft: string;
  setDraft: (text: string) => void;
  phone: boolean;
  /** Hides the window and keeps the conversation. */
  minimize: () => void;
  /** Hides the window and ends the conversation. */
  close: () => void;
}) {
  const t = collectorAgentCopy[lang];
  const { items, working } = agent;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const last = items.at(-1);
  const deciding = items.some((item) => item.proposal && !item.closed);
  // On a phone the keyboard would cover the first suggestions.
  useEffect(() => {
    if (!phone) input.current?.focus();
  }, []);

  // A used button disappears and takes the focus with it; go on typing.
  useEffect(() => {
    if (
      !phone &&
      !working &&
      typeof document !== "undefined" &&
      document.activeElement === document.body
    )
      input.current?.focus();
  }, [items, working, phone]);

  function send() {
    if (agent.send(draft)) setDraft("");
  }
  const chips = (list: readonly Suggestion[]) => (
    <Suggestions list={list} disabled={!!working} choose={agent.suggest} />
  );
  return (
    <View nativeID="collector-agent" style={[{ flex: 1 }, canvas]}>
      <View
        style={[
          glass,
          {
            paddingTop: 12 + (phone ? insets.top : 0),
            paddingBottom: 12,
            paddingHorizontal: 14,
            gap: 10,
            borderWidth: 0,
            borderBottomWidth: 1,
          },
        ]}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          {width >= 360 && (
            <View>
              <Mark size={42} />
              <Spark
                size={18}
                style={{ position: "absolute", top: -3, right: -3 }}
              />
            </View>
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              accessibilityRole="header"
              style={{ color: theme.ink, fontSize: 17, fontWeight: "800" }}
            >
              {t.title}
            </Text>
            {albums.length > 1 && agent.album ? (
              <Text style={[s.muted, { fontSize: 13 }]}>
                {albumTitle(agent.album, lang)}
              </Text>
            ) : (
              width >= 360 && (
                <Text style={[s.muted, { fontSize: 13 }]}>{t.tagline}</Text>
              )
            )}
          </View>
          <View style={{ flexDirection: "row" }}>
            {items.length > 0 && (
              <IconButton
                icon="refresh"
                label={t.reset}
                action={agent.reset}
                disabled={!!working}
              />
            )}
            <IconButton icon="minus" label={t.minimize} action={minimize} />
            <IconButton icon="close" label={t.close} action={close} />
          </View>
        </View>
      </View>
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 14, gap: 12 }}
        onContentSizeChange={() =>
          scroll.current?.scrollToEnd({ animated: false })
        }
        keyboardShouldPersistTaps="handled"
      >
        <View role="log" accessibilityLiveRegion="polite" style={{ gap: 12 }}>
          <Bubble label={t.bot}>
            {!album
              ? t.noAlbum
              : albums.length > 1
                ? `${t.welcome(alias)}\n\n${t.whichAlbum}`
                : t.welcome(alias)}
          </Bubble>
          {items.map((item) => (
            <Message
              key={item.id}
              item={item}
              lang={lang}
              collection={collection}
              agent={agent}
              navigate={navigate}
            />
          ))}
          {working === "asking" && <Typing label={t.thinking} />}
        </View>
        {!album ? (
          <View style={{ alignItems: "flex-start" }}>
            <Button
              label={t.chooseAlbum}
              action={() => {
                navigate("home");
                minimize();
              }}
              colors={violet}
            />
          </View>
        ) : !items.length ? (
          chips(albums.length > 1 ? albumChoices(albums, lang) : starters(lang))
        ) : (
          !working && last?.suggestions && chips(last.suggestions)
        )}
      </ScrollView>
      {album && (
        <View
          style={[
            glass,
            {
              flexDirection: "row",
              alignItems: "flex-end",
              gap: 8,
              padding: 12,
              paddingBottom: 12 + (phone ? insets.bottom : 0),
              borderWidth: 0,
              borderTopWidth: 1,
            },
          ]}
        >
          <TextInput
            ref={input}
            accessibilityLabel={t.message}
            value={draft}
            onChangeText={(text) => {
              agent.touch();
              setDraft(text);
            }}
            maxLength={1000}
            multiline
            numberOfLines={1}
            placeholder={t.hint}
            placeholderTextColor={theme.faint}
            onKeyPress={(event) => {
              const key = event.nativeEvent as {
                key: string;
                shiftKey?: boolean;
                isComposing?: boolean;
              };
              if (key.key !== "Enter" || key.shiftKey || key.isComposing)
                return;
              event.preventDefault();
              send();
            }}
            style={[
              s.field,
              softGlass,
              {
                backgroundColor: "rgba(18,11,36,.72)",
                flex: 1,
                minWidth: 0,
                minHeight: 48,
                maxHeight: 120,
                borderRadius: 24,
                paddingHorizontal: 18,
              },
            ]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.send}
            accessibilityState={{ disabled: !!working || !draft.trim() }}
            disabled={!!working || !draft.trim()}
            onPress={send}
            style={({ pressed }) => [
              // One violet action at a time: Confirm takes over while it shows.
              working || !draft.trim() || deciding ? softGlass : glassAction,
              {
                width: 48,
                height: 48,
                borderRadius: 24,
                alignItems: "center",
                justifyContent: "center",
                opacity: pressed ? 0.6 : 1,
              },
            ]}
          >
            <Icon
              name="send"
              size={22}
              color={working || !draft.trim() ? theme.disabledInk : theme.ink}
            />
          </Pressable>
        </View>
      )}
    </View>
  );
}

function Message({
  item,
  lang,
  collection,
  agent,
  navigate,
}: {
  item: Item;
  lang: Language;
  collection: Collection;
  agent: ReturnType<typeof useCollectorAgent>;
  navigate: AgentContext["navigate"];
}) {
  const t = collectorAgentCopy[lang];
  const { working } = agent;
  const { proposal, pick, matches, link } = item;
  const album = proposal && findAlbum(proposal.album);
  return (
    <View style={{ gap: 8 }}>
      {!!item.text && (
        <Bubble mine={item.mine} label={item.mine ? t.you : t.bot}>
          {item.text}
        </Bubble>
      )}
      {!!item.rows?.length && (
        <Sheet>
          {item.rows.map((row) => (
            <StickerRow key={row.code} row={row} lang={lang} />
          ))}
        </Sheet>
      )}
      {pick && !item.closed && (
        <Sheet>
          {pick.rows.map((row) => (
            <Pressable
              key={row.code}
              accessibilityRole="button"
              accessibilityLabel={`${row.printed} ${row.name}`}
              disabled={!!working}
              onPress={() => agent.pick(item.id, row)}
              style={({ pressed }) => pressed && { opacity: 0.55 }}
            >
              <StickerRow row={row} lang={lang} choice />
            </Pressable>
          ))}
        </Sheet>
      )}
      {item.groups && <Groups groups={item.groups} lang={lang} />}
      {item.progress && (
        <Sheet>
          <View style={{ paddingVertical: 12, gap: 8 }}>
            <View
              style={{
                height: 10,
                borderRadius: 5,
                backgroundColor: paper.dim,
              }}
            >
              <View
                style={{
                  width: `${item.progress.percent}%`,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: paper.mintInk,
                }}
              />
            </View>
            <Text style={{ color: paper.muted, fontSize: 14 }}>
              {item.progress.note}
            </Text>
          </View>
        </Sheet>
      )}
      {matches?.list.map((match) => (
        <Sheet key={match.id}>
          <View style={{ paddingVertical: 12, gap: 8 }}>
            <View>
              <Text
                style={{ color: paper.ink, fontSize: 17, fontWeight: "800" }}
              >
                {match.alias}
              </Text>
              <Text style={{ color: paper.muted, fontSize: 13 }}>
                {match.band === null ? "" : labels[lang].bands[match.band]}
              </Text>
            </View>
            {(["receive", "give"] as const).map(
              (side) =>
                match[side].length > 0 && (
                  <Text
                    key={side}
                    style={{ color: paper.ink, fontSize: 15, lineHeight: 21 }}
                  >
                    <Text style={{ fontWeight: "800" }}>
                      {side === "receive" ? t.get : t.give}:{" "}
                    </Text>
                    {match[side]
                      .slice(0, 8)
                      .map((code) => displayCode(matches.album, code))
                      .join(", ")}
                    {match[side].length > 8 &&
                      " " + t.more(match[side].length - 8)}
                  </Text>
                ),
            )}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <Button
                label={t.propose}
                hint={`${t.propose}: ${match.alias}`}
                action={() => navigate("trades", "proposal:" + match.id)}
                colors={violet}
              />
              <Button
                label={t.write}
                hint={`${t.write}: ${match.alias}`}
                icon="chat"
                action={() => navigate("chat", match.id)}
                colors={quiet}
              />
            </View>
          </View>
        </Sheet>
      ))}
      {!!item.trades?.length && (
        <Sheet>
          {item.trades.map(({ trade, mine }) => {
            const name = trade.partner.alias ?? t.deleted;
            return (
              <View
                key={trade.id}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  paddingVertical: 8,
                }}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    style={{
                      color: paper.ink,
                      fontSize: 15,
                      fontWeight: "800",
                    }}
                  >
                    {name}
                  </Text>
                  <Text
                    style={{
                      color: mine ? paper.coralInk : paper.muted,
                      fontSize: 13,
                      fontWeight: mine ? "700" : "400",
                    }}
                  >
                    {mine ? t.yourTurn : tradeCopy[lang].states[trade.state]}
                  </Text>
                </View>
                <Button
                  label={t.view}
                  hint={`${t.view}: ${name}`}
                  action={() => navigate("trades", "detail:" + trade.id)}
                  colors={quiet}
                />
              </View>
            );
          })}
        </Sheet>
      )}
      {link && (
        <View style={{ alignItems: "flex-start" }}>
          <Button
            label={link.label}
            trailing="arrow"
            action={() => navigate(link.tab, link.param)}
          />
        </View>
      )}
      {proposal && album && !item.closed && (
        <CollectorAgentProposal
          album={album}
          lang={lang}
          proposal={proposal}
          found={collectionMode(collection.modes, album.id) === "missing"}
          current={(code) =>
            collectorProposalQuantity(collection, proposal, code)
          }
          note={proposalNote(t, album, collection, proposal)}
          working={!!working}
          confirm={
            applyCollectorProposal(album, collection, proposal)
              ? () => agent.confirm(item.id)
              : undefined
          }
          cancel={() => agent.decline(item.id)}
          skip={() => agent.skipInvalid(item.id)}
          openLists={() => navigate("albums", "entry")}
        />
      )}
    </View>
  );
}

function proposalNote(
  t: (typeof collectorAgentCopy)[Language],
  album: Album,
  collection: Collection,
  proposal: Proposal,
) {
  const next = applyCollectorProposal(album, collection, proposal);
  const mode = collectionMode(collection.modes, album.id);
  if (!next) {
    if (proposal.invalid.length) return undefined;
    if (!proposal.entries.length) return t.empty;
    return proposal.kind === "remove" && mode !== "missing"
      ? t.notEnough
      : t.wrongMode;
  }
  const after = collectionMode(next.modes, album.id);
  if (after === mode) return t.startAdd;
  return after === "duplicates" ? t.startDuplicates : t.startMissing;
}

const quiet = { bg: paper.bright, fg: paper.ink, border: paper.dash };

/** An answer from the collection, printed on album paper. */
function Sheet({ children }: { children: React.ReactNode }) {
  return (
    <View
      style={{
        backgroundColor: paper.sheet,
        borderRadius: radius.card,
        paddingHorizontal: 12,
        paddingVertical: 4,
      }}
    >
      {children}
    </View>
  );
}

function StickerRow({
  row,
  lang,
  choice,
}: {
  row: Row;
  lang: Language;
  choice?: boolean;
}) {
  const t = collectorAgentCopy[lang].lookup;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        minHeight: 48,
        paddingVertical: 6,
      }}
    >
      <View
        style={[
          slotStyle(
            row.spares ? "spare" : row.state === "have" ? "have" : "missing",
          ),
          { minWidth: 54, paddingHorizontal: 5, paddingVertical: 6 },
        ]}
      >
        <Text
          style={{
            color: paper.ink,
            fontSize: 14,
            fontWeight: "800",
            textAlign: "center",
          }}
        >
          {row.printed}
        </Text>
      </View>
      <Text
        style={{
          flex: 1,
          minWidth: 0,
          color: paper.ink,
          fontSize: 14,
          lineHeight: 19,
          fontWeight: "600",
        }}
      >
        {row.name}
      </Text>
      {choice ? (
        <Icon name="right" color={paper.muted} size={18} />
      ) : (
        <Text
          style={{
            maxWidth: 96,
            textAlign: "right",
            color:
              row.state === "have"
                ? paper.mintInk
                : row.state === "missing"
                  ? paper.coralInk
                  : paper.muted,
            fontSize: 13,
            fontWeight: "700",
          }}
        >
          {row.spares ? t.spares(row.spares) : t[row.state]}
        </Text>
      )}
    </View>
  );
}

function Groups({
  groups,
  lang,
}: {
  groups: NonNullable<Item["groups"]>;
  lang: Language;
}) {
  const t = collectorAgentCopy[lang];
  const [all, setAll] = useState(false);
  const folded = 6;
  const shown = all ? groups : groups.slice(0, folded);
  return (
    <Sheet>
      {shown.map((group, index) => (
        <View key={group.key + index} style={{ paddingVertical: 7 }}>
          <Text style={{ color: paper.muted, fontSize: 13, fontWeight: "700" }}>
            {group[lang]}
          </Text>
          <Text style={{ color: paper.ink, fontSize: 15, lineHeight: 21 }}>
            {group.codes}
          </Text>
        </View>
      ))}
      {groups.length > folded && (
        <View style={{ paddingVertical: 8, alignItems: "flex-start" }}>
          <Button
            label={all ? t.showFewer : t.showSections(groups.length)}
            action={() => setAll(!all)}
            colors={quiet}
          />
        </View>
      )}
    </Sheet>
  );
}

function Suggestions({
  list,
  disabled,
  choose,
}: {
  list: readonly Suggestion[];
  disabled: boolean;
  choose: (suggestion: Suggestion) => void;
}) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {list.map((suggestion) => (
        <Pressable
          key={suggestion.label}
          accessibilityRole="button"
          accessibilityLabel={suggestion.label}
          disabled={disabled}
          onPress={() => choose(suggestion)}
          style={({ pressed }) => [
            softGlass,
            {
              minHeight: 44,
              justifyContent: "center",
              paddingHorizontal: 16,
              borderRadius: radius.pill,
              borderColor: theme.searchRing,
            },
            pressed && { backgroundColor: theme.surfaceStrong },
          ]}
        >
          <Text style={{ color: theme.ink, fontSize: 15, fontWeight: "700" }}>
            {suggestion.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function IconButton({
  icon,
  label,
  action,
  disabled,
}: {
  icon: Glyph;
  label: string;
  action: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={action}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: pressed ? theme.surfaceStrong : "transparent",
        opacity: disabled ? 0.5 : 1,
      })}
    >
      <Icon name={icon} color={theme.ink} size={20} />
    </Pressable>
  );
}

function Bubble({
  mine = false,
  label,
  children,
}: {
  mine?: boolean;
  /** Who speaks, for screen readers; the side and colour show it. */
  label: string;
  children: string;
}) {
  return (
    <View
      accessibilityLabel={`${label}: ${children}`}
      role="group"
      style={[
        softGlass,
        {
          alignSelf: mine ? "flex-end" : "flex-start",
          maxWidth: "88%",
          paddingHorizontal: 14,
          paddingVertical: 10,
          borderRadius: 18,
          borderBottomRightRadius: mine ? 5 : 18,
          borderBottomLeftRadius: mine ? 18 : 5,
        },
        mine && { backgroundColor: theme.ctaMid },
      ]}
    >
      <Text style={{ color: theme.ink, fontSize: 16, lineHeight: 23 }}>
        {children}
      </Text>
    </View>
  );
}

/** Three pulsing dots while an answer is on its way. */
function Typing({ label }: { label: string }) {
  const beat = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let loop: Animated.CompositeAnimation | undefined;
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled || reduce) return;
      loop = Animated.loop(
        Animated.timing(beat, {
          toValue: 3,
          duration: 1100,
          useNativeDriver: Platform.OS !== "web",
        }),
      );
      loop.start();
    });
    return () => {
      cancelled = true;
      loop?.stop();
    };
  }, [beat]);
  return (
    <View
      role="status"
      accessibilityLabel={label}
      style={{
        alignSelf: "flex-start",
        flexDirection: "row",
        gap: 5,
        paddingHorizontal: 16,
        paddingVertical: 16,
        borderRadius: 18,
        borderBottomLeftRadius: 5,
        backgroundColor: theme.surfaceStrong,
      }}
    >
      {[0, 1, 2].map((dot) => (
        <Animated.View
          key={dot}
          style={{
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: theme.ink,
            opacity: beat.interpolate({
              inputRange: [0, dot + 0.001, dot + 0.5, dot + 1, 4],
              outputRange: [0.35, 0.35, 1, 0.35, 0.35],
            }),
          }}
        />
      ))}
    </View>
  );
}

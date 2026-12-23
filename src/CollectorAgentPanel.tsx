import { Fragment, useEffect, useRef, useState } from "react";
import {
  Platform,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import {
  albumTitle,
  collectionMode,
  type Album,
  type Collection,
} from "./domain";
import { summarizeAlbum } from "./catalogue";
import { CollectorAgentProposal } from "./CollectorAgentProposal";
import { collectAgent } from "./collectorAgent";
import { collectorAgentCopy } from "./collectorAgentCopy";
import {
  applyCollectorProposal,
  collectorProposalQuantity,
  stickerStatus,
} from "./collectorAgentEdit";
import type { AgentResult, Proposal } from "./collectorAgentParse";
import type { Language } from "./copy";
import { fetchMatches } from "./matching";
import { radius, styles as s, theme } from "./styles";
import { Button } from "./ui";

type Props = {
  owner: string;
  lang: Language;
  album?: Album;
  albums: readonly Album[];
  collection: Collection;
  commit: (edit: (latest: Collection) => Collection) => Promise<boolean>;
  openLists?: () => void;
  openTrades?: () => void;
};
type Item = {
  id: number;
  mine?: boolean;
  text: string;
  /** A notice about the connection, not part of the conversation. */
  failed?: boolean;
  choices?: { id: string; el: string; en: string }[];
  collectors?: string[];
  proposal?: Proposal;
  /** The proposal was saved, declined or replaced; `text` says which. */
  closed?: boolean;
};
const orange = { bg: theme.orange, fg: theme.onBrand };

// One access check per account and page load: the panel mounts again on every
// album change, and each check costs an Auth and an RPC call on the server.
// A failed check is forgotten so the next mount can try again.
const access = new Map<string, Promise<boolean>>();
function checkAccess(owner: string, lang: Language) {
  let known = access.get(owner);
  if (!known) {
    known = collectAgent(owner, lang).then(
      (result) => result.result === "access",
      () => {
        access.delete(owner);
        return false;
      },
    );
    access.set(owner, known);
  }
  return known;
}

export function CollectorAgentPanel(props: Props) {
  const { owner, lang } = props;
  const [allowed, setAllowed] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let active = true;
    void checkAccess(owner, lang).then((allowed) => {
      if (active) setAllowed(allowed);
    });
    return () => {
      active = false;
    };
  }, [lang, owner]);
  if (!allowed) return null;
  return open ? (
    <Assistant {...props} close={() => setOpen(false)} />
  ) : (
    <View style={{ alignSelf: "flex-start" }}>
      <Button
        label={collectorAgentCopy[lang].title}
        action={() => setOpen(true)}
      />
    </View>
  );
}

function Assistant({
  owner,
  lang,
  album,
  albums,
  collection,
  commit,
  close,
  openLists,
  openTrades,
}: Props & { close: () => void }) {
  const t = collectorAgentCopy[lang];
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState(album);
  const [items, setItems] = useState<Item[]>([]);
  const [working, setWorking] = useState<"asking" | "saving">();
  const lock = useRef(false);
  const count = useRef(0);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const open = items.find((item) => item.proposal && !item.closed);

  const { height } = useWindowDimensions();
  const card = useRef<React.ComponentRef<typeof View>>(null);
  // Keep the newest message and the writing field above the phone navigation.
  useEffect(() => {
    if (Platform.OS !== "web" || !items.length) return;
    const frame = requestAnimationFrame(() =>
      (card.current as unknown as HTMLElement | null)?.scrollIntoView({
        block: "end",
      }),
    );
    return () => cancelAnimationFrame(frame);
  }, [items]);

  const push = (item: Omit<Item, "id">) =>
    setItems((all) => [...all, { ...item, id: ++count.current }]);
  const settle = (id: number, text: string) =>
    setItems((all) =>
      all.map((item) =>
        item.id === id ? { ...item, closed: true, text } : item,
      ),
    );
  const summary = ({ kind, entries }: Proposal) =>
    `${t[kind]}: ${entries
      .map(({ printed, quantity }) =>
        quantity > 1 ? `${printed} ×${quantity}` : printed,
      )
      .join(", ")}.`;
  const applies = (proposal: Proposal) =>
    !!selected && !!applyCollectorProposal(selected, collection, proposal);

  async function answer(result: AgentResult, target: Album | undefined) {
    if (result.result === "reply") return push({ text: result.reply });
    if (result.result === "needsAlbum")
      return push({ text: result.question, choices: result.albums });
    if (!target || result.result === "access") throw Error("unavailable");
    if (result.result === "proposal")
      return push({ text: "", proposal: result });
    if (result.result === "lookup")
      return push({
        text: [
          ...result.entries.map(({ code, printed }) => {
            const { state, spares } = stickerStatus(
              collection,
              target.id,
              code,
            );
            const name = target.sticker(code)?.name;
            return `${printed}${name ? ` · ${name}` : ""}: ${
              spares ? t.lookup.spares(spares) : t.lookup[state]
            }`;
          }),
          ...(result.invalid.length
            ? [t.unknown(result.invalid.join(", "))]
            : []),
        ].join("\n"),
      });
    const { matches } = await fetchMatches(owner, target);
    push(
      matches.length
        ? {
            text: t.collectors(matches.length),
            // Shown to the collector only; the model never receives names.
            collectors: matches.map(
              ({ alias, pairs }) => `${alias} · ${t.pairs(pairs)}`,
            ),
          }
        : { text: t.noCollectors },
    );
  }

  async function ask(text: string, target = selected, repeat = false) {
    if (lock.current || !text) return;
    lock.current = true;
    setWorking("asking");
    if (open) settle(open.id, `${summary(open.proposal!)} ${t.replaced}`);
    if (!repeat) push({ mine: true, text });
    setSelected(target);
    setMessage("");
    const history = items
      .filter((item) => !item.failed)
      .map((item) => ({
        role: item.mine ? ("user" as const) : ("assistant" as const),
        text: (item.proposal && !item.closed
          ? `${summary(item.proposal)} ${t.replaced}`
          : item.text
        ).slice(0, 600),
      }))
      .slice(-10);
    const full =
      target && collectionMode(collection.modes, target.id) === "full";
    const totals =
      full && summarizeAlbum(target, collection.library[target.id] ?? {});
    try {
      await answer(
        await collectAgent(owner, lang, {
          message: text,
          album: target,
          history: repeat ? history.slice(0, -2) : history,
          counts: totals
            ? {
                have: totals.base.owned,
                missing: totals.base.missing,
                spares: totals.spareCopies,
              }
            : undefined,
        }),
        target,
      );
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      push({
        failed: true,
        text: t[code === "mixed" || code === "quota" ? code : "unavailable"],
      });
      setMessage((draft) => draft || text);
    } finally {
      lock.current = false;
      setWorking(undefined);
    }
  }

  async function confirm(id: number, target: Album, change: Proposal) {
    if (lock.current) return;
    lock.current = true;
    setWorking("saving");
    let applied = false;
    let saved = false;
    try {
      saved = await commit((latest) => {
        if (
          collectionMode(latest.modes, target.id) !==
            collectionMode(collection.modes, target.id) ||
          change.entries.some(
            ({ code }) =>
              collectorProposalQuantity(latest, change, code) !==
              collectorProposalQuantity(collection, change, code),
          )
        )
          return latest;
        const next = applyCollectorProposal(target, latest, change);
        applied = !!next;
        return next ?? latest;
      });
    } catch {
      saved = false;
    } finally {
      settle(id, summary(change));
      push({ text: saved && applied ? t.saved : t.failed });
      lock.current = false;
      setWorking(undefined);
    }
  }

  function send(raw = message) {
    const text = raw.trim();
    if (!text || lock.current) return;
    // "Yes" or "no" answers the sheet on screen and needs no model.
    const word = text
      .normalize("NFD")
      .replace(/\p{M}|[.!]/gu, "")
      .trim()
      .toLowerCase();
    if (open && selected && /^(ναι|nai|yes|ok|οκ)$/.test(word)) {
      if (applies(open.proposal!)) {
        push({ mine: true, text });
        setMessage("");
        void confirm(open.id, selected, open.proposal!);
        return;
      }
    } else if (open && /^(οχι|oxi|no)$/.test(word)) {
      settle(open.id, summary(open.proposal!));
      push({ mine: true, text });
      push({ text: t.replaced });
      setMessage("");
      return;
    }
    void ask(text);
  }

  const last = items.at(-1);
  const lastText = items.findLast((item) => item.mine)?.text ?? "";
  return (
    <View ref={card} style={[s.card, { gap: 12 }]}>
      <View style={[s.between, { flexWrap: "nowrap" }]}>
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" style={s.section}>
            {t.title}
          </Text>
          {selected && (
            <Text style={s.muted}>{albumTitle(selected, lang)}</Text>
          )}
        </View>
        <Button
          label={t.closeShort}
          hint={t.close}
          icon="close"
          action={close}
          disabled={!!working}
        />
      </View>
      <ScrollView
        ref={scroll}
        style={{ maxHeight: Math.min(460, Math.max(220, height - 390)) }}
        contentContainerStyle={{ gap: 10, paddingBottom: 8 }}
        onContentSizeChange={() =>
          scroll.current?.scrollToEnd({ animated: false })
        }
        keyboardShouldPersistTaps="handled"
      >
        <View role="log" accessibilityLiveRegion="polite" style={{ gap: 10 }}>
          <Bubble label={t.bot}>{t.welcome}</Bubble>
          {items.map((item) => (
            <Fragment key={item.id}>
              {!!item.text && (
                <Bubble mine={item.mine} label={item.mine ? t.you : t.bot}>
                  {item.text}
                </Bubble>
              )}
              {item.collectors && (
                <View style={{ gap: 8, alignItems: "flex-start" }}>
                  {item.collectors.map((line, i) => (
                    <Text key={i} style={s.strong}>
                      {line}
                    </Text>
                  ))}
                  {openTrades && (
                    <Button label={t.openTrades} action={openTrades} />
                  )}
                </View>
              )}
              {item.choices && item === last && (
                <View style={[s.row, { flexWrap: "wrap" }]}>
                  {item.choices.length === 0 && (
                    <Text style={s.muted}>{t.noAlbums}</Text>
                  )}
                  {item.choices.map((choice) => {
                    const target = albums.find(({ id }) => id === choice.id);
                    return target ? (
                      <Button
                        key={choice.id}
                        label={choice[lang]}
                        disabled={!!working}
                        action={() => void ask(lastText, target, true)}
                      />
                    ) : null;
                  })}
                </View>
              )}
              {item.proposal && !item.closed && selected && (
                <CollectorAgentProposal
                  album={selected}
                  lang={lang}
                  proposal={item.proposal}
                  found={
                    collectionMode(collection.modes, selected.id) === "missing"
                  }
                  current={(code) =>
                    collectorProposalQuantity(collection, item.proposal!, code)
                  }
                  note={proposalNote(t, selected, collection, item.proposal)}
                  working={!!working}
                  confirm={
                    applies(item.proposal)
                      ? () => void confirm(item.id, selected, item.proposal!)
                      : undefined
                  }
                  cancel={() =>
                    settle(item.id, `${summary(item.proposal!)} ${t.replaced}`)
                  }
                  openLists={openLists}
                />
              )}
            </Fragment>
          ))}
          {working === "asking" && <Bubble label={t.bot}>{t.thinking}</Bubble>}
        </View>
      </ScrollView>
      {!items.length && album && (
        <View style={[s.row, { flexWrap: "wrap" }]}>
          {t.examples.map((example) => (
            <Button
              key={example}
              label={example}
              action={() => send(example)}
            />
          ))}
        </View>
      )}
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
        <TextInput
          accessibilityLabel={t.message}
          value={message}
          onChangeText={setMessage}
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
            if (key.key !== "Enter" || key.shiftKey || key.isComposing) return;
            event.preventDefault();
            send();
          }}
          style={[s.field, { flex: 1, minWidth: 0, minHeight: 48 }]}
        />
        <Button
          label={t.review}
          action={() => send()}
          icon="send"
          // Only one orange action at a time: a proposal's Confirm takes over.
          colors={open ? undefined : orange}
          disabled={!!working || !message.trim()}
        />
      </View>
      <Text style={s.muted}>{t.privacy}</Text>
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
  if (!next)
    return proposal.invalid.length
      ? undefined
      : proposal.entries.length
        ? t.wrongMode
        : t.empty;
  const mode = collectionMode(next.modes, album.id);
  if (mode === collectionMode(collection.modes, album.id)) return t.startAdd;
  return mode === "duplicates" ? t.startDuplicates : t.startMissing;
}

function Bubble({
  mine = false,
  label,
  children,
}: {
  mine?: boolean;
  label: string;
  children: string;
}) {
  return (
    <View
      style={{
        alignSelf: mine ? "flex-end" : "flex-start",
        maxWidth: "88%",
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: radius.control,
        backgroundColor: mine ? theme.limeSoft : theme.surfaceStrong,
        borderWidth: 1,
        borderColor: theme.line,
        gap: 2,
      }}
    >
      <Text style={[s.muted, { fontSize: 13 }]}>{label}</Text>
      <Text style={{ color: theme.ink, fontSize: 16, lineHeight: 23 }}>
        {children}
      </Text>
    </View>
  );
}

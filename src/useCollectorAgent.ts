import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import {
  albumTitle,
  collectionMode,
  displayCode,
  findAlbum,
  summarizeAlbum,
  type Album,
  type Collection,
} from "./domain";
import { collectAgent } from "./collectorAgent";
import { collectorAgentCopy } from "./collectorAgentCopy";
import {
  applyCollectorProposal,
  collectorProposalQuantity,
  stickerStatus,
  undoAlbumChange,
} from "./collectorAgentEdit";
import {
  bulkProposal,
  entryOf,
  listStickers,
  lookupCodes,
  maxPicks,
  namedAlbum,
  pickSticker,
  playersUnnamed,
  resolveNames,
  searchNames,
  stickerLabel,
  stillNeeded,
  type StickerList,
} from "./collectorAgentFind";
import type { Proposal, Step } from "./collectorAgentParse";
import type { Language } from "./copy";
import { fetchMatches, type CollectorMatch } from "./matching";
import type { Tab } from "./Navigation";
import { parseCodes } from "./preview";
import { fetchTrades, isOpen, tradeActions, type Trade } from "./trades";

export type AgentContext = {
  owner: string;
  lang: Language;
  alias?: string;
  /** The album on screen; undefined until the collector follows one. */
  album?: Album;
  /** Followed albums the assistant may switch to. */
  albums: readonly Album[];
  chooseAlbum: (album: Album) => void;
  collection: Collection;
  commit: (edit: (latest: Collection) => Collection) => Promise<boolean>;
  navigate: (tab: Tab, param?: string) => void;
};
type Undo = {
  result: "undo";
  album: string;
  before: Collection;
  after: Collection;
};
/** A tap that continues the conversation; most need no model. */
export type Suggestion = {
  label: string;
  steps?: Step[];
  undo?: Undo;
  say?: string;
  /** Talk about this album from here on, then do the rest. */
  album?: string;
  /** Ask which album to talk about. */
  chooseAlbum?: boolean;
};
export type Row = {
  code: string;
  printed: string;
  name: string;
  state: "missing" | "have" | "unlisted";
  spares: number;
};
export type Item = {
  id: number;
  mine?: boolean;
  text: string;
  /** What the model reads for this turn, when it is not the text alone. */
  memory?: string;
  /** A notice about the connection, not part of the conversation. */
  failed?: boolean;
  rows?: Row[];
  groups?: StickerList["groups"];
  progress?: { percent: number; note: string };
  matches?: { album: Album; list: CollectorMatch[] };
  trades?: { trade: Trade; mine: boolean }[];
  /** One open question: which sticker a name means. */
  pick?: { proposal: Proposal; rows: Row[]; rest: Step[] };
  proposal?: Proposal;
  rest?: Step[];
  /** The proposal or question was answered or replaced. */
  closed?: boolean;
  link?: { label: string; tab: Tab; param?: string };
  suggestions?: Suggestion[];
};

export const starters = (lang: Language): Suggestion[] => {
  const { ask } = collectorAgentCopy[lang];
  return [
    {
      label: ask.missing,
      steps: [{ result: "list", status: "missing", team: "" }],
    },
    {
      label: ask.spares,
      steps: [{ result: "list", status: "spares", team: "" }],
    },
    {
      label: ask.collectors,
      steps: [
        {
          result: "collectors",
          album: "",
          entries: [],
          invalid: [],
          names: [],
        },
      ],
    },
    { label: ask.trades, steps: [{ result: "trades" }] },
  ];
};

/** One button for each album the collector follows. */
export const albumChoices = (
  albums: readonly Album[],
  lang: Language,
  request: Pick<Suggestion, "say" | "steps"> = {},
): Suggestion[] =>
  albums.map((album) => ({
    ...request,
    label: albumTitle(album, lang),
    album: album.id,
  }));

/** An unattended conversation ends after this long (owner, 24 Dec 2026). */
const idle = 30 * 60_000;

const yes =
  /^(ναι|nai|yes|yep|ok|οκ|ενταξει|σωστα|επιβεβαιωση|αποθηκευσε( το| τα)?|βαλ( )?τα|confirm|save( it)?)$/;
const help =
  /^(βοηθεια|τι (αλλο )?(μπορεις|ξερεις) να κανεις|help|what can you do)$/;
const takeItBack = /^(αναιρεση|αναιρεσε( το| τα)?|undo( that| it)?)$/;
const otherAlbum =
  /^((αλλαξε|αλλαγη|αλλο|διαλεξε|επιλογη) αλμπουμ|(change|switch|another|choose)( the| an)? album)$/;
const no = /^(οχι|oxi|ακυρωση|ακυρο|no|nope|cancel)$/;
const plainWord = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}|[.!,;?'’]/gu, "")
    .trim()
    .toLowerCase();

export function useCollectorAgent(context: AgentContext) {
  const [items, setItems] = useState<Item[]>([]);
  const [working, setWorking] = useState<"asking" | "saving">();
  const lock = useRef(false);
  const count = useRef(0);
  const live = useRef(true);
  // Taps and replies arrive later than the render that offered them.
  const now = useRef(context);
  now.current = context;
  const log = useRef<Item[]>([]);
  // The album this conversation is about; empty until it is known.
  const chosen = useRef<string>(undefined);
  const touched = useRef(Date.now());
  const about = () => {
    const { album, albums } = now.current;
    return (
      albums.find(({ id }) => id === chosen.current) ??
      (albums.length > 1 ? undefined : album)
    );
  };
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const write = (next: Item[]) => {
    log.current = next;
    touched.current = Date.now();
    if (live.current) setItems(next);
  };
  const push = (item: Omit<Item, "id">) =>
    write([...log.current, { ...item, id: ++count.current }]);
  const reset = () => {
    if (lock.current) return;
    chosen.current = undefined;
    write([]);
  };
  /** Starts afresh when the collector comes back after a long pause. */
  const expire = () => {
    if (
      (log.current.length || chosen.current) &&
      Date.now() - touched.current >= idle
    )
      reset();
  };
  useEffect(() => {
    // Browsers slow timers in a hidden tab, so coming back checks as well.
    const timer = setInterval(expire, 30_000);
    const state = AppState.addEventListener("change", (next) => {
      if (next === "active") expire();
    });
    return () => {
      clearInterval(timer);
      state.remove();
    };
  }, []);
  // Another album opened on the page: the conversation follows and says so.
  const onScreen = context.album?.id;
  useEffect(() => {
    if (!onScreen || !chosen.current || onScreen === chosen.current) return;
    const next = now.current.albums.find(({ id }) => id === onScreen);
    if (!next) return;
    chosen.current = onScreen;
    progress(
      next,
      collectorAgentCopy[now.current.lang].switched(
        albumTitle(next, now.current.lang),
      ),
    );
  }, [onScreen]);
  const close = (id: number, change: Partial<Item> = {}) =>
    write(
      log.current.map((item) =>
        item.id === id ? { ...item, ...change, closed: true } : item,
      ),
    );
  const pending = () =>
    log.current.find((item) => (item.proposal || item.pick) && !item.closed);

  const summary = ({ kind, entries }: Proposal) => {
    const t = collectorAgentCopy[now.current.lang];
    // A whole album would fill the conversation with numbers.
    const list =
      entries.length > 20
        ? t.codes(entries.length)
        : entries
            .map(({ printed, quantity }) =>
              quantity > 1 ? `${printed} ×${quantity}` : printed,
            )
            .join(", ");
    return `${t[kind]}: ${list}`;
  };

  /** Says what was not found, and why when the checklist has no names. */
  function notFound(album: Album, asked: { names: string[] }, list: string[]) {
    if (!list.length) return "";
    const t = collectorAgentCopy[now.current.lang];
    return (
      t.unknown(list.join(", ")) +
      (playersUnnamed(album) && list.some((name) => asked.names.includes(name))
        ? " " + t.unnamed
        : "")
    );
  }

  function rowOf(album: Album, code: string): Row {
    return {
      code,
      printed: displayCode(album, code),
      name: stickerLabel(album, code),
      ...stickerStatus(now.current.collection, album.id, code),
    };
  }

  /** Shows the change, or asks which sticker a name means. */
  function propose(asked: Proposal, rest: Step[]) {
    const { lang, collection } = now.current;
    const t = collectorAgentCopy[lang];
    const album = findAlbum(asked.album);
    if (!album) return false;
    let next = asked;
    for (;;) {
      const { proposal, options } = resolveNames(album, collection, next);
      const name = proposal.names[0];
      if (!name) {
        const lost = proposal.invalid.filter((item) =>
          asked.names.includes(item),
        );
        // Nothing to confirm: explain instead of showing an empty sheet.
        if (!proposal.entries.length && lost.length) {
          push({ text: notFound(album, asked, proposal.invalid) });
          return false;
        }
        push({
          text: "",
          memory: `${summary(proposal)} (shown to the user, not saved yet)`,
          proposal,
          rest,
        });
        return true;
      }
      const rows = options.map(({ code }) => rowOf(album, code));
      if (options.length <= maxPicks) {
        push({
          text: t.which(name),
          memory: `${t.which(name)} ${rows.map((row) => `${row.printed} ${row.name}`).join(", ")}`,
          pick: { proposal, rows, rest },
        });
        return true;
      }
      // Too many to choose from: say so, and go on with the others.
      push({
        text: t.tooMany(name, options.length),
        memory: `${t.tooMany(name, options.length)} ${rows
          .slice(0, 30)
          .map((row) => row.printed)
          .join(", ")}`,
        rows: rows.slice(0, 30),
        suggestions:
          proposal.kind === "add" &&
          proposal.names.length === 1 &&
          !proposal.entries.length
            ? [
                {
                  label: t.ask.allOf(name),
                  steps: [
                    {
                      result: "bulk",
                      action: "complete",
                      album: album.id,
                      team: name,
                      entries: [],
                      invalid: [],
                      names: [],
                    },
                  ],
                },
              ]
            : undefined,
      });
      next = { ...proposal, names: proposal.names.slice(1) };
      if (!next.names.length && !next.entries.length) return false;
    }
  }

  /** Shows a change to a whole album or team; true while it waits. */
  function bulk(
    step: Extract<Step, { result: "bulk" }>,
    album: Album,
    rest: Step[],
  ) {
    const { lang, collection } = now.current;
    const t = collectorAgentCopy[lang];
    const { action, team } = step;
    const found = bulkProposal(album, collection, step);
    if ("unknown" in found) {
      push({ text: notFound(album, step, found.unknown) });
      return false;
    }
    if ("none" in found) {
      push({
        text:
          found.none !== "nothing"
            ? t.list[found.none]
            : action === "complete"
              ? t.list.missing(0, team)
              : action === "clear"
                ? t.bulk.empty(team)
                : t.list.spares(0, team),
      });
      return false;
    }
    const { proposal } = found;
    const text = t.bulk[action](proposal.entries.length, team);
    push({
      text,
      memory: `${text} (shown to the user, not saved yet)`,
      proposal,
      rest,
      // "Complete my album" can also mean finding the stickers.
      suggestions: action === "complete" ? [starters(lang)[2]!] : undefined,
    });
    return true;
  }

  function lookup(step: Extract<Step, { result: "lookup" }>, album: Album) {
    const { lang, collection } = now.current;
    const t = collectorAgentCopy[lang];
    const { codes, unknown, hidden } = lookupCodes(album, step);
    const rows = codes.map((code) => rowOf(album, code));
    const missing = stillNeeded(collection, album.id, codes);
    const one = rows.length === 1 ? rows[0] : undefined;
    const text = [
      one
        ? one.spares
          ? t.looked.spares(one.spares)
          : t.looked[one.state]
        : rows.length
          ? rows.some(({ state }) => state === "unlisted")
            ? t.looked.listed
            : t.looked.many(rows.length - missing.length, missing.length)
          : "",
      notFound(album, step, unknown),
    ]
      .filter(Boolean)
      .join("\n");
    const change = (kind: "add" | "remove", list: readonly string[]) => [
      {
        result: "proposal" as const,
        kind,
        album: album.id,
        entries: list.map((code) => entryOf(album, code)),
        invalid: [],
        names: [],
      },
    ];
    const mode = collectionMode(collection.modes, album.id);
    const suggestions: Suggestion[] = [];
    if (missing.length && missing.length <= 100) {
      if (mode !== "duplicates")
        suggestions.push({
          label: missing.length === 1 ? t.ask.gotIt : t.ask.gotThose,
          steps: change("add", missing),
        });
      suggestions.push({
        label: missing.length === 1 ? t.ask.whoHas : t.ask.whoHasThose,
        steps: [
          {
            result: "collectors",
            album: album.id,
            entries: missing.map((code) => entryOf(album, code)),
            invalid: [],
            names: [],
          },
        ],
      });
    } else if (one?.state === "have") {
      if (mode === "full")
        suggestions.push({
          label: t.ask.gotAnother,
          steps: change("add", [one.code]),
        });
      if (one.spares)
        suggestions.push({
          label: t.ask.gaveIt,
          steps: change("remove", [one.code]),
        });
    }
    push({
      text: [text, hidden ? t.more(hidden) : ""].filter(Boolean).join(" "),
      memory: [
        ...rows.map(
          (row) =>
            `${row.printed} ${row.name}: ${row.spares ? t.lookup.spares(row.spares) : t.lookup[row.state]}`,
        ),
        unknown.length ? t.unknown(unknown.join(", ")) : "",
      ]
        .filter(Boolean)
        .join("; "),
      rows,
      suggestions,
    });
  }

  function progress(album: Album, lead = "") {
    const { lang, collection } = now.current;
    const t = collectorAgentCopy[lang];
    const mode = collectionMode(collection.modes, album.id);
    const { base, percent, spareCopies } = summarizeAlbum(
      album,
      collection.library[album.id] ?? {},
    );
    const text =
      mode === "full"
        ? t.progress(base.owned, base.total, percent)
        : mode === "missing"
          ? t.listMissing(collection.missing[album.id]?.length ?? 0)
          : t.listSpares(spareCopies);
    push({
      text: [lead, text].filter(Boolean).join(" "),
      progress:
        mode === "full"
          ? { percent, note: t.totals(base.missing, spareCopies) }
          : undefined,
      suggestions: [
        ...starters(lang).slice(0, 3),
        ...(now.current.albums.length > 1
          ? [{ label: t.ask.otherAlbum, chooseAlbum: true }]
          : []),
      ],
    });
  }

  function talkAbout(album: Album) {
    chosen.current = album.id;
    if (now.current.album?.id !== album.id) now.current.chooseAlbum(album);
  }

  /** Asks for the album and keeps the request until it is known. */
  function askAlbum(request?: Pick<Suggestion, "say" | "steps">) {
    const { albums, lang } = now.current;
    push({
      text: collectorAgentCopy[lang].whichAlbum,
      suggestions: albumChoices(albums, lang, request),
    });
  }

  function list(step: Extract<Step, { result: "list" }>, album: Album) {
    const { lang, collection } = now.current;
    const t = collectorAgentCopy[lang];
    const { status, team } = step;
    const found = listStickers(album, collection, status, team);
    if (!found.tracked)
      return push({
        text: status === "missing" ? t.list.onlySpares : t.list.onlyMissing,
      });
    if (!found.known) return push({ text: t.unknown(team) });
    const text = t.list[status](found.codes.length, team);
    const few = found.codes.length <= maxPicks;
    push({
      text,
      memory: `${text} ${found.groups.map((group) => group.codes).join(", ")}`,
      rows: few ? found.codes.map((code) => rowOf(album, code)) : undefined,
      groups: few ? undefined : found.groups,
      link: found.codes.length
        ? { label: t.openAlbum, tab: "albums" }
        : undefined,
      suggestions: [
        ...(found.codes.length
          ? [
              status === "missing" && few
                ? {
                    label: t.ask.whoHasThose,
                    steps: [
                      {
                        result: "collectors" as const,
                        album: album.id,
                        entries: found.codes.map((code) =>
                          entryOf(album, code),
                        ),
                        invalid: [],
                        names: [],
                      },
                    ],
                  }
                : starters(lang)[2]!,
            ]
          : []),
        { label: t.ask.progress, steps: [{ result: "progress" }] },
      ],
    });
  }

  async function collectors(
    step: Extract<Step, { result: "collectors" }>,
    album: Album,
  ) {
    const { owner, lang, collection } = now.current;
    const t = collectorAgentCopy[lang];
    const { codes, unknown } = lookupCodes(album, step);
    const print = (list: readonly string[]) =>
      list.map((code) => displayCode(album, code)).join(", ");
    if (unknown.length) push({ text: notFound(album, step, unknown) });
    if (!codes.length && unknown.length) return;
    const needed = stillNeeded(collection, album.id, codes);
    const mode = collectionMode(collection.modes, album.id);
    if (codes.length && !needed.length)
      return push({
        text:
          mode === "duplicates" ? t.list.onlySpares : t.notNeeded(print(codes)),
      });
    const { canEnable, maxBand, fresh, matches } = await fetchMatches(
      owner,
      album,
    );
    if (!canEnable)
      return push({
        text: t.needsArea,
        link: { label: t.openProfile, tab: "profile" },
      });
    if (maxBand === null || !fresh)
      return push({
        text: t.needsMatching,
        link: { label: t.openTrades, tab: "trades" },
      });
    let shown = matches.slice(0, 5);
    if (needed.length) {
      // The list only previews three stickers each; ask for the closest eight
      // in full. The server allows 30 of these calls a minute.
      const wanted = new Set(needed);
      const full = await Promise.all(
        matches
          .filter(({ receive }) => receive.length)
          .slice(0, 8)
          .map(({ id }) => fetchMatches(owner, album, id)),
      );
      shown = full
        .flatMap((result) => result.matches)
        .map((match) => ({
          ...match,
          receive: match.receive.filter((code) => wanted.has(code)),
        }))
        .filter(({ receive }) => receive.length)
        .sort((a, b) => b.receive.length - a.receive.length)
        .slice(0, 5);
    }
    const text = needed.length
      ? shown.length
        ? t.holders(shown.length, print(needed))
        : t.noHolders(print(needed))
      : shown.length
        ? t.collectors(shown.length)
        : t.noCollectors;
    // The names stay on screen: `memory` is all the model hears about them.
    push({
      text,
      matches: shown.length ? { album, list: shown } : undefined,
      link: shown.length ? undefined : { label: t.openTrades, tab: "trades" },
    });
  }

  async function trades() {
    const { owner, lang } = now.current;
    const t = collectorAgentCopy[lang];
    const open = (await fetchTrades(owner)).filter(isOpen).slice(0, 10);
    push({
      text: open.length ? t.trades(open.length) : t.noTrades,
      trades: open.map((trade) => ({
        trade,
        mine: tradeActions(trade).some(
          (action) =>
            action === "accept" ||
            action === "confirm" ||
            action === "agreeCancel",
        ),
      })),
      suggestions: open.length ? undefined : [starters(lang)[2]!],
    });
  }

  /** Does the steps in order; a change on screen holds back the ones after. */
  async function run(steps: Step[], bound?: Album) {
    const t = collectorAgentCopy[now.current.lang];
    for (const [index, step] of steps.entries()) {
      const album =
        ("album" in step && findAlbum(step.album)) || bound || about();
      try {
        if (step.result === "help")
          push({ text: t.help, suggestions: starters(now.current.lang) });
        else if (step.result === "undo") await undoLast();
        else if (step.result === "trades") await trades();
        else if (step.result === "open") {
          push({ text: t.opened(t.screens[step.screen]) });
          now.current.navigate(step.screen);
        } else if (!album) return askAlbum({ steps: steps.slice(index) });
        else if (step.result === "proposal") {
          if (propose(step, steps.slice(index + 1))) return;
        } else if (step.result === "bulk") {
          if (bulk(step, album, steps.slice(index + 1))) return;
        } else if (step.result === "lookup") lookup(step, album);
        else if (step.result === "list") list(step, album);
        else if (step.result === "progress") progress(album);
        else if (step.result === "collectors") await collectors(step, album);
      } catch {
        push({
          failed: true,
          text: t.loadFailed,
          suggestions: [{ label: t.ask.retry, steps: steps.slice(index) }],
        });
        return;
      }
    }
  }

  /** Earlier turns for the model, which expects the two sides to alternate. */
  function history() {
    const turns: { role: "user" | "assistant"; text: string }[] = [];
    for (const item of log.current) {
      const text = item.memory ?? item.text;
      if (item.failed || !text) continue;
      const role = item.mine ? "user" : "assistant";
      const last = turns.at(-1);
      if (last?.role === role) last.text += "\n" + text;
      else if (last || role === "user") turns.push({ role, text });
    }
    const recent = turns.slice(-10);
    if (recent[0]?.role === "assistant") recent.shift();
    // The new message follows as its own user turn.
    if (recent.at(-1)?.role === "user") recent.pop();
    return recent.map(({ role, text }) => ({ role, text: text.slice(0, 600) }));
  }

  async function askModel(message: string, album: Album, again = false) {
    const { owner, lang, collection } = now.current;
    const t = collectorAgentCopy[lang];
    const totals =
      collectionMode(collection.modes, album.id) === "full"
        ? summarizeAlbum(album, collection.library[album.id] ?? {})
        : undefined;
    const result = await collectAgent(owner, lang, {
      message,
      album,
      history: history(),
      counts: totals && {
        have: totals.base.owned,
        missing: totals.base.missing,
        spares: totals.spareCopies,
      },
    });
    if (result.result === "access") return;
    if (result.result === "reply") return push({ text: result.reply });
    const change = result.actions.find((step) => step.result === "album");
    const other = result.actions.filter((step) => step.result !== "album");
    const target =
      change &&
      now.current.albums.find(
        ({ id }) => id === change.album && id !== album.id,
      );
    if (!target || again) {
      if (other.length) return run(other, album);
      return progress(album);
    }
    talkAbout(target);
    if (!other.length)
      return progress(target, t.switched(albumTitle(target, lang)));
    // The codes were read against the album before; read them again here.
    push({ text: t.switched(albumTitle(target, lang)) });
    return askModel(message, target, true);
  }

  async function work(kind: "asking" | "saving", job: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setWorking(kind);
    try {
      await job();
    } finally {
      lock.current = false;
      if (live.current) setWorking(undefined);
    }
  }

  function dismiss() {
    const open = pending();
    if (!open) return;
    const t = collectorAgentCopy[now.current.lang];
    close(
      open.id,
      open.proposal
        ? {
            text: `${summary(open.proposal)}. ${t.declined}.`,
            memory: undefined,
          }
        : {},
    );
    return open;
  }

  function ask(message: string, repeat = false) {
    const { albums, lang } = now.current;
    void work("asking", async () => {
      // What waits for an album, when the last answer asked for one.
      const waiting = log.current
        .at(-1)
        ?.suggestions?.find((suggestion) => suggestion.album);
      dismiss();
      if (!repeat) push({ mine: true, text: message });
      let album = about();
      if (!album || waiting) {
        const named = namedAlbum(albums, message);
        if (named) {
          talkAbout(named.album);
          album = named.album;
          if (named.only) return begin(album, waiting);
        }
      }
      if (!album) return askAlbum({ say: message });
      chosen.current = album.id;
      await answer(message, album);
    });
  }

  /** The album is known: do what waited for it, or show where it stands. */
  async function begin(
    album: Album,
    request?: Pick<Suggestion, "say" | "steps">,
  ) {
    const { lang } = now.current;
    if (request?.steps) return run(request.steps, album);
    if (request?.say) return answer(request.say, album);
    progress(album, collectorAgentCopy[lang].switched(albumTitle(album, lang)));
  }

  async function answer(message: string, album: Album) {
    const { lang } = now.current;
    // A bare list of numbers is a question the album can answer at once.
    const bare = message.replace(/[?;\s]+$/, "");
    const typed =
      /^[A-Z\d\s,;/-]+$/i.test(bare) && /\d/.test(bare)
        ? parseCodes(album, bare)
        : undefined;
    if (typed?.codes.length && !typed.invalid.length)
      return run([
        {
          result: "lookup",
          album: album.id,
          entries: [...new Set(typed.codes)].map((code) =>
            entryOf(album, code),
          ),
          invalid: [],
          names: [],
        },
      ]);
    try {
      await askModel(message, album);
    } catch (error) {
      const t = collectorAgentCopy[lang];
      const code = error instanceof Error ? error.message : "";
      const known = code === "quota" || code === "unclear";
      push({
        failed: true,
        text: t[known ? code : "unavailable"],
        suggestions: [
          ...(known ? [] : [{ label: t.ask.retry, say: message }]),
          ...starters(lang),
        ],
      });
    }
  }

  function confirm(id: number) {
    const item = log.current.find((entry) => entry.id === id);
    const change = item?.proposal;
    const album = change && findAlbum(change.album);
    if (!change || !album || item.closed) return;
    void work("saving", async () => {
      const { collection, lang } = now.current;
      const t = collectorAgentCopy[lang];
      let undo: Undo | undefined;
      let saved = false;
      try {
        saved = await now.current.commit((latest) => {
          if (
            collectionMode(latest.modes, album.id) !==
              collectionMode(collection.modes, album.id) ||
            change.entries.some(
              ({ code }) =>
                collectorProposalQuantity(latest, change, code) !==
                collectorProposalQuantity(collection, change, code),
            )
          )
            return latest;
          const after = applyCollectorProposal(album, latest, change);
          if (!after) return latest;
          undo = { result: "undo", album: album.id, before: latest, after };
          return after;
        });
      } catch {
        saved = false;
      }
      close(id, { text: `${summary(change)}.`, memory: undefined });
      if (!saved || !undo) return push({ text: t.failed });
      const { after } = undo;
      const { base } = summarizeAlbum(album, after.library[album.id] ?? {});
      push({
        text:
          collectionMode(after.modes, album.id) === "full"
            ? t.savedProgress(base.owned, base.total)
            : t.saved,
        suggestions: [{ label: t.ask.undo, undo }, starters(lang)[2]!],
      });
      if (item.rest?.length) {
        now.current = { ...now.current, collection: after };
        await run(item.rest);
      }
    });
  }

  function decline(id: number) {
    const item = log.current.find((entry) => entry.id === id);
    if (!item || item.closed || lock.current) return;
    dismiss();
    push({ text: collectorAgentCopy[now.current.lang].replaced });
    const rest = item.rest ?? item.pick?.rest;
    if (rest?.length) void work("asking", () => run(rest));
  }

  /** Keeps the stickers that exist and drops the codes that do not. */
  function skipInvalid(id: number) {
    write(
      log.current.map((item) =>
        item.id === id && item.proposal
          ? { ...item, proposal: { ...item.proposal, invalid: [] } }
          : item,
      ),
    );
  }

  function pick(id: number, row: Row) {
    const item = log.current.find((entry) => entry.id === id);
    const album = item?.pick && findAlbum(item.pick.proposal.album);
    if (!item?.pick || !album || item.closed || lock.current) return;
    const { proposal, rest } = item.pick;
    close(id);
    push({ mine: true, text: `${row.printed} ${row.name}`.trim() });
    void work("asking", async () => {
      const next = pickSticker(album, proposal, row.code);
      if (!propose(next, rest)) await run(rest);
    });
  }

  async function takeBack(change: Undo) {
    const t = collectorAgentCopy[now.current.lang];
    let applied = false;
    const saved = await now.current
      .commit((latest) => {
        const next = undoAlbumChange(
          change.album,
          latest,
          change.before,
          change.after,
        );
        applied = !!next;
        return next ?? latest;
      })
      .catch(() => false);
    push({ text: !applied ? t.cannotUndo : saved ? t.undone : t.failed });
  }

  /** "Undo that" in words: the last change saved in this conversation. */
  async function undoLast() {
    const last = log.current
      .flatMap(({ suggestions }) => suggestions ?? [])
      .findLast(({ undo }) => undo)?.undo;
    if (last) return takeBack(last);
    push({ text: collectorAgentCopy[now.current.lang].nothingToUndo });
  }

  function suggest(suggestion: Suggestion) {
    if (lock.current) return;
    const { steps, say } = suggestion;
    const target = now.current.albums.find(({ id }) => id === suggestion.album);
    if (say && !target) return ask(say, true);
    push({ mine: true, text: suggestion.label });
    if (target) {
      talkAbout(target);
      return void work("asking", async () => {
        dismiss();
        await begin(target, suggestion);
      });
    }
    if (suggestion.chooseAlbum) {
      dismiss();
      return askAlbum();
    }
    if (suggestion.undo) {
      const { undo } = suggestion;
      return void work("saving", () => takeBack(undo));
    }
    if (steps)
      void work("asking", async () => {
        dismiss();
        await run(steps);
      });
  }

  function send(raw: string) {
    const text = raw.trim();
    if (!text || lock.current) return false;
    const open = pending();
    const word = plainWord(text);
    // "Yes" or "no" answers the sheet on screen and needs no model.
    if (open?.proposal && yes.test(word)) {
      const album = findAlbum(open.proposal.album);
      if (
        album &&
        applyCollectorProposal(album, now.current.collection, open.proposal)
      ) {
        push({ mine: true, text });
        confirm(open.id);
        return true;
      }
    } else if (open && no.test(word)) {
      push({ mine: true, text });
      decline(open.id);
      return true;
    }
    const local = help.test(word)
      ? ("help" as const)
      : takeItBack.test(word)
        ? ("undo" as const)
        : undefined;
    if (otherAlbum.test(word) && now.current.albums.length > 1) {
      push({ mine: true, text });
      dismiss();
      askAlbum();
    } else if (local) {
      push({ mine: true, text });
      void work("asking", async () => {
        dismiss();
        await run([{ result: local }]);
      });
    } else ask(text);
    return true;
  }

  return {
    items,
    working,
    send,
    suggest,
    confirm,
    decline,
    skipInvalid,
    pick,
    reset,
    expire,
    /** Typing counts as using the conversation. */
    touch: () => {
      touched.current = Date.now();
    },
    /** The album the conversation is about, once it is known. */
    album: about(),
  };
}

import { parseTrust } from "./trustParse";
import { useCallback, useEffect, useRef, useState } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import { clientId } from "./chat";
import { errorCode } from "./accounts";
import {
  displayCode,
  extraVariant,
  type Album,
  type CollectionMode,
  type Stock,
} from "./domain";
import { simpleCopy } from "./simpleCopy";
import {
  chosenLines,
  fetchCard,
  fetchTrades,
  isOpen,
  maxLines,
  offer,
  proposeTrade,
  rateTrade,
  ratingTags,
  reportReasons,
  reportTrade,
  searchCollectors,
  tradeActions,
  tradeCommand,
  unavailableCodes,
  units,
  type Band,
  type CollectorCard,
  type Line,
  type RatingTag,
  type ReportReason,
  type Reputation,
  type SearchResult,
  type Trade,
  type TradeAction,
} from "./trades";
import { tradeCopy, type TradeStrings } from "./tradeCopy";
import { Avatar } from "./Avatar";
import { Button, IconButton, Icon } from "./ui";
import { extraRarity, paper, radius, styles as s, theme } from "./styles";
import type { Language } from "./copy";

const locale = (lang: Language) => (lang === "el" ? "el-GR" : "en-GB");
const date = (iso: string, lang: Language) =>
  new Intl.DateTimeFormat(locale(lang), {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
function CodeList({
  album,
  list,
  t,
}: {
  album: Album;
  list: Line[];
  t: TradeStrings;
}) {
  return (
    <>
      {list.map((line, index) => {
        const variant = extraVariant(album, line.code);
        return (
          <Text
            key={line.code}
            style={
              variant
                ? {
                    color:
                      variant.rarity === "superRare"
                        ? extraRarity.superRare.body
                        : extraRarity.rare.ink,
                    fontWeight: "800",
                  }
                : undefined
            }
          >
            {index ? ", " : ""}
            {"#" +
              displayCode(album, line.code) +
              (line.units > 1 ? " ×" + line.units : "")}
          </Text>
        );
      })}
      {` (${t.copies(units(list))})`}
    </>
  );
}

/** Maps a failed trade call to a message. True when the list should be refetched. */
function problem(e: unknown, t: TradeStrings): [string, boolean] {
  const code = errorCode(e);
  const message = (e as { message?: unknown } | null)?.message;
  const text = typeof message === "string" ? message : "";
  if (code === "PT409") {
    const gone = unavailableCodes(e);
    if (gone.length)
      return [t.unavailable(gone.map((c) => "#" + c).join(", ")), true];
    if (text.includes("Already rated")) return [t.alreadyRated, true];
    if (text.includes("Collector unavailable")) return [t.gone, true];
    return [t.changed, true];
  }
  if (code === "PT410") return [t.expired, true];
  if (code === "PT429")
    return [
      text.includes("Daily")
        ? t.dailyLimit
        : text.includes("pending")
          ? t.pendingLimit
          : t.limited,
      false,
    ];
  if (code === "PT404") return [t.gone, true];
  return [t.failed, false];
}

function Notice({ text }: { text: string }) {
  if (!text) return null;
  return (
    <Text accessibilityLiveRegion="polite" style={s.strong}>
      {text}
    </Text>
  );
}

function ReputationLine({
  trustSource,
  reputation: r,
  t,
}: {
  trustSource: unknown;
  reputation: Reputation;
  t: TradeStrings;
}) {
  const trust = parseTrust(trustSource);
  const parts = [
    r.rating !== null ? t.rating(r.rating, r.ratings) : null,
    t.completedCount(r.completed),
    !trust && r.newCollector ? t.newCollector : null,
  ].filter(Boolean);
  return (
    <>
      {trust && (
        <Text
          style={[
            s.strong,
            {
              alignSelf: "flex-start",
              backgroundColor: theme.brandSoft,
              color: theme.ink,
              paddingHorizontal: 8,
              borderRadius: 8,
            },
          ]}
        >
          {t.tiers[trust.tier]}
        </Text>
      )}
      <Text style={s.muted}>{parts.join(" · ")}</Text>
    </>
  );
}

function place(
  area: string | null,
  band: Band | null,
  t: TradeStrings,
): string {
  return [
    area ? (t.areas[area] ?? area) : null,
    band === null ? null : t.bands[band],
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * The Trades tab for signed-in collectors: my trades, collector search and
 * proposals. hint changes whenever the chat counter does, which trade events bump.
 */
export function TradesScreen({
  screen,
  open,
  owner,
  lang,
  album,
  stock,
  mode = "full",
  missingCodes = [],
  hint,
  changed,
  message,
  follow,
}: {
  owner: string;
  lang: Language;
  album: Album;
  stock: Stock;
  mode?: CollectionMode;
  missingCodes?: readonly string[];
  hint: unknown;
  screen?: string;
  open: (screen?: string) => void;
  changed: () => void;
  message: (partner: string) => void;
  /** The follow button of a collector, by match id and username. */
  follow?: (partner: string, alias: string) => React.ReactNode;
}) {
  const t = tradeCopy[lang];
  const phone = useWindowDimensions().width < 780;
  const [trades, setTrades] = useState<Trade[]>();
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<"open" | "history">("open");
  const [panel, id] = screen?.split(":") ?? [];
  const [notice, setNotice] = useState("");
  const load = useCallback(() => {
    fetchTrades(owner).then(
      (list) => {
        setTrades(list);
        setFailed(false);
      },
      () => setFailed(true),
    );
  }, [owner]);
  useEffect(load, [load, hint]);
  function updated(next: Trade) {
    setTrades((list) => list?.map((x) => (x.id === next.id ? next : x)));
    changed();
  }
  const detail = panel === "detail";
  const shown =
    trades?.filter((x) =>
      detail ? x.id === id : (view === "open") === isOpen(x),
    ) ?? [];
  const openCount = trades?.filter(isOpen).length ?? 0;
  const search = (
    <CollectorSearch
      key={album.id}
      owner={owner}
      lang={lang}
      album={album}
      open={(id) => {
        setNotice("");
        open("collector:" + id);
      }}
    />
  );
  if (panel === "search") return search;
  if (id && (panel === "collector" || panel === "proposal"))
    return (
      <CollectorPanel
        key={id + album.id}
        owner={owner}
        lang={lang}
        album={album}
        stock={stock}
        mode={mode}
        missingCodes={missingCodes}
        id={id}
        propose={
          panel === "collector" ? () => open("proposal:" + id) : undefined
        }
        message={message}
        follow={follow}
        proposed={(trade) => {
          setTrades((list) => [trade, ...(list ?? [])]);
          setView("open");
          setNotice(t.sent);
          open();
          changed();
        }}
      />
    );

  return (
    <>
      {phone && !detail && (
        <Button active wide label={t.find} action={() => open("search")} />
      )}
      <View style={s.card}>
        {!detail && (
          <View style={[s.between, { flexWrap: "wrap" }]}>
            <Text style={s.section}>{t.myTrades}</Text>
            <View style={[s.row, { flexWrap: "wrap" }]}>
              <Button
                label={`${t.active} (${openCount})`}
                active={!phone && view === "open"}
                icon={view === "open" ? "check" : undefined}
                action={() => setView("open")}
              />
              <Button
                label={t.history}
                active={!phone && view === "history"}
                icon={view === "history" ? "check" : undefined}
                action={() => setView("history")}
              />
            </View>
          </View>
        )}
        <Notice text={notice} />
        {!trades ? (
          <>
            <Text style={s.muted}>{failed ? t.loadFailed : t.loading}</Text>
            {failed && <Button label={t.retry} action={load} />}
          </>
        ) : shown.length ? (
          shown.map((trade) => (
            <TradeItem
              key={trade.id}
              detail={detail ? undefined : () => open("detail:" + trade.id)}
              owner={owner}
              lang={lang}
              trade={trade}
              current={album}
              updated={updated}
              reload={load}
              message={message}
            />
          ))
        ) : (
          <Text style={s.muted}>
            {detail ? t.loadFailed : view === "open" ? t.noActive : t.noHistory}
          </Text>
        )}
      </View>
      {!detail && !phone && search}
    </>
  );
}

function TradeItem({
  detail,
  owner,
  lang,
  trade,
  current,
  updated,
  reload,
  message,
}: {
  owner: string;
  lang: Language;
  trade: Trade;
  current: Album;
  detail?: () => void;
  updated: (trade: Trade) => void;
  reload: () => void;
  message: (partner: string) => void;
}) {
  const t = tradeCopy[lang];
  const [busy, setBusy] = useState(false);
  const [prompt, setPrompt] = useState<
    "confirm" | "cancel" | "report" | "rate" | "accept" | "reject" | "withdraw"
  >();
  const [notice, setNotice] = useState("");
  const [reason, setReason] = useState<ReportReason>();
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState<RatingTag[]>([]);
  const alias = trade.partner.alias ?? t.deleted;
  const actions = tradeActions(trade);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setNotice("");
    try {
      await action();
      setPrompt(undefined);
    } catch (e) {
      const [text, refetch] = problem(e, t);
      setNotice(text);
      if (refetch) reload();
    } finally {
      setBusy(false);
    }
  }
  const command = (name: "accept" | "cancel" | "confirm") =>
    void run(async () => updated(await tradeCommand(owner, name, trade)));

  function press(action: TradeAction) {
    if (action === "accept" || action === "reject" || action === "withdraw")
      setPrompt(prompt === action ? undefined : action);
    else if (action === "confirm") setPrompt("confirm");
    else if (action === "cancel" || action === "agreeCancel")
      setPrompt("cancel");
    else setPrompt(prompt === action ? undefined : action);
  }

  const status: string[] = [];
  if (trade.state === "proposed")
    status.push(
      trade.role === "proposer" ? t.waiting(alias) : t.incoming(alias),
      t.expires(date(trade.expiresAt, lang)),
    );
  if (trade.state === "accepted") {
    if (trade.confirmed.me) status.push(t.meConfirmed);
    if (trade.confirmed.partner) status.push(t.partnerConfirmed);
    if (trade.cancelRequested.me) status.push(t.meCancel);
    if (trade.cancelRequested.partner) status.push(t.partnerCancel);
    status.push(
      trade.reported ? t.paused : t.autoComplete(date(trade.expiresAt, lang)),
    );
  }
  if (trade.reported && trade.state !== "accepted") status.push(t.reported);

  return (
    <View
      style={{
        gap: 8,
        paddingTop: 12,
        borderTopWidth: 1,
        borderColor: theme.line,
      }}
    >
      <View style={[s.row, { flexWrap: "nowrap" }]}>
        <Avatar
          id={trade.partner.avatar}
          name={trade.partner.alias}
          size={40}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.strong} numberOfLines={1}>
            {alias}
            {trade.partner.verified ? " ✓" : ""}
          </Text>
          <Text style={[s.muted, { fontSize: 13 }]}>
            {t.states[trade.state]}
            {trade.album.id !== current.id
              ? " · " + t.otherAlbum(trade.album[lang])
              : ""}
          </Text>
        </View>
        {trade.partner.alias !== null && (
          <Button
            icon="chat"
            label={t.message}
            hint={`${t.message} · ${alias}`}
            action={() => message(trade.partner.id)}
          />
        )}
      </View>
      {/* The swap as a paper slip: what leaves, what arrives. */}
      <View
        style={{
          backgroundColor: paper.sheet,
          borderRadius: radius.card,
          borderWidth: 1,
          borderColor: paper.line,
          padding: 12,
          gap: 6,
        }}
      >
        <Text style={{ color: paper.muted, fontSize: 14, lineHeight: 20 }}>
          <Text style={{ color: paper.orange, fontWeight: "800" }}>
            {t.give}
          </Text>
          {" · "}
          <Text style={{ color: paper.ink, fontWeight: "700" }}>
            <CodeList album={trade.album} list={trade.give} t={t} />
          </Text>
        </Text>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
          }}
        >
          <View
            style={{
              flex: 1,
              borderTopWidth: 1,
              borderTopColor: paper.dash,
              borderStyle: "dashed",
            }}
          />
          <Icon name="trades" color={paper.orange} size={16} />
          <View
            style={{
              flex: 1,
              borderTopWidth: 1,
              borderTopColor: paper.dash,
              borderStyle: "dashed",
            }}
          />
        </View>
        <Text style={{ color: paper.muted, fontSize: 14, lineHeight: 20 }}>
          <Text style={{ color: paper.mintInk, fontWeight: "800" }}>
            {t.receive}
          </Text>
          {" · "}
          <Text style={{ color: paper.ink, fontWeight: "700" }}>
            <CodeList album={trade.album} list={trade.receive} t={t} />
          </Text>
        </Text>
      </View>
      {detail && (
        <Button label={t.view} hint={`${t.view} · ${alias}`} action={detail} />
      )}
      {status.map((line) => (
        <Text key={line} style={[s.muted, { color: theme.ink }]}>
          {line}
        </Text>
      ))}
      <Notice text={notice} />
      {!!actions.length && (
        <View style={[s.row, { flexWrap: "wrap" }]}>
          {actions.map((action) => (
            <Button
              key={action}
              label={t[action]}
              hint={`${t[action]} · ${alias}`}
              active={
                !detail &&
                !prompt &&
                (action === "accept" || action === "confirm")
              }
              disabled={busy}
              icon={
                action === "report"
                  ? "flag"
                  : action === "accept" || action === "confirm"
                    ? "check"
                    : undefined
              }
              action={() => press(action)}
            />
          ))}
        </View>
      )}
      {(prompt === "confirm" ||
        prompt === "cancel" ||
        prompt === "accept" ||
        prompt === "reject" ||
        prompt === "withdraw") && (
        <View style={{ gap: 8 }}>
          <Text style={s.text}>
            {prompt === "confirm"
              ? t.confirmPrompt
              : prompt === "cancel"
                ? t.cancelPrompt
                : prompt === "accept"
                  ? t.acceptPrompt
                  : prompt === "reject"
                    ? t.rejectPrompt
                    : t.withdrawPrompt}
          </Text>
          <View style={s.row}>
            <Button
              active
              label={t.yes}
              disabled={busy}
              action={() =>
                command(
                  prompt === "accept"
                    ? "accept"
                    : prompt === "reject" || prompt === "withdraw"
                      ? "cancel"
                      : prompt,
                )
              }
            />
            <Button label={t.no} action={() => setPrompt(undefined)} />
          </View>
        </View>
      )}
      {prompt === "report" && (
        <View style={{ gap: 8 }}>
          <Text style={s.strong}>{t.reportPrompt}</Text>
          <View style={[s.row, { flexWrap: "wrap" }]}>
            {reportReasons.map((r) => (
              <Button
                key={r}
                label={t.reasons[r]}
                active={reason === r}
                icon={reason === r ? "check" : undefined}
                action={() => setReason(r)}
              />
            ))}
          </View>
          <Button
            label={t.sendReport}
            disabled={busy || !reason}
            action={() =>
              void run(async () => {
                updated(await reportTrade(owner, trade, reason!));
                setNotice(t.reported);
              })
            }
          />
        </View>
      )}
      {prompt === "rate" && (
        <View style={{ gap: 8 }}>
          <View style={[s.row, { flexWrap: "wrap" }]}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Button
                key={n}
                label={"★".repeat(n)}
                hint={t.stars(n)}
                active={stars === n}
                icon={stars === n ? "check" : undefined}
                action={() => setStars(n)}
              />
            ))}
          </View>
          <Text style={s.muted}>{t.tagLimit}</Text>
          <View style={[s.row, { flexWrap: "wrap" }]}>
            {ratingTags.map((tag) => {
              const on = tags.includes(tag);
              return (
                <Button
                  key={tag}
                  label={t.tags[tag]}
                  active={on}
                  icon={on ? "check" : undefined}
                  disabled={!on && tags.length >= 4}
                  action={() =>
                    setTags(on ? tags.filter((x) => x !== tag) : [...tags, tag])
                  }
                />
              );
            })}
          </View>
          <Button
            label={t.sendRating}
            disabled={busy || !stars}
            action={() =>
              void run(async () => {
                await rateTrade(owner, trade, stars, tags);
                updated({ ...trade, rated: true });
                setNotice(t.thanks);
              })
            }
          />
        </View>
      )}
    </View>
  );
}

function CollectorSearch({
  owner,
  lang,
  album,
  open,
}: {
  owner: string;
  lang: Language;
  album: Album;
  open: (id: string) => void;
}) {
  const t = tradeCopy[lang];
  const phone = useWindowDimensions().width < 780;
  const [results, setResults] =
    useState<(SearchResult & { trustSource: unknown })[]>();
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  async function load(next: number) {
    setBusy(true);
    setNotice("");
    try {
      const found = await searchCollectors(owner, album, next);
      setResults((list) => [...(next ? (list ?? []) : []), ...found.results]);
      setPage(next);
      setHasMore(found.hasMore);
    } catch (e) {
      setNotice(problem(e, t)[0]);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void load(0);
  }, []);
  return (
    <View style={s.card}>
      <Text style={s.section}>{t.find}</Text>
      <Text style={s.muted}>
        {phone ? album[lang] : t.findIntro(album[lang])}
      </Text>
      <Notice text={notice} />
      {!results && busy && <Text style={s.muted}>{t.loading}</Text>}
      {results && !results.length && <Text style={s.muted}>{t.noResults}</Text>}
      {results?.map((r, i) => (
        <View
          key={r.id}
          style={[
            s.row,
            {
              flexWrap: phone ? "wrap" : "nowrap",
              paddingTop: 12,
              borderTopWidth: 1,
              borderColor: theme.line,
            },
          ]}
        >
          <Avatar id={r.avatar} name={r.alias} size={44} />
          <View style={{ flex: 1, minWidth: phone ? "65%" : 0, gap: 2 }}>
            <Text style={s.strong} numberOfLines={1}>
              {r.alias}
              {r.reputation.verified ? " ✓" : ""}
            </Text>
            <Text style={[s.muted, { color: theme.limeInk }]}>
              {[
                r.mutual ? t.mutual(r.mutual) : null,
                t.canReceive(r.canReceive),
                t.canGive(r.canGive),
              ]
                .filter(Boolean)
                .join(" · ")}
            </Text>
            <ReputationLine
              trustSource={r.trustSource}
              reputation={r.reputation}
              t={t}
            />
            {!!place(r.area, r.band, t) && (
              <Text style={s.muted}>{place(r.area, r.band, t)}</Text>
            )}
          </View>
          <Button
            active={phone && i === 0}
            wide={phone}
            label={t.view}
            hint={`${t.view} · ${r.alias}`}
            action={() => open(r.id)}
          />
        </View>
      ))}
      {(hasMore || (!results && !busy)) && (
        <Button
          label={results ? t.more : t.retry}
          disabled={busy}
          action={() => void load(results ? page + 1 : 0)}
        />
      )}
    </View>
  );
}

function Stepper({
  album,
  code,
  value,
  max,
  set,
  t,
  addDisabled = false,
}: {
  album: Album;
  code: string;
  value: number;
  max: number;
  set: (n: number) => void;
  t: TradeStrings;
  addDisabled?: boolean;
}) {
  const sticker = album.sticker(code);
  const variant = extraVariant(album, code);
  const rarity = variant
    ? variant.rarity === "superRare"
      ? t.superRare
      : t.rare
    : null;
  const extra = variant ? extraRarity[variant.rarity] : null;
  const subtitle = [sticker?.name, sticker?.team]
    .filter((part, i, all) => part && all.indexOf(part) === i)
    .join(" · ");
  return (
    <View
      style={[
        s.row,
        {
          flexWrap: "nowrap",
          flexGrow: 1,
          flexBasis: 300,
          maxWidth: "100%",
          paddingHorizontal: 10,
          gap: 8,
          paddingVertical: 6,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: extra ? extra.border : value ? theme.orange : theme.line,
          borderTopWidth: extra ? 5 : 1,
          borderTopColor: extra ? extra.head : undefined,
          backgroundColor:
            variant?.rarity === "superRare"
              ? extraRarity.superRare.body
              : variant
                ? extraRarity.rare.soft
                : value
                  ? theme.orangeSoft
                  : theme.surface,
        },
      ]}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <Text
          style={[
            s.strong,
            variant?.rarity === "superRare"
              ? { color: extraRarity.superRare.bodyInk }
              : variant
                ? { color: extraRarity.rare.ink }
                : null,
          ]}
        >
          #{displayCode(album, code)}
          {rarity ? (
            <Text
              style={{
                color:
                  variant?.rarity === "superRare"
                    ? extraRarity.superRare.accent
                    : extraRarity.rare.ink,
              }}
            >
              {" "}
              · {rarity}
            </Text>
          ) : null}
        </Text>
        {!!subtitle && (
          <Text
            style={[
              s.muted,
              { fontSize: 12.5, lineHeight: 16 },
              variant?.rarity === "superRare"
                ? { color: extraRarity.superRare.muted }
                : null,
            ]}
          >
            {subtitle}
          </Text>
        )}
      </View>
      <Button
        label="−"
        hint={t.remove(code)}
        disabled={!value}
        action={() => set(value - 1)}
      />
      <Text
        style={[s.strong, { minWidth: 36, textAlign: "center" }]}
        accessibilityLabel={`#${displayCode(album, code)}: ${value} / ${max}`}
      >
        {value}/{max}
      </Text>
      <Button
        label="+"
        hint={t.add(code)}
        disabled={value >= max || addDisabled}
        action={() => set(value + 1)}
      />
    </View>
  );
}
function CollectorPanel({
  owner,
  lang,
  album,
  stock,
  mode = "full",
  missingCodes = [],
  id,
  propose,
  message,
  follow,
  proposed,
}: {
  owner: string;
  lang: Language;
  album: Album;
  stock: Stock;
  mode?: CollectionMode;
  missingCodes?: readonly string[];
  id: string;
  propose?: () => void;
  message: (partner: string) => void;
  /** The follow button of a collector, by match id and username. */
  follow?: (partner: string, alias: string) => React.ReactNode;
  proposed: (trade: Trade) => void;
}) {
  const t = tradeCopy[lang];
  const phone = useWindowDimensions().width < 780;
  const [card, setCard] = useState<CollectorCard & { trustSource: unknown }>();
  const [give, setGive] = useState<Record<string, number>>({});
  const [receive, setReceive] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  // One request ID per proposal content, so a retry after a timeout cannot duplicate it.
  const request = useRef(clientId());
  const load = useCallback(() => {
    setNotice("");
    fetchCard(owner, album, id).then(setCard, (e) =>
      setNotice(problem(e, t)[0]),
    );
  }, [owner, album, id]);
  useEffect(load, [load]);

  if (!card)
    return (
      <View style={s.card}>
        <Notice text={notice} />
        {!notice && <Text style={s.muted}>{t.loading}</Text>}
      </View>
    );
  const options = offer(album, stock, card, mode, missingCodes);
  const giveLines = chosenLines(album, give);
  const receiveLines = chosenLines(album, receive);
  const ready =
    giveLines.length > 0 &&
    receiveLines.length > 0 &&
    giveLines.length <= maxLines &&
    receiveLines.length <= maxLines;
  function choose(side: "give" | "receive", code: string, n: number) {
    request.current = clientId();
    if (side === "give") setGive({ ...give, [code]: n });
    else setReceive({ ...receive, [code]: n });
  }
  async function send() {
    setBusy(true);
    setNotice("");
    try {
      proposed(
        await proposeTrade(
          owner,
          request.current,
          album,
          card!.id,
          giveLines,
          receiveLines,
        ),
      );
    } catch (e) {
      const [text, refetch] = problem(e, t);
      setNotice(text);
      if (refetch) {
        request.current = clientId();
        load();
      }
    } finally {
      setBusy(false);
    }
  }

  const atLimit =
    giveLines.length >= maxLines || receiveLines.length >= maxLines;
  const summary = (
    <View
      style={
        phone
          ? ({
              position: "sticky",
              top: 8,
              zIndex: 5,
              gap: 8,
              padding: 12,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: theme.line,
              backgroundColor: theme.surfaceStrong,
            } as object)
          : { gap: 8 }
      }
    >
      <View style={phone ? { gap: 8 } : s.between}>
        <Text style={[s.strong, { flexShrink: 1 }]}>
          {t.total(units(giveLines), units(receiveLines))}
        </Text>
        <Button
          wide={phone}
          active
          icon="trades"
          label={t.send}
          disabled={busy || !ready}
          action={() => void send()}
        />
      </View>
      {atLimit && (
        <Text accessibilityLiveRegion="polite" style={{ color: theme.orange }}>
          {t.maxLinesWarning(maxLines)}
        </Text>
      )}
      <Notice text={notice} />
    </View>
  );
  const messageButton = phone ? (
    <IconButton
      icon="chat"
      label={`${t.message} · ${card.alias}`}
      action={() => message(card.id)}
    />
  ) : (
    <Button
      pill
      icon="chat"
      label={t.message}
      hint={`${t.message} · ${card.alias}`}
      action={() => message(card.id)}
    />
  );
  return (
    <View style={s.card}>
      {phone && <Text style={s.muted}>{album[lang]}</Text>}
      {phone && !propose ? (
        <Text style={s.section}>{card.alias}</Text>
      ) : (
        <View style={[s.row, { flexWrap: "nowrap" }]}>
          <Avatar id={card.avatar} name={card.alias} size={56} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text accessibilityRole="header" style={s.section}>
              {card.alias}
            </Text>
            {card.reputation.verified && (
              <Text style={[s.muted, { color: theme.limeInk }]}>
                ✓ {t.verified}
              </Text>
            )}
            <ReputationLine
              trustSource={card.trustSource}
              reputation={card.reputation}
              t={t}
            />
            {!!place(card.area, card.band, t) && (
              <Text style={s.muted}>{place(card.area, card.band, t)}</Text>
            )}
            {card.mode &&
              card.mode !== "full" &&
              (card.duplicates.length > 0 || card.missing.length > 0) && (
                <Text style={s.muted}>
                  {card.duplicates.length && card.missing.length
                    ? simpleCopy[lang].shortEntry
                    : card.duplicates.length
                      ? simpleCopy[lang].duplicates
                      : simpleCopy[lang].missing}
                </Text>
              )}
          </View>
          {!phone && !propose && messageButton}
        </View>
      )}
      {phone && propose && (
        <Button active wide icon="trades" label={t.propose} action={propose} />
      )}
      {propose && (
        <View
          testID="collector-actions"
          style={[s.row, { gap: 8, flexWrap: "nowrap" }]}
        >
          {!phone && (
            <Button
              active
              pill
              icon="trades"
              label={t.propose}
              action={propose}
            />
          )}
          {follow?.(card.id, card.alias)}
          {messageButton}
        </View>
      )}
      {!propose && (
        <>
          <Text style={s.section}>{t.propose}</Text>
          {phone && summary}
          <Text style={s.muted}>{t.proposeHint}</Text>
          <Text style={s.strong}>{t.give}</Text>
          {options.give.length ? (
            <View style={[s.row, { flexWrap: "wrap" }]}>
              {options.give.map(({ code, max }) => (
                <Stepper
                  key={code}
                  album={album}
                  code={code}
                  max={max}
                  value={give[code] ?? 0}
                  addDisabled={!give[code] && giveLines.length >= maxLines}
                  set={(n) => choose("give", code, n)}
                  t={t}
                />
              ))}
            </View>
          ) : (
            <Text style={s.muted}>{t.nothingToGive}</Text>
          )}
          <Text style={s.strong}>{t.receive}</Text>
          {options.receive.length ? (
            <View style={[s.row, { flexWrap: "wrap" }]}>
              {options.receive.map(({ code, max }) => (
                <Stepper
                  key={code}
                  album={album}
                  code={code}
                  max={max}
                  value={receive[code] ?? 0}
                  addDisabled={
                    !receive[code] && receiveLines.length >= maxLines
                  }
                  set={(n) => choose("receive", code, n)}
                  t={t}
                />
              ))}
            </View>
          ) : (
            <Text style={s.muted}>{t.nothingToReceive}</Text>
          )}
          {!phone && summary}
        </>
      )}
    </View>
  );
}

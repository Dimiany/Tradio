import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import type { Album, Sticker } from "./catalogue";
import {
  albumTitle,
  displayCode,
  extraVariant,
  type CollectionMode,
  type Stock,
} from "./domain";
import { simpleCopy } from "./simpleCopy";
import type { Language } from "./copy";
import { albumCopy } from "./albumCopy";
import { searchCopy } from "./searchCopy";
import { packPreview } from "./preview";
import { fetchAlbumSpares } from "./publicStats";
import {
  findStickers,
  isPackInput,
  stickerState,
  type SearchFilter,
} from "./stickerSearch";
import { extraRarity, motion, paper, styles as s, theme } from "./styles";
import { Button, Icon } from "./ui";

const page = 30;

/**
 * The Search tab: find a sticker by number, name or team and adjust its
 * quantity, or type a whole pack of codes and add them at once. Behaviour
 * only; the visual design comes from the approved Figma frames (Codex).
 */
export function SearchScreen({
  album,
  albums,
  quickMatches,
  choose,
  stock,
  lang,
  busy,
  entry = false,
  query: search,
  setQuery: setSearch,
  adjust,
  owner,
  findTrade,
  mode = "full",
  missingCodes = [],
  openSimple,
}: {
  quickMatches?: React.ReactNode;
  album: Album;
  /** Followed live albums the search can switch between. */
  albums: Album[];
  choose: (album: Album) => void;
  stock: Stock;
  lang: Language;
  busy: boolean;
  entry?: boolean;
  query: string;
  setQuery: (value: string) => void;
  adjust: (codes: string[], delta: 1 | -1) => Promise<boolean>;
  owner?: string;
  findTrade: () => void;
  mode?: CollectionMode;
  missingCodes?: readonly string[];
  openSimple?: () => void;
}) {
  const [codes, setCodes] = useState("");
  const query = entry ? codes : search;
  const setQuery = entry ? setCodes : setSearch;
  const t = searchCopy[lang];
  const c = simpleCopy[lang];
  const needed = new Set(missingCodes);
  const filters: SearchFilter[] =
    mode === "duplicates"
      ? ["all", "duplicates"]
      : mode === "missing"
        ? ["all", "missing"]
        : ["all", "missing", "duplicates"];
  const a = albumCopy[lang];
  const [filter, setFilter] = useState<SearchFilter>("all");
  const [limit, setLimit] = useState(page);
  const [added, setAdded] = useState(0);
  const [spares, setSpares] = useState<{ id: string; codes: Set<string> }>();
  useEffect(() => setLimit(page), [query, filter, album.id]);
  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => setAdded(0), 4000);
    return () => clearTimeout(timer);
  }, [added]);
  // Signed-in collectors see whether anyone offers a missing sticker. The
  // public totals carry no names or numbers (owner, 18 Dec 2026).
  useEffect(() => {
    if (!owner) return;
    let live = true;
    fetchAlbumSpares(album).then(
      (rows) =>
        live &&
        setSpares({
          id: album.id,
          codes: new Set(
            rows.filter((r) => r.collectors > 0).map((r) => r.code),
          ),
        }),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [owner, album.id]);
  const offered = spares?.id === album.id ? spares.codes : undefined;
  const pack = entry || isPackInput(album, query);
  const found = findStickers(
    album,
    stock,
    query,
    filter,
    limit,
    mode,
    missingCodes,
  );
  const typed = query.trim().length > 0;
  const name = (st: Sticker) =>
    st.name ||
    (st.kind === "badge" ? a.badge : st.kind === "team" ? a.team : st.code);
  const meta = (st: Sticker) => {
    const section = album.sections.find((x) => x.key === st.section);
    const title = section ? (lang === "el" ? section.el : section.en) : "";
    return [st.team && st.team !== st.name ? st.team : "", title]
      .filter((x, i, all) => x && all.indexOf(x) === i)
      .join(" · ");
  };

  async function addPack(codes: string[]) {
    if (busy || !codes.length) return;
    if (await adjust(codes, 1)) {
      setQuery("");
      setAdded(codes.length);
    }
  }

  const [focused, setFocused] = useState(false);
  const header = (
    <View style={{ gap: 12 }}>
      <Text style={s.strong}>{t.chooseAlbum}</Text>
      <View
        accessibilityRole="tablist"
        accessibilityLabel={t.album}
        style={[s.row, { gap: 8 }]}
      >
        {albums.map((x) => (
          <Chip
            key={x.id}
            label={albumTitle(x, lang)}
            on={x.id === album.id}
            press={() => choose(x)}
          />
        ))}
      </View>
      <View
        style={[
          s.field,
          focused && { borderColor: "#c4a4ff" },
          {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            minHeight: 52,
            paddingVertical: 0,
          },
        ]}
      >
        <Icon name={entry ? "plus" : "search"} size={20} color={theme.muted} />
        <TextInput
          nativeID="sticker-search"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={entry ? t.codes : t.field}
          value={query}
          onChangeText={setQuery}
          placeholder={entry ? t.example : t.placeholder}
          placeholderTextColor={theme.muted}
          autoCorrect={false}
          autoCapitalize="none"
          maxLength={5000}
          multiline={pack}
          style={
            {
              flex: 1,
              minWidth: 0,
              color: theme.ink,
              fontSize: 17,
              paddingVertical: 12,
              minHeight: 48,
              outlineStyle: "none",
            } as object
          }
        />
        {typed && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={entry ? t.clearCodes : t.clear}
            onPress={() => setQuery("")}
            style={{
              width: 44,
              height: 44,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="close" size={18} color={theme.muted} />
          </Pressable>
        )}
      </View>
      {added > 0 && (
        <Text accessibilityLiveRegion="polite" style={s.success}>
          {t.added(added)}
        </Text>
      )}
    </View>
  );

  if (pack) {
    // Single copies hidden behind a duplicates list count as new: adding one
    // turns the list into a full album (see adjustCollection).
    const shown =
      mode === "duplicates"
        ? Object.fromEntries(Object.entries(stock).filter(([, n]) => n > 1))
        : stock;
    const preview = packPreview(album, shown, query);
    return (
      <View style={{ gap: 14 }}>
        {header}
        <View style={[s.card, { gap: 12 }]}>
          <Text accessibilityRole="header" style={s.section}>
            {t.packHeading}
          </Text>
          <Text style={s.strong}>
            {mode === "missing"
              ? c.currentMissing(preview.entries.length)
              : `${t.stickers(preview.input.length)} · ${t.fresh(preview.fresh)} · ${t.extra(preview.duplicates)}`}
          </Text>
          {preview.invalid.length > 0 && (
            <Text accessibilityRole="alert" style={s.error}>
              {t.invalid}: {preview.invalid.join(", ")}
            </Text>
          )}
          <Button
            active
            wide
            label={t.addAll(preview.input.length)}
            disabled={
              busy || !preview.input.length || preview.invalid.length > 0
            }
            action={() => void addPack(preview.input)}
          />
          <View style={{ gap: 6 }}>
            {preview.entries.map((entry) => (
              <Text key={entry.code} style={s.muted}>
                <Text style={s.strong}>{entry.code}</Text>
                {entry.name ? ` · ${entry.name}` : ""}
                {entry.count > 1 ? ` ×${entry.count}` : ""}
                {" · "}
                {mode === "missing"
                  ? c.needed
                  : entry.fresh
                    ? t.newTag
                    : t.dupTag}
              </Text>
            ))}
          </View>
        </View>
      </View>
    );
  }

  const browse = typed || filter !== "all";
  const empty =
    filter === "missing"
      ? t.noneMissing
      : filter === "duplicates"
        ? t.noneDuplicates
        : t.none;
  return (
    <View style={{ gap: 14 }}>
      {header}
      <View
        accessibilityRole="tablist"
        accessibilityLabel={t.filters}
        style={[s.row, { gap: 8 }]}
      >
        {filters.map((f) => (
          <Chip
            key={f}
            label={t[f]}
            count={found.counts[f]}
            on={f === filter}
            press={() => setFilter(f)}
          />
        ))}
      </View>
      {!browse && quickMatches}
      {!browse ? (
        <View style={[s.card, { gap: 10 }]}>
          {openSimple && (
            <View style={{ alignSelf: "flex-start" }}>
              <Button
                icon="entry"
                label={c.entry}
                action={() => openSimple()}
              />
            </View>
          )}
        </View>
      ) : found.total === 0 ? (
        <View style={s.card}>
          <Text style={s.muted}>{empty}</Text>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          <Text accessibilityLiveRegion="polite" style={s.muted}>
            {t.results(found.total)}
          </Text>
          <View
            style={{
              backgroundColor: paper.bright,
              borderRadius: 12,
              overflow: "hidden",
            }}
          >
            {found.rows.map((st) => {
              const quantity = stock[st.code] ?? 0;
              const state =
                mode === "missing"
                  ? needed.has(st.code)
                    ? "missing"
                    : "owned"
                  : mode === "duplicates" && quantity < 2
                    ? "missing"
                    : stickerState(quantity);
              const stateLabel =
                mode === "duplicates" && quantity < 2
                  ? c.unknown
                  : mode === "missing" && !needed.has(st.code)
                    ? c.unknown
                    : t.state[state] +
                      (state === "duplicate"
                        ? " " + t.copies(quantity - 1)
                        : "");
              return (
                <Row
                  key={st.code}
                  code={displayCode(album, st.code)}
                  rarity={extraVariant(album, st.code)?.rarity}
                  name={name(st)}
                  meta={meta(st)}
                  quantity={quantity}
                  state={stateLabel}
                  tone={state}
                  busy={busy}
                  t={t}
                  adjust={(delta) => void adjust([st.code], delta)}
                  offer={
                    (mode === "missing"
                      ? needed.has(st.code)
                      : mode === "full" && state === "missing") &&
                    offered?.has(st.code)
                      ? findTrade
                      : undefined
                  }
                />
              );
            })}
          </View>
          {found.hidden > 0 && (
            <Button
              label={t.more(Math.min(page, found.hidden))}
              action={() => setLimit(limit + page)}
            />
          )}
        </View>
      )}
    </View>
  );
}

function Chip({
  label,
  count,
  on,
  press,
}: {
  label: string;
  count?: number;
  on: boolean;
  press: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      aria-selected={on}
      accessibilityLabel={count === undefined ? label : `${label} ${count}`}
      onPress={press}
      style={[
        s.pill,
        motion,
        { minHeight: 44, paddingHorizontal: 14, gap: 6 },
        on && { backgroundColor: theme.ctaMid, borderColor: theme.ctaMid },
      ]}
    >
      <Text style={{ color: theme.ink, fontWeight: "700" }}>{label}</Text>
      {count !== undefined && (
        <Text
          style={{
            minWidth: 28,
            textAlign: "center",
            color: on ? theme.onCta : "#d0c2ed",
            fontWeight: "700",
          }}
        >
          {count}
        </Text>
      )}
    </Pressable>
  );
}

const tones = {
  missing: { bg: paper.dim, ink: paper.muted },
  owned: { bg: paper.mintBg, ink: paper.mintInk },
  duplicate: { bg: paper.coralBg, ink: paper.coralInk },
};

function Row({
  code,
  rarity,
  name,
  meta,
  quantity,
  state,
  tone,
  busy,
  t,
  adjust,
  offer,
}: {
  code: string;
  rarity?: "rare" | "superRare";
  name: string;
  meta: string;
  quantity: number;
  state: string;
  tone: keyof typeof tones;
  busy: boolean;
  t: (typeof searchCopy)[Language];
  adjust: (delta: 1 | -1) => void;
  offer?: () => void;
}) {
  const colors = tones[tone];
  const extra = rarity ? extraRarity[rarity] : null;
  const step = (delta: 1 | -1) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={delta > 0 ? t.add(code) : t.remove(code)}
      accessibilityState={{ disabled: busy || (delta < 0 && quantity <= 0) }}
      disabled={busy || (delta < 0 && quantity <= 0)}
      onPress={() => adjust(delta)}
      style={({ pressed }) => [
        {
          width: 44,
          height: 44,
          alignItems: "center",
          justifyContent: "center",
          opacity: delta < 0 && quantity <= 0 ? 0.35 : 1,
        },
        pressed && { backgroundColor: paper.dim },
      ]}
    >
      <Text style={{ color: paper.ink, fontSize: 22, fontWeight: "700" }}>
        {delta > 0 ? "+" : "−"}
      </Text>
    </Pressable>
  );
  return (
    <View
      style={{
        borderBottomWidth: 1,
        borderBottomColor: paper.line,
        paddingHorizontal: 12,
        paddingVertical: 10,
        gap: 6,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 12,
        }}
      >
        <View
          style={{
            minWidth: 64,
            paddingHorizontal: 6,
            height: 48,
            borderRadius: 6,
            borderWidth: 1.5,
            borderStyle: tone === "missing" ? "dashed" : "solid",
            borderColor: extra
              ? extra.border
              : tone === "missing"
                ? paper.dash
                : colors.ink,
            borderTopWidth: extra ? 5 : 1.5,
            borderTopColor: extra ? extra.head : undefined,
            backgroundColor: extra
              ? extra.body
              : tone === "missing"
                ? paper.sheet
                : colors.bg,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            style={{
              color: extra ? extra.bodyInk : paper.ink,
              fontWeight: "800",
              fontSize: 14,
            }}
          >
            {code}
          </Text>
        </View>
        <View style={{ flexGrow: 1, flexBasis: 146, gap: 2 }}>
          <Text style={{ color: paper.ink, fontWeight: "600", fontSize: 15 }}>
            {name}
          </Text>
          {!!meta && (
            <Text style={{ color: paper.muted, fontSize: 13 }}>{meta}</Text>
          )}
          <Text
            style={{
              alignSelf: "flex-start",
              color: colors.ink,
              backgroundColor: colors.bg,
              fontSize: 12,
              fontWeight: "700",
              paddingHorizontal: 8,
              paddingVertical: 2,
              borderRadius: 999,
              overflow: "hidden",
            }}
          >
            {state}
          </Text>
        </View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            borderWidth: 1,
            borderColor: paper.line,
            marginLeft: "auto",
            borderRadius: 10,
            backgroundColor: paper.sheet,
          }}
        >
          {step(-1)}
          <Text
            accessibilityLabel={t.quantity(code, quantity)}
            style={{
              minWidth: 20,
              textAlign: "center",
              color: paper.ink,
              fontWeight: "800",
              fontSize: 15,
            }}
          >
            {quantity}
          </Text>
          {step(1)}
        </View>
      </View>
      {offer && (
        <Pressable
          accessibilityRole="link"
          onPress={offer}
          style={{ minHeight: 44, justifyContent: "center", paddingLeft: 76 }}
        >
          <Text style={{ color: paper.orange, fontWeight: "700" }}>
            {t.someoneHas} →
          </Text>
        </Pressable>
      )}
    </View>
  );
}

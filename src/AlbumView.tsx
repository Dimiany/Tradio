import { useAlbumSwipe } from "./useAlbumSwipe";
import { useLayoutEffect, useEffect, useMemo, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  useWindowDimensions,
  Text,
  TextInput,
  View,
  type GestureResponderEvent,
  type PointerEvent,
  type PressableStateCallbackType,
} from "react-native";
import {
  displayCode,
  extraVariant,
  searchScorer,
  summarizeAlbum,
  toonStarGroups,
  type Album,
  type CollectionMode,
  type ExtraVariant,
  type Stock,
  type Sticker,
  type ToonStarGroup,
} from "./domain";
import { ShareListButton } from "./ShareListButton";
import type { Language, Strings } from "./copy";
import { Select } from "./Select";
import { pageIndex } from "./albumPages";
import { albumCopy } from "./albumCopy";
import { simpleCopy } from "./simpleCopy";
import { resolveCode } from "./preview";
import {
  extraRarity,
  paper,
  printShadow,
  radius,
  styles as s,
  theme,
} from "./styles";
import { Perforation, SlotStrip, StickerSlot } from "./paper";
import { Button, Icon } from "./ui";

export type Filter = "all" | "missing" | "duplicates";
type Copy = (typeof albumCopy)[Language];

const tone = { focus: paper.orange };
// The focus ring is for keyboard users. A tap also focuses the tile on the
// web, and the ring then stayed on the last sticker touched.
let keyboard = false;
if (typeof document !== "undefined") {
  document.addEventListener("keydown", () => (keyboard = true), true);
  document.addEventListener("pointerdown", () => (keyboard = false), true);
}
const focusRing = (state: PressableStateCallbackType) =>
  keyboard && (state as { focused?: boolean }).focused
    ? { outlineColor: tone.focus, outlineWidth: 2, outlineStyle: "solid" }
    : null;

function label(sticker: Sticker, a: Copy) {
  if (sticker.name) return sticker.name;
  if (sticker.kind === "badge") return a.badge;
  if (sticker.kind === "team") return a.team;
  return "";
}

export function AlbumView({
  album,
  stock,
  t,
  lang,
  initial,
  page,
  setPage,
  adjust,
  busy,
  mode = "full",
  missingCodes = [],
  openSimple,
  countRest,
}: {
  album: Album;
  stock: Stock;
  t: Strings;
  lang: Language;
  initial: Filter;
  page: number;
  setPage: (page: number) => void;
  adjust: (items: string[], delta: 1 | -1) => Promise<boolean> | void;
  busy: boolean;
  mode?: CollectionMode;
  missingCodes?: readonly string[];
  openSimple?: () => void;
  /** Starts counting everything not recorded as missing. */
  countRest?: () => void;
}) {
  const c = simpleCopy[lang];
  const needed = new Set(missingCodes);
  // "3 copies (2 spares)": the total first, then how many of them are spares.
  const partial = mode !== "full";
  const spareLabel = (code: string) => {
    const n = stock[code] ?? 0;
    return n > 1
      ? `(${albumCopy[lang].spare(n - 1).replace(" ", "\u00a0")})`
      : "";
  };
  const copiesLabel = (code: string) => {
    const n = stock[code] ?? 0;
    if (partial && n < 2 && needed.has(code)) return c.needed;
    if (partial && !n) return c.unknown;
    return n ? albumCopy[lang].copies(n) : albumCopy[lang].missing;
  };
  const stateLabel = (code: string) =>
    [copiesLabel(code), spareLabel(code)].filter(Boolean).join(" ");
  // The spares stand out in red. Dark Extra slots need a light patch for it.
  const stateText = (code: string, dark = false) => (
    <>
      {stock[code] ? "✓ " : ""}
      {copiesLabel(code)}
      {!!spareLabel(code) && (
        <>
          {" "}
          <Text
            style={{
              color: paper.spareInk,
              ...(dark
                ? { backgroundColor: paper.bright, borderRadius: 3 }
                : null),
            }}
          >
            {spareLabel(code)}
          </Text>
        </>
      )}
    </>
  );
  const a = albumCopy[lang];
  const [filter, setFilter] = useState<Filter>(initial);
  const [query, setQuery] = useState("");
  // Stickers changed from a filtered list keep their place until the filter or
  // search changes. Otherwise the next one moves under the finger, and a second
  // tap changes a sticker nobody chose.
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const changeFilter = (next: Filter) => {
    setKept(new Set());
    setFilter(next);
  };
  const changeQuery = (next: string) => {
    setKept(new Set());
    setQuery(next);
  };
  // Layout events can arrive after a different tab was chosen. Measure only
  // in the callbacks and scroll to the current selection after rendering.
  const strip = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [stripWidth, setStripWidth] = useState(0);
  const [positions, setPositions] = useState<Partial<Record<Filter, number>>>(
    {},
  );
  useLayoutEffect(() => {
    if (filter === "duplicates")
      strip.current?.scrollToEnd({ animated: false });
    else
      strip.current?.scrollTo({
        x: Math.max(0, (positions[filter] ?? 0) - 2),
        animated: false,
      });
  }, [filter, query, stripWidth, positions]);
  const viewportWidth = useWindowDimensions().width;
  const compact = viewportWidth < 780;
  const [focused, setFocused] = useState(false);
  const exact = resolveCode(album, query);
  async function addOne() {
    if (busy || !exact) return;
    const ok = await adjust([exact], 1);
    if (ok !== false) setQuery((value) => (value === query ? "" : value));
  }
  const [width, setWidth] = useState(0);
  const scorer = searchScorer(query.trim());
  const q = scorer !== null;
  const browsing = !q && filter === "all";
  const sections = album.sections;
  const current = sections[page];
  const sectionSize = current?.codes.length ?? 0;
  const owned = current?.codes.filter((c) => stock[c]).length ?? 0;
  function jump(index: number) {
    const next = pageIndex(index, sections.length);
    if (next !== page) setPage(next);
  }
  // The bottom row leads to the start of the section, not to its last sticker.
  const top = useRef<React.ComponentRef<typeof View>>(null);
  const fromBottom = useRef(false);
  function jumpFromBottom(index: number) {
    fromBottom.current = pageIndex(index, sections.length) !== page;
    jump(index);
  }
  useLayoutEffect(() => {
    if (!fromBottom.current) return;
    fromBottom.current = false;
    if (Platform.OS === "web")
      (top.current as unknown as HTMLElement | null)?.scrollIntoView({
        block: "start",
      });
  }, [page]);

  useEffect(() => {
    if (!browsing || typeof document === "undefined") return;
    function keydown(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.isComposing
      )
        return;
      if (
        event.target instanceof Element &&
        event.target.closest(
          "input,textarea,select,[contenteditable=true],[role=dialog],[role=menuitem]",
        )
      )
        return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      jump(page + (event.key === "ArrowLeft" ? -1 : 1));
    }
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  });

  const swipe = useAlbumSwipe((step) => {
    if (step) jump(page + step);
  });
  const summary = useMemo(() => summarizeAlbum(album, stock), [album, stock]);
  const totals = {
    owned: summary.owned,
    spares: summary.spareCopies,
    missing: summary.missing,
  };
  const passes = (code: string) => {
    const n = stock[code] ?? 0;
    if (partial && filter === "missing") return n < 2 && needed.has(code);
    return filter === "all" ? true : filter === "missing" ? !n : n > 1;
  };

  const columns = Math.max(width < 340 ? 2 : 3, Math.floor((width + 8) / 124));
  const tileWidth = width ? Math.floor((width + 8) / columns - 8) : 100;

  // Some touches send a second click without another pointer down. Only that
  // echo is dropped: a fresh tap resets at once, and a later click counts, so
  // assistive tools that send clicks alone keep working.
  const touch = useRef<"pending" | number | null>(null);
  function stockPress(code: string, delta: 1 | -1) {
    return {
      onPointerDown: (event: PointerEvent) => {
        touch.current =
          Platform.OS === "web" && event.nativeEvent.pointerType === "touch"
            ? "pending"
            : null;
      },
      onPress: ({ nativeEvent }: GestureResponderEvent) => {
        // Keyboard and assistive clicks have zero detail.
        if (
          touch.current !== null &&
          "detail" in nativeEvent &&
          nativeEvent.detail
        ) {
          const now = Date.now();
          if (touch.current !== "pending" && now - touch.current < 700) return;
          touch.current = now;
        }
        if (busy) return;
        if (filter !== "all") setKept((codes) => new Set(codes).add(code));
        void adjust([code], delta);
      },
    };
  }

  // Web hit testing uses the real box. Keep the 26 px glyph at the same
  // inset, with the entire 44 px target inside its own tile.
  const removeButton = (code: string, shown: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a.removeOne(shown)}
      {...stockPress(code, -1)}
      style={(press) => [
        {
          position: "absolute",
          top: 0,
          right: 0,
          width: 44,
          height: 44,
          paddingTop: 6,
          paddingRight: 6,
          alignItems: "flex-end",
        },
        press.pressed && { opacity: 0.6 },
        focusRing(press) as object,
      ]}
    >
      <View
        style={{
          width: 26,
          height: 26,
          borderRadius: 13,
          backgroundColor: paper.bright,
          borderWidth: 1,
          borderColor: paper.dash,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text
          style={{
            fontSize: 17,
            lineHeight: 19,
            fontWeight: "700",
            color: paper.ink,
          }}
        >
          −
        </Text>
      </View>
    </Pressable>
  );

  const tile = (code: string) => {
    const sticker = album.sticker(code);
    if (!sticker) return null;
    const n = stock[code] ?? 0;
    const shown = displayCode(album, code);
    const variant = extraVariant(album, code);
    const rarityColours = variant ? extraRarity[variant.rarity] : null;
    const name = label(sticker, a);
    const state = stateLabel(code);
    const section = album.sections.find((x) => x.key === sticker.section);
    const team =
      sticker.team && sticker.team !== section?.en ? sticker.team : "";
    return (
      <View key={code} style={{ width: tileWidth }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${shown}${name ? ", " + name : ""}${team ? ", " + team : ""}. ${state}. ${a.addOne}`}
          {...stockPress(code, 1)}
          style={(state) => [
            { flexGrow: 1 },
            state.pressed && { opacity: 0.7 },
            focusRing(state) as object,
          ]}
        >
          <StickerSlot
            state={
              partial && n < 2 && needed.has(code)
                ? "missing"
                : n
                  ? "have"
                  : "missing"
            }
            style={{
              flexGrow: 1,
              minHeight: 104,
              padding: 8,
              paddingRight: n ? 30 : 8,
              gap: 2,
              ...(rarityColours
                ? {
                    borderColor: rarityColours.border,
                    borderTopWidth: 5,
                    borderTopColor: rarityColours.head,
                    backgroundColor: rarityColours.soft,
                  }
                : null),
            }}
          >
            <Text
              style={{
                fontSize: 16,
                fontWeight: "800",
                letterSpacing: 0.2,
                color: rarityColours
                  ? rarityColours.ink
                  : n
                    ? paper.ink
                    : paper.faint,
              }}
            >
              {shown}
            </Text>
            {!!name && (
              <Text
                numberOfLines={2}
                style={{
                  fontSize: 12.5,
                  lineHeight: 16,
                  color: rarityColours
                    ? rarityColours.ink
                    : n
                      ? paper.ink
                      : paper.muted,
                }}
              >
                {name}
              </Text>
            )}
            {!!team && (
              <Text
                numberOfLines={1}
                style={{
                  fontSize: 11.5,
                  lineHeight: 15,
                  color:
                    variant?.rarity === "superRare"
                      ? extraRarity.superRare.muted
                      : paper.muted,
                }}
              >
                {team}
              </Text>
            )}
            <Text
              style={{
                marginTop: "auto",
                fontSize: 12,
                lineHeight: 15,
                fontWeight: "700",
                color: n ? paper.mintInk : paper.faint,
              }}
            >
              {stateText(code, variant?.rarity === "superRare")}
            </Text>
          </StickerSlot>
        </Pressable>
        {n > 0 &&
          !(partial && n < 2 && needed.has(code)) &&
          removeButton(code, shown)}
      </View>
    );
  };

  const grid = (codes: readonly string[]) => (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {codes.map(tile)}
    </View>
  );

  // One collector row per Toon Star: the regular sticker, then its Extra
  // slots in the physical-back colours (Rare orange head/body, Super-Rare
  // silver-grey head over deep indigo-purple), with printed S/SR codes,
  // odds and ownership state as text, not colour alone.
  const variantChip = (group: ToonStarGroup, variant: ExtraVariant) => {
    const n = stock[variant.code] ?? 0;
    const rare = variant.rarity === "rare";
    const rarity = rare ? a.rare : a.superRare;
    const colours = extraRarity[variant.rarity];
    const state = stateLabel(variant.code);
    return (
      <View
        key={variant.code}
        style={{ flexGrow: 1, flexBasis: 120, minWidth: 110 }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${variant.displayCode}, ${group.name}, ${rarity}, ${a.odds(variant.odds)}. ${state}. ${a.addOne}`}
          {...stockPress(variant.code, 1)}
          style={(press) => [
            {
              flexGrow: 1,
              minHeight: 116,
              borderRadius: radius.slot,
              borderWidth: 1.5,
              borderStyle: n ? "solid" : "dashed",
              borderColor: colours.border,
              backgroundColor: colours.body,
              overflow: "hidden",
              gap: 0,
            },
            press.pressed && { opacity: 0.7 },
            focusRing(press) as object,
          ]}
        >
          <View
            style={{
              backgroundColor: colours.head,
              paddingHorizontal: 8,
              paddingVertical: 5,
              paddingRight: n ? 34 : 8,
              minHeight: 58,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              flexWrap: "wrap",
            }}
          >
            <Text
              style={{
                fontSize: 16,
                fontWeight: "800",
                letterSpacing: 0.2,
                color: colours.headInk,
              }}
            >
              {variant.displayCode}
            </Text>
            <Text
              style={{
                fontSize: 11,
                fontWeight: "800",
                color: colours.bodyInk,
                backgroundColor: colours.body,
                borderRadius: 4,
                paddingHorizontal: 5,
                paddingVertical: 1,
                overflow: "hidden",
              }}
            >
              {rarity} · 1/{variant.odds}
            </Text>
          </View>
          <View
            style={{
              flex: 1,
              padding: 8,
              paddingRight: n ? 30 : 8,
              gap: 2,
            }}
          >
            <Text
              style={{
                fontSize: 11.5,
                lineHeight: 15,
                color: rare ? "#ffe3c2" : extraRarity.superRare.muted,
              }}
            >
              {a.odds(variant.odds)}
            </Text>
            <Text
              style={{
                marginTop: "auto",
                fontSize: 12,
                lineHeight: 15,
                fontWeight: "700",
                color: colours.bodyInk,
              }}
            >
              {stateText(variant.code, true)}
            </Text>
          </View>
        </Pressable>
        {n > 0 &&
          !(partial && n < 2 && needed.has(variant.code)) &&
          removeButton(variant.code, variant.displayCode)}
      </View>
    );
  };

  // Only S and SR: the regular Toon Star has its own place in the album.
  const extraRow = (group: ToonStarGroup) => {
    return (
      <View
        key={group.baseCode}
        style={{
          backgroundColor: paper.bright,
          borderWidth: 1,
          borderColor: paper.line,
          borderRadius: radius.card,
          padding: 10,
          gap: 8,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "baseline",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <Text style={{ fontSize: 15, fontWeight: "700", color: paper.ink }}>
            {group.name}
          </Text>
          {!!group.team && (
            <Text style={{ fontSize: 12.5, color: paper.muted }}>
              {group.team}
            </Text>
          )}
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {variantChip(group, group.rare)}
          {variantChip(group, group.superRare)}
        </View>
      </View>
    );
  };

  const extraInfo = (
    <View
      style={{
        backgroundColor: paper.bright,
        borderWidth: 1,
        borderColor: paper.line,
        borderLeftWidth: 4,
        borderLeftColor: paper.orangeBright,
        borderRadius: radius.card,
        padding: 12,
        gap: 4,
      }}
    >
      <Text style={{ fontSize: 15, fontWeight: "800", color: paper.ink }}>
        {a.extraTitle}
      </Text>
      <Text style={{ fontSize: 13.5, lineHeight: 20, color: paper.muted }}>
        {a.extraInfo}
      </Text>
    </View>
  );

  function arrow(step: -1 | 1, go = jump) {
    const disabled = step < 0 ? page === 0 : page === sections.length - 1;
    return (
      <Pressable
        key={step}
        accessibilityRole="button"
        accessibilityLabel={step < 0 ? a.previous : a.next}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => go(page + step)}
        style={(state) => [
          s.button,
          {
            minWidth: 44,
            backgroundColor: paper.bright,
            borderColor: paper.dash,
            opacity: disabled ? 0.35 : state.pressed ? 0.7 : 1,
          },
          focusRing(state) as object,
        ]}
      >
        <Icon name={step < 0 ? "left" : "right"} color={paper.ink} />
      </Pressable>
    );
  }
  const progress = (owned: number, total: number) => (
    <SlotStrip percent={total ? (owned * 100) / total : 0} slots={16} />
  );

  // Search runs across the whole album: number, name, team and section.
  const found = !browsing
    ? album.stickers
        .map((st, index) => {
          if (!passes(st.code) && !kept.has(st.code)) return null;
          if (!scorer) return { st, index, score: 0 };
          if (st.code === exact) return { st, index, score: -1 };
          const section = album.sections.find((x) => x.key === st.section);
          const score = scorer(
            [displayCode(album, st.code), st.code.replace(/\s/g, "")],
            [st.name, st.team, section?.en ?? "", section?.el ?? ""],
          );
          return score === null ? null : { st, index, score };
        })
        .filter((row) => row !== null)
        .sort((a, b) => a.score - b.score || a.index - b.index)
        .map((row) => row.st)
    : [];
  const matching = found.filter((st) => passes(st.code)).length;

  // Counts keep the base + Extra split visible: never a bare total, and
  // Missing shows base and Extra separately so it agrees with the home stats.
  const countLabel = (base: number, extra: number) =>
    summary.extra.total ? `${base} + ${extra} ${t.extraTag}` : `${base}`;
  const filters: [Filter, string, string][] = partial
    ? [
        ["all", t.all, countLabel(summary.base.total, summary.extra.total)],
        ...(mode === "missing" || missingCodes.length
          ? ([["missing", t.missing, `${missingCodes.length}`]] as [
              Filter,
              string,
              string,
            ][])
          : []),
        ...(mode === "duplicates" || totals.spares
          ? ([["duplicates", t.myDuplicates, `${totals.spares}`]] as [
              Filter,
              string,
              string,
            ][])
          : []),
      ]
    : [
        ["all", t.all, countLabel(summary.base.total, summary.extra.total)],
        [
          "missing",
          t.missing,
          countLabel(summary.base.missing, summary.extra.missing),
        ],
        ["duplicates", t.myDuplicates, `${totals.spares}`],
      ];

  const sectionPicker = (go = jump) => (
    <Select
      label={a.sections}
      tone="paper"
      value={String(page)}
      onChange={(value) => go(Number(value))}
      options={sections.map((section, i) => ({
        label: `${i + 1} · ${section[lang]}`,
        value: String(i),
      }))}
    />
  );
  const sectionNavigation = (bottom = false) => (
    <View style={[s.row, { flexWrap: "nowrap" }]}>
      {arrow(-1, bottom ? jumpFromBottom : jump)}
      <View style={{ flex: 1, gap: 8 }}>
        <Text
          accessibilityLiveRegion={bottom ? "none" : "polite"}
          style={{
            textAlign: "center",
            color: paper.ink,
            fontSize: 15,
            fontWeight: "700",
          }}
        >
          {a.position(page + 1, sections.length)} · {owned}/{sectionSize}
        </Text>
        <View style={{ flexDirection: "row" }}>
          {progress(owned, sectionSize)}
        </View>
      </View>
      {arrow(1, bottom ? jumpFromBottom : jump)}
    </View>
  );

  const sheet = {
    backgroundColor: paper.sheet,
    borderRadius: radius.sheet,
    borderWidth: 1,
    borderColor: paper.line,
    padding: compact ? 12 : 16,
    gap: 12,
    ...printShadow,
  } as const;
  return (
    <View
      style={{ gap: compact ? 8 : 14 }}
      onLayout={(e) =>
        setWidth(e.nativeEvent.layout.width - (compact ? 26 : 34))
      }
    >
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TextInput
          accessibilityLabel={a.search}
          placeholder={a.search}
          placeholderTextColor={theme.muted}
          style={[
            s.field,
            { flex: 1, minWidth: 0 },
            focused && {
              outlineColor: tone.focus,
              outlineWidth: 2,
              outlineStyle: "solid",
            },
          ]}
          value={query}
          onChangeText={changeQuery}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoCorrect={false}
          autoCapitalize="none"
          // React Native Web still uses blurOnSubmit for single-line inputs.
          {...(Platform.OS === "web"
            ? { blurOnSubmit: false }
            : { submitBehavior: "submit" as const })}
          onSubmitEditing={() => void addOne()}
        />
        <Button
          active
          cta
          label="+1"
          disabled={busy || !exact}
          action={() => void addOne()}
        />
      </View>
      {!exact && /[,;]|\d\s*-\s*\d/.test(query) && (
        <Text style={s.muted}>{a.bulk}</Text>
      )}
      {openSimple && (
        <View style={{ alignSelf: "flex-start" }}>
          <Button icon="entry" label={c.entry} action={openSimple} />
        </View>
      )}
      {partial && countRest && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={[s.muted, { flex: 1 }]}>{c.partial}</Text>
          <Button label={c.countRest} disabled={busy} action={countRest} />
        </View>
      )}
      {/* Index tabs on the album sheet: the open tab is paper, the rest navy. */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          gap: 6,
          marginBottom: -(compact ? 8 : 14) - 1,
          paddingHorizontal: 10,
          zIndex: 1,
        }}
      >
        {!!q && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={a.clearSearch + " " + query.trim()}
            onPress={() => changeQuery("")}
            style={(state) => [
              s.pill,
              {
                maxWidth: "42%",
                minHeight: 44,
                marginBottom: 4,
                backgroundColor: theme.orangeSoft,
                borderColor: theme.orange,
              },
              focusRing(state) as object,
            ]}
          >
            <Icon name="search" size={16} color={theme.orange} />
            <Text numberOfLines={1} style={[s.strong, { flexShrink: 1 }]}>
              {query.trim()}
            </Text>
            <Text style={s.strong}>✕</Text>
          </Pressable>
        )}
        <ScrollView
          horizontal
          ref={strip}
          onLayout={(e) => setStripWidth(e.nativeEvent.layout.width)}
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 4, paddingTop: 2 }}
          accessibilityRole="tablist"
        >
          {filters.map(([f, name, n]) => {
            const on = filter === f;
            return (
              <Pressable
                key={f}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                aria-selected={on}
                accessibilityLabel={`${name} ${n}`}
                onLayout={(e) => {
                  const { x } = e.nativeEvent.layout;
                  setPositions((prev) =>
                    prev[f] === x ? prev : { ...prev, [f]: x },
                  );
                }}
                onPress={() => changeFilter(f)}
                style={(state) => [
                  {
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    minHeight: 44,
                    paddingHorizontal: 13,
                    borderTopLeftRadius: 9,
                    borderTopRightRadius: 9,
                    borderWidth: 1,
                    borderBottomWidth: 0,
                    borderColor: on ? paper.line : theme.line,
                    borderTopWidth: on ? 3 : 1,
                    borderTopColor: on ? paper.orangeBright : theme.line,
                    backgroundColor: on ? paper.sheet : theme.surfaceStrong,
                  },
                  focusRing(state) as object,
                ]}
              >
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: on ? "800" : "600",
                    color: on ? paper.ink : theme.ink,
                  }}
                >
                  {name}
                </Text>
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "700",
                    color: on ? paper.orange : theme.muted,
                  }}
                >
                  {n}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      {!browsing ? (
        <View style={sheet}>
          <Perforation count={compact ? 18 : 34} />
          {filter === "missing" && found.length > 0 && (
            <Text style={{ color: paper.muted, fontSize: 14, lineHeight: 21 }}>
              {a.found}
            </Text>
          )}
          <Text
            accessibilityLiveRegion="polite"
            style={{ color: paper.muted, fontSize: 14, lineHeight: 21 }}
          >
            {matching
              ? a.results(matching)
              : a.noMatch(a.empty[filter], query.trim())}
          </Text>
          {(() => {
            const groups = toonStarGroups(album);
            const byBase = new Map(groups.map((g) => [g.baseCode, g]));
            const tiles: string[] = [];
            const extras: string[] = [];
            const rows = new Set<ToonStarGroup>();
            // A regular Toon Star is stuck in like any other sticker, so it
            // keeps its place. Only S and SR are Extra.
            for (const st of found) {
              const variant = extraVariant(album, st.code);
              const group = variant && byBase.get(variant.baseCode);
              if (!variant) tiles.push(st.code);
              else if (group && filter === "all") rows.add(group);
              else extras.push(st.code);
            }
            return (
              <View style={{ gap: 8 }}>
                {tiles.length ? grid(tiles) : null}
                {rows.size || extras.length ? extraInfo : null}
                {extras.length ? grid(extras) : null}
                {[...rows].map(extraRow)}
              </View>
            );
          })()}
          {!!q && !found.length && (
            <Button label={a.clear} action={() => changeQuery("")} />
          )}
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {current && (
            <View style={sheet}>
              <Perforation count={compact ? 18 : 34} />
              {!compact && totals.owned === 0 && filter === "all" && (
                <Text style={{ color: paper.muted, fontSize: 14 }}>
                  {a.tip}
                </Text>
              )}
              <View ref={top}>{sectionPicker()}</View>
              <View style={{ gap: 12 }} {...swipe}>
                {sectionNavigation()}
                {current.key === "extra" && toonStarGroups(album).length ? (
                  <View style={{ gap: 8 }}>
                    {extraInfo}
                    {toonStarGroups(album).map(extraRow)}
                  </View>
                ) : (
                  grid(current.codes)
                )}
              </View>
              {sectionPicker(jumpFromBottom)}
              {sectionNavigation(true)}
            </View>
          )}
        </View>
      )}
      <ShareListButton
        album={album}
        stock={stock}
        lang={lang}
        t={t}
        mode={mode}
        missingCodes={missingCodes}
      />
    </View>
  );
}

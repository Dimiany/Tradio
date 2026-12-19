import { useLayoutEffect, useEffect, useMemo, useRef, useState } from "react";
import {
  type GestureResponderEvent,
  Platform,
  Pressable,
  ScrollView,
  useWindowDimensions,
  Text,
  TextInput,
  View,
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
import { pageIndex, swipeStep } from "./albumPages";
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

export type Filter = "all" | "owned" | "duplicates" | "missing";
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
  openSimple?: (initial?: CollectionMode) => void;
}) {
  const c = simpleCopy[lang];
  const needed = new Set(missingCodes);
  const stateLabel = (code: string) => {
    const n = stock[code] ?? 0;
    if (mode === "duplicates")
      return n > 1
        ? `${c.duplicates} · ${albumCopy[lang].spare(n - 1)}`
        : c.unknown;
    if (mode === "missing") return needed.has(code) ? c.needed : c.unknown;
    return n ? albumCopy[lang].copies(n) : albumCopy[lang].missing;
  };
  const a = albumCopy[lang];
  const [filter, setFilter] = useState<Filter>(initial);
  const [query, setQuery] = useState("");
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
  const owned = current?.codes.filter((c) => stock[c]).length ?? 0;
  function jump(index: number) {
    const next = pageIndex(index, sections.length);
    if (next !== page) setPage(next);
  }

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

  // Claim horizontal gestures before a sticker can register a tap.
  const start = useRef<{ x: number; y: number } | null>(null);
  function distance(event: GestureResponderEvent) {
    const point = event.nativeEvent.changedTouches[0];
    if (!point || !start.current) return { dx: 0, dy: 0 };
    return {
      dx: point.pageX - start.current.x,
      dy: point.pageY - start.current.y,
    };
  }
  const swipe = {
    onStartShouldSetResponderCapture(event: GestureResponderEvent) {
      const touch = event.nativeEvent.touches[0];
      start.current =
        touch && event.nativeEvent.touches.length === 1
          ? { x: touch.pageX, y: touch.pageY }
          : null;
      return false;
    },
    onMoveShouldSetResponderCapture(event: GestureResponderEvent) {
      const { dx, dy } = distance(event);
      return Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.5;
    },
    onResponderRelease(event: GestureResponderEvent) {
      const { dx, dy } = distance(event);
      start.current = null;
      jump(page + swipeStep(dx, dy));
    },
    onResponderTerminate() {
      start.current = null;
    },
  };
  const summary = useMemo(() => summarizeAlbum(album, stock), [album, stock]);
  const totals = {
    owned: summary.owned,
    spares: summary.spareCopies,
    doubles: summary.duplicateCodes,
    missing: summary.missing,
  };
  const passes = (code: string) => {
    const n = stock[code] ?? 0;
    if (mode === "duplicates")
      return filter === "duplicates" ? n > 1 : filter === "all";
    if (mode === "missing")
      return filter === "missing" ? needed.has(code) : filter === "all";
    return filter === "all"
      ? true
      : filter === "owned"
        ? n > 0
        : filter === "missing"
          ? !n
          : n > 1;
  };

  const columns = Math.max(width < 340 ? 2 : 3, Math.floor((width + 8) / 124));
  const tileWidth = width ? Math.floor((width + 8) / columns - 8) : 100;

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
          onPress={() => {
            if (!busy) void adjust([code], 1);
          }}
          style={(state) => [
            state.pressed && { opacity: 0.7 },
            focusRing(state) as object,
          ]}
        >
          <StickerSlot
            state={
              mode === "missing"
                ? needed.has(code)
                  ? "missing"
                  : "have"
                : n > 1
                  ? "spare"
                  : n && mode === "full"
                    ? "have"
                    : "missing"
            }
            spare={n > 1 ? n - 1 : 0}
            style={{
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
              {n ? "✓ " : ""}
              {state}
            </Text>
            {n > 1 && (
              <Text
                style={{
                  fontSize: 12,
                  lineHeight: 15,
                  fontWeight: "700",
                  color: paper.coralInk,
                }}
              >
                {a.spare(n - 1)}
              </Text>
            )}
          </StickerSlot>
        </Pressable>
        {(mode === "missing"
          ? needed.has(code)
          : n > (mode === "duplicates" ? 1 : 0)) && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={a.removeOne(shown)}
            hitSlop={10}
            onPress={() => {
              if (!busy) void adjust([code], -1);
            }}
            style={(state) => [
              {
                position: "absolute",
                top: 6,
                right: 6,
                width: 26,
                height: 26,
                borderRadius: 13,
                backgroundColor: paper.bright,
                borderWidth: 1,
                borderColor: paper.dash,
                alignItems: "center",
                justifyContent: "center",
              },
              state.pressed && { opacity: 0.6 },
              focusRing(state) as object,
            ]}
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
          </Pressable>
        )}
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
        style={{ flexGrow: 1, flexBasis: 140, minWidth: 128 }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${variant.displayCode}, ${group.name}, ${rarity}, ${a.odds(variant.odds)}. ${state}. ${a.addOne}`}
          onPress={() => {
            if (!busy) void adjust([variant.code], 1);
          }}
          style={(press) => [
            {
              minHeight: 84,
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
              {n ? "✓ " : ""}
              {state}
              {n > 1 ? ` · ${a.spare(n - 1)}` : ""}
            </Text>
          </View>
        </Pressable>
        {(mode === "missing"
          ? needed.has(variant.code)
          : n > (mode === "duplicates" ? 1 : 0)) && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={a.removeOne(variant.displayCode)}
            hitSlop={10}
            onPress={() => {
              if (!busy) void adjust([variant.code], -1);
            }}
            style={(press) => [
              {
                position: "absolute",
                top: 6,
                right: 6,
                width: 26,
                height: 26,
                borderRadius: 13,
                backgroundColor: paper.bright,
                borderWidth: 1,
                borderColor: paper.dash,
                alignItems: "center",
                justifyContent: "center",
              },
              press.pressed && { opacity: 0.6 },
              focusRing(press) as object,
            ]}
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
          </Pressable>
        )}
      </View>
    );
  };

  const extraRow = (group: ToonStarGroup) => {
    const n = stock[group.baseCode] ?? 0;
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${group.baseCode}, ${group.name}${group.team ? ", " + group.team : ""}, ${a.baseSticker}. ${stateLabel(group.baseCode)}. ${a.addOne}`}
          onPress={() => {
            if (!busy) void adjust([group.baseCode], 1);
          }}
          style={(press) => [
            {
              flexDirection: "row",
              alignItems: "baseline",
              gap: 8,
              flexWrap: "wrap",
              minHeight: 44,
            },
            press.pressed && { opacity: 0.7 },
            focusRing(press) as object,
          ]}
        >
          <Text style={{ fontSize: 18, fontWeight: "800", color: paper.ink }}>
            {group.baseCode}
          </Text>
          <Text style={{ fontSize: 15, fontWeight: "700", color: paper.ink }}>
            {group.name}
          </Text>
          {!!group.team && (
            <Text style={{ fontSize: 12.5, color: paper.muted }}>
              {group.team}
            </Text>
          )}
          <Text
            style={{
              marginLeft: "auto",
              fontSize: 12,
              fontWeight: "700",
              color: n ? paper.mintInk : paper.faint,
            }}
          >
            {mode === "full" && n ? `✓ ${a.have}` : stateLabel(group.baseCode)}
            {n > 1 ? ` · ${a.spare(n - 1)}` : ""}
          </Text>
        </Pressable>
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

  function arrow(step: -1 | 1) {
    const disabled = step < 0 ? page === 0 : page === sections.length - 1;
    return (
      <Pressable
        key={step}
        accessibilityRole="button"
        accessibilityLabel={step < 0 ? a.previous : a.next}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => jump(page + step)}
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
          if (!passes(st.code)) return null;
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

  // Counts keep the base + Extra split visible: never a bare total, and
  // Missing shows base and Extra separately so it agrees with the home stats.
  const countLabel = (base: number, extra: number) =>
    summary.extra.total ? `${base} + ${extra} ${t.extraTag}` : `${base}`;
  const filters: [Filter, string, string][] =
    mode === "duplicates"
      ? [
          ["all", t.all, countLabel(summary.base.total, summary.extra.total)],
          ["duplicates", t.duplicates, `${totals.doubles}`],
        ]
      : mode === "missing"
        ? [
            ["all", t.all, countLabel(summary.base.total, summary.extra.total)],
            ["missing", t.missing, `${missingCodes.length}`],
          ]
        : [
            ["all", t.all, countLabel(summary.base.total, summary.extra.total)],
            [
              "owned",
              t.owned,
              countLabel(summary.base.owned, summary.extra.owned),
            ],
            [
              "missing",
              t.missing,
              countLabel(summary.base.missing, summary.extra.missing),
            ],
            ["duplicates", t.duplicates, `${totals.doubles}`],
          ];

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
          onChangeText={setQuery}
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
      <View style={[s.row, { gap: 8 }]}>
        <ShareListButton
          album={album}
          stock={stock}
          lang={lang}
          t={t}
          mode={mode}
          missingCodes={missingCodes}
        />
        {openSimple && viewportWidth >= 520 && (
          <Button
            icon="duplicates"
            hint={mode === "full" ? c.duplicates : c.edit}
            label={
              viewportWidth >= 520
                ? mode === "full"
                  ? c.duplicates
                  : c.edit
                : lang === "el"
                  ? "Διπλά"
                  : "Duplicates"
            }
            action={() => openSimple()}
          />
        )}
      </View>
      {mode !== "full" && (
        <View style={{ gap: 8 }}>
          <Text accessibilityLiveRegion="polite" style={s.muted}>
            {mode === "duplicates" ? c.duplicatesHelp : c.missingHelp}
          </Text>
          {openSimple && (
            <View style={[s.row, { gap: 8 }]}>
              <Button label={c.edit} action={() => openSimple()} />
              <Button label={c.switchFull} action={() => openSimple("full")} />
            </View>
          )}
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
            onPress={() => setQuery("")}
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
                onPress={() => setFilter(f)}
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
          <Text
            accessibilityLiveRegion="polite"
            style={{ color: paper.muted, fontSize: 14, lineHeight: 21 }}
          >
            {found.length
              ? a.results(found.length)
              : a.noMatch(a.empty[filter], query.trim())}
          </Text>
          {(() => {
            const groups = toonStarGroups(album);
            const byBase = new Map(groups.map((g) => [g.baseCode, g]));
            const seen = new Set<string>();
            const tiles: string[] = [];
            const rows: ToonStarGroup[] = [];
            for (const st of found) {
              const base =
                extraVariant(album, st.code)?.baseCode ??
                (byBase.has(st.code) ? st.code : null);
              if (base && byBase.has(base)) {
                if (!seen.has(base)) {
                  seen.add(base);
                  rows.push(byBase.get(base) as ToonStarGroup);
                }
              } else tiles.push(st.code);
            }
            return (
              <View style={{ gap: 8 }}>
                {rows.length ? extraInfo : null}
                {rows.map(extraRow)}
                {tiles.length ? grid(tiles) : null}
              </View>
            );
          })()}
          {!!q && !found.length && (
            <Button label={a.clear} action={() => setQuery("")} />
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
              <Select
                label={a.sections}
                tone="paper"
                value={String(page)}
                onChange={(value) => jump(Number(value))}
                options={sections.map((section, i) => ({
                  label: `${i + 1} · ${section[lang]}`,
                  value: String(i),
                }))}
              />
              <View style={{ gap: 12 }} {...swipe}>
                <View style={[s.row, { flexWrap: "nowrap" }]}>
                  {arrow(-1)}
                  <View style={{ flex: 1, gap: 8 }}>
                    <Text
                      accessibilityLiveRegion="polite"
                      style={{
                        textAlign: "center",
                        color: paper.ink,
                        fontSize: 15,
                        fontWeight: "700",
                      }}
                    >
                      {a.position(page + 1, sections.length)} · {owned}/
                      {current.codes.length}
                    </Text>
                    <View style={{ flexDirection: "row" }}>
                      {progress(owned, current.codes.length)}
                    </View>
                  </View>
                  {arrow(1)}
                </View>
                {current.key === "extra" && toonStarGroups(album).length ? (
                  <View style={{ gap: 8 }}>
                    {extraInfo}
                    {toonStarGroups(album).map(extraRow)}
                  </View>
                ) : (
                  grid(current.codes)
                )}
              </View>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

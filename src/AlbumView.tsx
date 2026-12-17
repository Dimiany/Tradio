import { useMemo, useState } from "react";
import {
  Pressable,
  Text,
  TextInput,
  View,
  type PressableStateCallbackType,
} from "react-native";
import type { Album, Section, Stock, Sticker } from "./domain";
import type { Language, Strings } from "./copy";
import { albumCopy } from "./albumCopy";
import { parseCodes } from "./preview";
import { styles as s, theme } from "./styles";
import { Button, Icon } from "./ui";

export type Filter = "all" | "owned" | "duplicates" | "missing";
type Copy = (typeof albumCopy)[Language];

const tone = {
  haveBg: "#e8f6ef",
  haveEdge: "#9ed3bd",
  spare: "#a3341c",
  focus: "#3b5bdb",
};
const chunk = 60;
const searchCap = 120;
const fold = (v: string) =>
  v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const focusRing = (state: PressableStateCallbackType) =>
  (state as { focused?: boolean }).focused
    ? { outlineColor: tone.focus, outlineWidth: 2, outlineStyle: "solid" }
    : null;

// Stickers outside a named section form an unnamed group, keyed by position.
const keyOf = (section: Section, index: number) => section.key || "_" + index;

function label(sticker: Sticker, a: Copy) {
  if (sticker.name) return sticker.name;
  if (sticker.kind === "badge") return a.badge;
  if (sticker.kind === "team") return a.team;
  return "";
}

/** Read-only face shared with the public example, without edit controls. */
export function StickerFace({
  code,
  n,
  lang,
  name,
  team,
  preview = false,
}: {
  code: string;
  n: number;
  lang: Language;
  name?: string;
  team?: string;
  preview?: boolean;
}) {
  const a = albumCopy[lang];
  const state = n > 1 ? a.spare(n - 1) : n ? a.have : a.missing;
  const palette = theme.welcome;
  const have = preview ? palette.have : tone.haveBg;
  const edge = preview ? palette.haveEdge : tone.haveEdge;
  const spare = preview ? palette.brand : tone.spare;
  const collected = preview ? palette.success : theme.limeInk;
  const shadeSpare = preview && n > 1;
  const padding = preview ? 10 : 8;
  return (
    <View
      style={{
        flexGrow: 1,
        minHeight: preview ? 68 : 96,
        borderRadius: 10,
        borderWidth: 1,
        padding,
        paddingRight: n && !preview ? 30 : padding,
        gap: 2,
        backgroundColor: shadeSpare ? palette.soft : n ? have : "white",
        borderColor: shadeSpare ? palette.soft : n ? edge : theme.brandLine,
        borderStyle: n ? "solid" : "dashed",
      }}
    >
      <Text
        style={{
          fontSize: preview ? 18 : 15,
          fontWeight: "800",
          color: theme.ink,
        }}
      >
        {code}
      </Text>
      {!!name && (
        <Text
          numberOfLines={2}
          style={{ fontSize: 12.5, lineHeight: 16, color: theme.ink }}
        >
          {name}
        </Text>
      )}
      {!!team && (
        <Text
          numberOfLines={1}
          style={{ fontSize: 11.5, lineHeight: 15, color: theme.muted }}
        >
          {team}
        </Text>
      )}
      <Text
        style={{
          marginTop: "auto",
          fontSize: 12,
          fontWeight: "700",
          color: n > 1 ? spare : n ? collected : theme.muted,
        }}
      >
        {n === 1 ? "✓ " : ""}
        {state}
      </Text>
    </View>
  );
}

export function SectionProgress({
  owned,
  total,
  color = theme.limeInk,
}: {
  owned: number;
  total: number;
  color?: string;
}) {
  return (
    <View
      style={{
        height: 6,
        borderRadius: 3,
        backgroundColor: theme.line,
        overflow: "hidden",
        flex: 1,
        minWidth: 32,
      }}
    >
      <View
        style={{
          width: `${total ? (owned * 100) / total : 0}%`,
          height: "100%",
          backgroundColor: color,
        }}
      />
    </View>
  );
}

export function AlbumView({
  album,
  stock,
  t,
  lang,
  initial,
  adjust,
  undo,
  busy,
}: {
  album: Album;
  stock: Stock;
  t: Strings;
  lang: Language;
  initial: Filter;
  adjust: (items: string[], delta: 1 | -1) => Promise<boolean> | void;
  undo?: (() => void) | undefined;
  busy: boolean;
}) {
  const a = albumCopy[lang];
  const [filter, setFilter] = useState<Filter>(initial);
  const [query, setQuery] = useState("");
  const [quick, setQuick] = useState("");
  const [width, setWidth] = useState(0);
  const [limits, setLimits] = useState<Record<string, number>>({});
  const [open, setOpen] = useState<string | null>(() => {
    const i = album.sections.findIndex((x) => x.codes.some((c) => !stock[c]));
    const section = album.sections[Math.max(0, i)];
    return section ? keyOf(section, Math.max(0, i)) : null;
  });

  const totals = useMemo(() => {
    let owned = 0,
      spares = 0,
      doubles = 0;
    for (const code of album.codes) {
      const n = stock[code] ?? 0;
      if (n) owned++;
      if (n > 1) (doubles++, (spares += n - 1));
    }
    return { owned, spares, doubles, missing: album.codes.length - owned };
  }, [album, stock]);
  const passes = (code: string) => {
    const n = stock[code] ?? 0;
    return filter === "all"
      ? true
      : filter === "owned"
        ? n > 0
        : filter === "missing"
          ? !n
          : n > 1;
  };

  const columns = Math.max(3, Math.floor((width + 8) / 124));
  const tileWidth = width ? Math.floor((width + 8) / columns - 8) : 100;

  const tile = (code: string) => {
    const sticker = album.sticker(code);
    if (!sticker) return null;
    const n = stock[code] ?? 0;
    const name = label(sticker, a);
    const section = album.sections.find((x) => x.key === sticker.section);
    const team =
      sticker.team && sticker.team !== section?.en ? sticker.team : "";
    return (
      <View key={code} style={{ width: tileWidth }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${code}${name ? ", " + name : ""}${team ? ", " + team : ""}. ${n ? a.copies(n) : a.missing}. ${a.addOne}`}
          onPress={() => {
            if (!busy) void adjust([code], 1);
          }}
          style={(state) => [
            { flexGrow: 1, borderRadius: 10 },
            state.pressed && { opacity: 0.7 },
            focusRing(state) as object,
          ]}
        >
          <StickerFace code={code} n={n} name={name} team={team} lang={lang} />
        </Pressable>
        {n > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={a.removeOne(code)}
            hitSlop={8}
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
                backgroundColor: "white",
                borderWidth: 1,
                borderColor: tone.haveEdge,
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
                color: theme.ink,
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

  const sectionBlock = (section: Section, index: number) => {
    const shown = section.codes.filter(passes);
    if (!shown.length) return null;
    const owned = section.codes.filter((c) => stock[c]).length;
    const total = section.codes.length;
    const key = keyOf(section, index);
    // "Have" and "Duplicates" are short lists: show every match at once.
    const isOpen =
      open === key ||
      album.sections.length === 1 ||
      filter === "owned" ||
      filter === "duplicates";
    const limit = limits[key] ?? chunk;
    return (
      <View
        key={key}
        style={{
          backgroundColor: "white",
          borderWidth: 1,
          borderColor: theme.line,
          borderRadius: 14,
          overflow: "hidden",
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: isOpen }}
          accessibilityLabel={`${section[lang]}, ${owned} / ${total}. ${isOpen ? a.close : a.open}`}
          onPress={() => setOpen(isOpen ? null : key)}
          style={(state) => [
            {
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              paddingHorizontal: 14,
              paddingVertical: 12,
              minHeight: 52,
            },
            state.pressed && { backgroundColor: theme.bg },
            focusRing(state) as object,
          ]}
        >
          {/^[A-Z]{3}$/.test(section.key) && (
            <Text
              style={{
                fontSize: 11,
                fontWeight: "800",
                color: theme.muted,
                letterSpacing: 0.6,
                width: 34,
              }}
            >
              {section.key}
            </Text>
          )}
          <Text
            numberOfLines={1}
            style={[s.strong, { flexShrink: 1, flexGrow: 1 }]}
          >
            {section[lang]}
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              width: width < 460 ? 100 : 160,
              marginRight: 4,
            }}
          >
            <SectionProgress owned={owned} total={total} />
            <Text
              style={{
                fontSize: 13,
                fontWeight: "700",
                color: owned === total ? theme.limeInk : theme.ink,
                minWidth: 40,
                textAlign: "right",
              }}
            >
              {owned === total ? a.complete : `${owned}/${total}`}
            </Text>
          </View>
          <Icon name={isOpen ? "down" : "right"} color={theme.muted} />
        </Pressable>
        {isOpen && (
          <View style={{ padding: 12, paddingTop: 2, gap: 12 }}>
            {grid(shown.slice(0, limit))}
            {shown.length > limit && (
              <Button
                label={a.more(Math.min(chunk, shown.length - limit))}
                action={() => setLimits({ ...limits, [key]: limit + chunk })}
              />
            )}
          </View>
        )}
      </View>
    );
  };

  // Search runs across the whole album: number, name, team and section.
  const q = fold(query.trim());
  const found = q
    ? album.stickers.filter((st) => {
        if (!passes(st.code)) return false;
        const section = album.sections.find((x) => x.key === st.section);
        return [
          st.code,
          st.code.replace(/\s/g, ""),
          st.name,
          st.team,
          section?.en ?? "",
          section?.el ?? "",
        ].some((v) => fold(v).includes(q));
      })
    : [];

  const parsed = parseCodes(album, quick);
  const need: Record<string, number> = {};
  for (const c of parsed.codes) need[c] = (need[c] ?? 0) + 1;
  const removable =
    parsed.codes.length > 0 &&
    Object.entries(need).every(([c, k]) => (stock[c] ?? 0) >= k);

  const filters: [Filter, string, number][] = [
    ["all", t.all, album.codes.length],
    ["owned", t.owned, totals.owned],
    ["missing", t.missing, totals.missing],
    ["duplicates", t.duplicates, totals.doubles],
  ];

  return (
    <View
      style={{ gap: 14 }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width - 26)}
    >
      <View
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}
        accessibilityRole="tablist"
      >
        {filters.map(([f, name, n]) => (
          <Pressable
            key={f}
            accessibilityRole="tab"
            accessibilityState={{ selected: filter === f }}
            accessibilityLabel={`${name} ${n}`}
            onPress={() => setFilter(f)}
            style={(state) => [
              {
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                minHeight: 40,
                paddingHorizontal: 12,
                borderRadius: 20,
                borderWidth: 1,
                borderColor: filter === f ? theme.ink : theme.line,
                backgroundColor: filter === f ? theme.ink : "white",
              },
              focusRing(state) as object,
            ]}
          >
            <Text
              style={{
                fontSize: 14,
                fontWeight: "600",
                color: filter === f ? "white" : theme.ink,
              }}
            >
              {name}
            </Text>
            <Text
              style={{
                fontSize: 13,
                color: filter === f ? theme.onDark : theme.muted,
              }}
            >
              {n}
            </Text>
          </Pressable>
        ))}
        {undo && (
          <View style={{ marginLeft: "auto" }}>
            <Button disabled={busy} label={"↶  " + t.undo} action={undo} />
          </View>
        )}
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        <View style={{ flexGrow: 1, flexBasis: 260 }}>
          <TextInput
            accessibilityLabel={a.search}
            placeholder={a.search}
            placeholderTextColor={theme.muted}
            style={s.field}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
          />
        </View>
        <View
          style={{
            flexGrow: 1,
            flexBasis: 260,
            flexDirection: "row",
            gap: 8,
          }}
        >
          <TextInput
            accessibilityLabel={a.quick}
            placeholder={a.quick + " · " + a.quickHint}
            placeholderTextColor={theme.muted}
            style={[s.field, { flex: 1 }]}
            value={quick}
            onChangeText={setQuick}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={2000}
            onSubmitEditing={() => {
              if (!busy && parsed.codes.length && !parsed.invalid.length)
                void Promise.resolve(adjust(parsed.codes, 1)).then(
                  (ok) => ok !== false && setQuick(""),
                );
            }}
          />
        </View>
      </View>
      {quick.trim() !== "" && (
        <View style={[s.row, { gap: 8 }]}>
          {parsed.invalid.length > 0 && (
            <Text accessibilityRole="alert" style={s.error}>
              {a.unknown}: {parsed.invalid.join(", ")}
            </Text>
          )}
          <Button
            active
            label={a.quickAdd(parsed.codes.length)}
            disabled={busy || !parsed.codes.length || !!parsed.invalid.length}
            action={() =>
              void Promise.resolve(adjust(parsed.codes, 1)).then(
                (ok) => ok !== false && setQuick(""),
              )
            }
          />
          <Button
            label={a.quickRemove}
            disabled={busy || !removable || !!parsed.invalid.length}
            action={() =>
              void Promise.resolve(adjust(parsed.codes, -1)).then(
                (ok) => ok !== false && setQuick(""),
              )
            }
          />
        </View>
      )}

      {q ? (
        <View style={{ gap: 10 }}>
          <Text accessibilityLiveRegion="polite" style={s.muted}>
            {found.length ? a.results(found.length) : a.none}
            {found.length > searchCap ? " · " + a.capped(searchCap) : ""}
          </Text>
          {grid(found.slice(0, searchCap).map((st) => st.code))}
          {!!query && <Button label={a.clear} action={() => setQuery("")} />}
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {totals.owned === 0 && filter === "all" && (
            <Text style={s.muted}>{a.tip}</Text>
          )}
          {album.sections.map(sectionBlock)}
          {!album.sections.some((x) => x.codes.some(passes)) && (
            <Text style={s.muted}>{a.none}</Text>
          )}
        </View>
      )}
    </View>
  );
}

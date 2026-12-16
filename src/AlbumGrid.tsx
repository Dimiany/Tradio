import { useEffect, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ViewStyle,
} from "react-native";
import type { Album, Stock } from "./domain";
import type { Strings } from "./copy";
import { styles as s, album as tone, theme } from "./styles";
import { Button, Icon } from "./ui";
import { pageLinks } from "./paging";
import { Overlay } from "./Overlay";
export type Filter = "all" | "owned" | "duplicates" | "missing";

// Colours per sticker state: missing, collected once, collected with duplicates.
const looks = {
  missing: {
    bg: tone.empty,
    border: tone.emptyEdge,
    text: "white",
    sub: tone.emptyText,
    plus: { bg: tone.lime, fg: tone.page },
  },
  owned: {
    bg: tone.lime,
    border: tone.limeEdge,
    text: tone.page,
    sub: tone.page,
    plus: { bg: tone.page, fg: tone.lime },
  },
  // Duplicates look collected; only the red count tells them apart.
  duplicates: {
    bg: tone.lime,
    border: tone.limeEdge,
    text: tone.page,
    sub: tone.page,
    plus: { bg: tone.page, fg: tone.lime },
  },
};
const minus = { bg: "white", fg: tone.page, border: tone.pageEdge };
// The web build pins the page-turn arrows to the viewport edges.
const pinned = (Platform.OS === "web" ? "fixed" : "absolute") as "absolute";

export function AlbumGrid({
  album,
  stock,
  t,
  initial,
  adjust,
  undo,
  busy,
}: {
  album: Album;
  stock: Stock;
  t: Strings;
  initial: Filter;
  adjust: (items: string[], delta: 1 | -1) => void;
  undo?: (() => void) | undefined;
  busy: boolean;
}) {
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const [measured, measure] = useState<number>();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>(initial);
  const codes = album.codes.filter((code) => {
    const n = stock[code] ?? 0;
    return (
      code.includes(query.trim().toUpperCase()) &&
      (filter === "all" ||
        (filter === "owned" ? n > 0 : filter === "missing" ? !n : n > 1))
    );
  });
  const perPage = 30;
  const last = Math.max(0, Math.ceil(codes.length / perPage) - 1);
  const current = Math.min(page, last);
  const turn = (to: number) => setPage(Math.max(0, Math.min(last, to)));

  // Arrow keys turn pages on the web, except while typing in a field.
  const keys = useRef({ current, turn });
  keys.current = { current, turn };
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        target?.closest("input, textarea, [contenteditable='true']")
      )
        return;
      if (event.key === "ArrowLeft")
        keys.current.turn(keys.current.current - 1);
      if (event.key === "ArrowRight")
        keys.current.turn(keys.current.current + 1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const pager = (
    <View style={s.row} accessibilityRole="toolbar">
      <Button
        label="←"
        hint={t.previous}
        disabled={!current}
        action={() => turn(current - 1)}
      />
      {pageLinks(current, last).map((link, i) =>
        link === "gap" ? (
          <Text key={"gap" + i} style={s.muted}>
            …
          </Text>
        ) : (
          <Button
            key={link}
            label={String(link + 1)}
            hint={t.page + " " + (link + 1)}
            colors={
              link === current ? { bg: tone.page, fg: tone.lime } : undefined
            }
            action={() => turn(link)}
          />
        ),
      )}
      <Button
        label="→"
        hint={t.next}
        disabled={current === last}
        action={() => turn(current + 1)}
      />
    </View>
  );

  const narrow = width < 600;
  const arrow = (side: "left" | "right") => {
    const disabled = side === "left" ? !current : current === last;
    const size = narrow ? 38 : 48;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={side === "left" ? t.previous : t.next}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => turn(current + (side === "left" ? -1 : 1))}
        style={({ pressed }) =>
          [
            s.pageTurn,
            {
              position: pinned,
              [side]: narrow ? 2 : 12,
              width: size,
              height: size,
              marginTop: -size / 2,
              borderRadius: size / 2,
            },
            disabled && { opacity: 0.25 },
            pressed && { opacity: 0.6 },
          ] as ViewStyle[]
        }
      >
        <Icon name={side} color={tone.lime} size={narrow ? 20 : 24} />
      </Pressable>
    );
  };

  // The page has 12 px padding and a 1 px border on each side. Measure the page
  // itself: the window width on the web includes the scrollbar, and a few extra
  // pixels pushed the last tile of every row onto its own line.
  const inner = (measured ?? Math.min(width - 36, 1104)) - 26;
  const columns = Math.max(1, Math.floor((inner + 10) / 147));
  const tileWidth = Math.floor((inner + 10) / columns - 10);

  return (
    <>
      <View style={s.between}>
        <View style={s.row}>
          {(["all", "owned", "missing", "duplicates"] as const).map((f) => (
            <Button
              key={f}
              label={t[f]}
              active={filter === f}
              colors={filter === f ? { bg: tone.page, fg: "white" } : undefined}
              action={() => {
                setFilter(f);
                setPage(0);
              }}
            />
          ))}
        </View>
        <TextInput
          accessibilityLabel={t.search}
          placeholder={t.search}
          placeholderTextColor={theme.muted}
          style={[s.field, { minWidth: 155 }]}
          value={query}
          onChangeText={(v) => {
            setQuery(v);
            setPage(0);
          }}
        />
      </View>
      <View style={s.between}>
        {pager}
        {undo && (
          <Button disabled={busy} label={"↶  " + t.undo} action={undo} />
        )}
      </View>
      {!codes.length && <Text style={s.muted}>{t.empty}</Text>}
      {codes.length > 0 && (
        <View
          style={s.albumPage}
          onLayout={(e) => measure(e.nativeEvent.layout.width)}
        >
          {/* Stretch keeps every tile in a row the same height when text wraps. */}
          <View style={[s.row, { alignItems: "stretch" }]}>
            {codes
              .slice(current * perPage, (current + 1) * perPage)
              .map((code) => {
                const n = stock[code] ?? 0;
                const look =
                  looks[n > 1 ? "duplicates" : n ? "owned" : "missing"];
                return (
                  <View
                    key={code}
                    style={[
                      s.tile,
                      {
                        width: tileWidth,
                        backgroundColor: look.bg,
                        borderColor: look.border,
                      },
                      !n && { borderStyle: "dashed" },
                    ]}
                  >
                    {n > 0 && (
                      <View
                        style={{ position: "absolute", top: 5, right: 5 }}
                        accessibilityElementsHidden
                        importantForAccessibility="no-hide-descendants"
                      >
                        <Icon name="owned" color={tone.page} size={18} />
                      </View>
                    )}
                    <Text style={[s.tileNumber, { color: look.text }]}>
                      <Text style={s.numberLabel}>{t.sticker} </Text>#{code}
                    </Text>
                    <View
                      accessibilityLiveRegion="polite"
                      style={{ alignItems: "center", paddingHorizontal: 6 }}
                    >
                      <Text
                        style={[
                          n ? s.strong : s.muted,
                          { color: look.sub, textAlign: "center" },
                        ]}
                      >
                        {n ? t.stuck : t.notYet}
                      </Text>
                      {/* Always render the second line so tiles keep one height. */}
                      <Text
                        style={[
                          s.muted,
                          { color: tone.red, fontWeight: "800" },
                        ]}
                      >
                        {n > 1
                          ? "+" +
                            (n - 1) +
                            " " +
                            (n === 2 ? t.duplicate : t.duplicatesCount)
                          : " "}
                      </Text>
                    </View>
                    <View style={[s.row, { marginTop: "auto" }]}>
                      <Button
                        label="−"
                        hint={t.remove + " " + code}
                        disabled={busy || !n}
                        colors={minus}
                        action={() => adjust([code], -1)}
                      />
                      <Button
                        label="+"
                        disabled={busy}
                        hint={t.add + " " + code}
                        active
                        colors={look.plus}
                        action={() => adjust([code], 1)}
                      />
                    </View>
                  </View>
                );
              })}
          </View>
        </View>
      )}
      {last > 0 && pager}
      {/* Phones have no margin beside the page, so floating arrows would cover
          tiles. The pager above and below the page turns pages there. */}
      {last > 0 && !narrow && (
        <Overlay>
          {arrow("left")}
          {arrow("right")}
        </Overlay>
      )}
    </>
  );
}

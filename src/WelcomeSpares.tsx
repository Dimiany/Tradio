import { useState, useEffect } from "react";
import { Text, View, Pressable, TextInput } from "react-native";
import { homeAlbums, albumTitle } from "./catalogue";
import { foldSearch, displayCode, extraVariant } from "./domain";
import type { Language, Strings } from "./copy";
import { fetchAlbumSpares } from "./publicStats";
import { type PublicSpare, searchAlbum } from "./publicStatsParse";
import {
  paper,
  styles as s,
  motion,
  welcome,
  theme,
  radius,
  extraRarity,
} from "./styles";
import { cream, secondary, spareSheet, heading2 } from "./WelcomeStyles";
import { PrimaryCta } from "./WelcomeSections";
import { Icon } from "./ui";

/** Pages a visitor can browse; the one after them asks for an account. */
const openPages = 3;

/** Live albums only: the demo fixtures never appear on the public page. */
const liveAlbums = homeAlbums.filter((a) => a.status === "live");

/** Public spare totals per live album. Asking for a sticker needs an account. */
export function Spares({
  lang,
  t,
  wide,
  start,
}: {
  lang: Language;
  t: Strings;
  wide: boolean;
  start: (mode: "login" | "signup") => void;
}) {
  const [albumId, setAlbumId] = useState(liveAlbums[0]?.id);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [gridWidth, setGridWidth] = useState(0);
  const [result, setResult] = useState<{
    id: string;
    rows?: PublicSpare[];
    failed?: boolean;
  }>();
  const current = liveAlbums.find((a) => a.id === albumId);
  useEffect(() => {
    if (!current) return;
    let live = true;
    fetchAlbumSpares(current).then(
      (rows) =>
        live &&
        setResult({
          id: current.id,
          // Album order, as printed.
          rows: [...rows].sort(
            (a, b) =>
              current.codes.indexOf(a.code) - current.codes.indexOf(b.code),
          ),
        }),
      () => live && setResult({ id: current.id, failed: true }),
    );
    return () => {
      live = false;
    };
  }, [current, attempt]);
  if (!current) return null;
  const ready = result?.id === current.id ? result : undefined;
  // Browsing shows a few pages of sticker numbers, however many spares exist;
  // the next page asks for an account. Searching shows detailed cards.
  const limit = wide ? 24 : 12;
  const cols = wide ? 4 : 1;
  const rows = ready?.rows ?? [];
  const q = foldSearch(query.trim());
  const spareByCode = new Map(rows.map((r) => [r.code, r]));
  const searchLimit = wide ? 12 : 6;
  const found = searchAlbum(current, query, searchLimit);
  const searched = found.stickers.map(
    (st) =>
      spareByCode.get(st.code) ?? { code: st.code, collectors: 0, spares: 0 },
  );
  const pages = Math.ceil(rows.length / limit);
  const at = Math.min(page, Math.max(0, pages - 1), openPages);
  const locked = at === openPages;
  const shown = q ? searched : rows.slice(at * limit, (at + 1) * limit);
  const empty = ready && !ready.failed && !q && !rows.length;
  const label = (row: PublicSpare) => {
    const name = current.sticker(row.code)?.name ?? "";
    const count = row.spares ? t.sparesCount(row.spares) : t.sparesNoneYet;
    const shown = displayCode(current, row.code);
    return `${shown} ${name}, ${count}. ${t.sparesAsk.replace("{code}", shown)}`;
  };
  const pageButton = (step: -1 | 1) => {
    const disabled = step < 0 ? at === 0 : locked || at >= pages - 1;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={step < 0 ? t.sparesPrevious : t.sparesNext}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => setPage(at + step)}
        style={({ pressed }) => [
          s.button,
          {
            backgroundColor: welcome.card,
            borderColor: paper.dash,
            opacity: disabled ? 0.35 : pressed ? 0.7 : 1,
          },
        ]}
      >
        <Icon name={step < 0 ? "left" : "right"} color={paper.ink} />
      </Pressable>
    );
  };
  const note = (text: string) => (
    <Text
      style={{
        color: paper.muted,
        fontSize: 14.5,
        lineHeight: 21,
        textAlign: "center",
      }}
    >
      {text}
    </Text>
  );
  return (
    <View style={{ gap: 18 }}>
      <View style={{ gap: 8, alignItems: wide ? "center" : "flex-start" }}>
        <Text
          accessibilityRole="header"
          {...heading2}
          style={
            wide ? { color: cream, fontSize: 34, fontWeight: "800" } : s.section
          }
        >
          {t.sparesTitle}
        </Text>
        <Text
          style={[
            s.muted,
            {
              fontSize: 15,
              maxWidth: 620,
              textAlign: wide ? "center" : "left",
            },
          ]}
        >
          {t.sparesAlbums}:
        </Text>
      </View>
      <View
        accessibilityRole="tablist"
        accessibilityLabel={t.sparesAlbums}
        style={[
          s.row,
          { gap: 8, justifyContent: wide ? "center" : "flex-start" },
        ]}
      >
        {liveAlbums.map((a) => {
          const on = a.id === current.id;
          return (
            <Pressable
              key={a.id}
              accessibilityRole="tab"
              aria-selected={on}
              accessibilityState={{ selected: on }}
              onPress={() => {
                setAlbumId(a.id);
                setPage(0);
              }}
              style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [
                s.pill,
                motion,
                { paddingHorizontal: 14, minHeight: 44, borderRadius: 10 },
                on && {
                  backgroundColor: welcome.chip,
                  borderColor: welcome.chipLine,
                },
                !on && hovered && { backgroundColor: theme.surfaceStrong },
              ]}
            >
              <Text
                style={{
                  color: on ? welcome.chipInkOn : cream,
                  fontWeight: "700",
                  fontSize: 13,
                }}
              >
                {albumTitle(a, lang)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={[s.row, { flexWrap: "nowrap", gap: 8 }]}>
        <TextInput
          accessibilityLabel={t.sparesSearch}
          placeholder={wide ? t.sparesSearchHint : t.sparesSearchShort}
          placeholderTextColor={secondary}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          autoCapitalize="none"
          style={[
            s.field,
            { flex: 1, minWidth: 0, borderRadius: 10, paddingHorizontal: 16 },
          ]}
        />
        {!!query && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.clearSearch}
            onPress={() => setQuery("")}
            style={({ pressed }) => [
              s.pill,
              {
                minHeight: 44,
                paddingHorizontal: 14,
                borderRadius: 10,
                opacity: pressed ? 0.6 : 1,
              },
            ]}
          >
            <Text style={{ color: cream, fontWeight: "700", fontSize: 13 }}>
              {t.clearSearch} ✕
            </Text>
          </Pressable>
        )}
      </View>
      {!!q && (
        <Text
          accessibilityLiveRegion="polite"
          style={{ color: secondary, fontSize: 13.5, fontWeight: "600" }}
        >
          {t.sparesResults(found.total)}
        </Text>
      )}
      <View
        accessibilityLiveRegion="polite"
        style={
          !empty && [
            spareSheet,
            { borderRadius: radius.sheet, padding: wide ? 22 : 14, gap: 14 },
          ]
        }
      >
        {!ready ? (
          note(t.sparesLoading)
        ) : ready.failed ? (
          <View style={{ alignItems: "center", gap: 10 }}>
            {note(t.sparesError)}
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setResult(undefined);
                setAttempt((n) => n + 1);
              }}
              style={({
                pressed,
                hovered,
              }: {
                pressed: boolean;
                hovered?: boolean;
              }) => [
                s.pill,
                motion,
                {
                  paddingHorizontal: 16,
                  minHeight: 44,
                  borderRadius: 10,
                  backgroundColor: paper.ink,
                  borderColor: paper.ink,
                },
                hovered && { backgroundColor: theme.surfaceStrong },
                pressed && { opacity: 0.6 },
              ]}
            >
              <Text style={{ color: cream, fontWeight: "700", fontSize: 13 }}>
                {t.sparesRetry}
              </Text>
            </Pressable>
          </View>
        ) : empty ? (
          <Text
            style={[
              s.white,
              { fontSize: 13, lineHeight: 19, textAlign: "center" },
            ]}
          >
            {t.sparesEmpty(albumTitle(current, lang))}
          </Text>
        ) : !shown.length ? (
          note(t.sparesNoMatch)
        ) : !q ? (
          <>
            <Text
              style={{
                color: paper.mintInk,
                fontSize: 22,
                lineHeight: 28,
                fontWeight: "800",
              }}
            >
              {t.sparesLegend(rows.reduce((sum, row) => sum + row.spares, 0))}
            </Text>
            <Text style={{ color: paper.ink, fontSize: 15, lineHeight: 21 }}>
              {t.sparesTease}
            </Text>
            {locked ? (
              <View
                testID="spares-locked"
                style={{ alignItems: "center", gap: 12, paddingVertical: 12 }}
              >
                <Text
                  style={{
                    color: paper.ink,
                    fontSize: 18,
                    lineHeight: 25,
                    fontWeight: "800",
                    textAlign: "center",
                  }}
                >
                  {t.sparesLocked(rows.length - openPages * limit)}
                </Text>
                <PrimaryCta
                  label={t.sparesUnlock}
                  onPress={() => start("signup")}
                />
              </View>
            ) : (
              <View
                testID="spares-codes"
                style={[s.row, { gap: 8, justifyContent: "flex-start" }]}
              >
                {shown.map((row) => (
                  <Pressable
                    key={row.code}
                    accessibilityRole="button"
                    accessibilityLabel={label(row)}
                    onPress={() => start("signup")}
                    style={({
                      pressed,
                      hovered,
                    }: {
                      pressed: boolean;
                      hovered?: boolean;
                    }) => [
                      motion,
                      {
                        minWidth: 64,
                        minHeight: 44,
                        paddingHorizontal: 12,
                        borderRadius: radius.slot,
                        borderWidth: 1,
                        borderStyle: "dashed",
                        borderColor:
                          extraVariant(current, row.code)?.rarity ===
                          "superRare"
                            ? extraRarity.superRare.border
                            : extraVariant(current, row.code)
                              ? extraRarity.rare.border
                              : paper.dash,
                        borderTopWidth: extraVariant(current, row.code) ? 5 : 1,
                        ...(extraVariant(current, row.code) && {
                          ...(extraVariant(current, row.code) && {
                            borderTopColor:
                              extraVariant(current, row.code)?.rarity ===
                              "superRare"
                                ? extraRarity.superRare.head
                                : extraRarity.rare.head,
                          }),
                        }),
                        backgroundColor:
                          extraVariant(current, row.code)?.rarity ===
                          "superRare"
                            ? extraRarity.superRare.body
                            : extraVariant(current, row.code)
                              ? extraRarity.rare.soft
                              : welcome.card,
                        alignItems: "center",
                        justifyContent: "center",
                      },
                      hovered && {
                        borderStyle: "solid",
                        borderColor: paper.mintInk,
                        backgroundColor: paper.mintBg,
                      },
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Text
                      style={{
                        color:
                          extraVariant(current, row.code)?.rarity ===
                          "superRare"
                            ? extraRarity.superRare.bodyInk
                            : extraVariant(current, row.code)
                              ? extraRarity.rare.ink
                              : paper.ink,
                        fontWeight: "800",
                        fontSize: 15,
                      }}
                    >
                      {displayCode(current, row.code)}
                      {row.spares > 1 ? ` ×${row.spares}` : ""}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
            {pages > 1 && (
              <View
                role="group"
                aria-label={t.navSpares}
                style={[
                  s.row,
                  { flexWrap: "nowrap", justifyContent: "center", gap: 14 },
                ]}
              >
                {pageButton(-1)}
                <Text
                  testID="spares-page"
                  style={{ color: paper.ink, fontSize: 15, fontWeight: "700" }}
                >
                  {t.sparesPage(at + 1, pages)}
                </Text>
                {pageButton(1)}
              </View>
            )}
          </>
        ) : (
          <>
            <View
              style={[s.row, { gap: 10 }]}
              onLayout={(e) => setGridWidth(e.nativeEvent.layout.width)}
            >
              {shown.map((row) => {
                const name = current.sticker(row.code)?.name ?? "";
                const count = row.spares
                  ? t.sparesCount(row.spares)
                  : t.sparesNoneYet;
                return (
                  <Pressable
                    key={row.code}
                    accessibilityRole="button"
                    accessibilityLabel={label(row)}
                    onPress={() => start("signup")}
                    style={({
                      pressed,
                      hovered,
                    }: {
                      pressed: boolean;
                      hovered?: boolean;
                    }) => [
                      motion,
                      {
                        width: gridWidth
                          ? Math.floor((gridWidth - 10 * (cols - 1)) / cols)
                          : "45%",
                        borderRadius: radius.slot,
                        borderWidth: 1,
                        borderStyle: "dashed",
                        borderColor:
                          extraVariant(current, row.code)?.rarity ===
                          "superRare"
                            ? extraRarity.superRare.border
                            : extraVariant(current, row.code)
                              ? extraRarity.rare.border
                              : paper.dash,
                        borderTopWidth: extraVariant(current, row.code) ? 5 : 1,
                        ...(extraVariant(current, row.code) && {
                          borderTopColor:
                            extraVariant(current, row.code)?.rarity ===
                            "superRare"
                              ? extraRarity.superRare.head
                              : extraRarity.rare.head,
                        }),
                        backgroundColor:
                          extraVariant(current, row.code)?.rarity ===
                          "superRare"
                            ? extraRarity.superRare.body
                            : extraVariant(current, row.code)
                              ? extraRarity.rare.soft
                              : welcome.card,
                        padding: 12,
                        gap: 3,
                      },
                      hovered && {
                        borderStyle: "solid",
                        borderColor: paper.mintInk,
                        backgroundColor: paper.mintBg,
                      },
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Text
                      style={{
                        color: paper.ink,
                        fontWeight: "800",
                        fontSize: 15,
                      }}
                    >
                      {displayCode(current, row.code)}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{
                        color:
                          extraVariant(current, row.code)?.rarity ===
                          "superRare"
                            ? extraRarity.superRare.muted
                            : paper.muted,
                        fontSize: 13,
                      }}
                    >
                      {name}
                      {current.sticker(row.code)?.team
                        ? ` · ${current.sticker(row.code)?.team}`
                        : ""}
                    </Text>
                    <Text
                      style={{
                        color: paper.mintInk,
                        fontSize: 13,
                        lineHeight: 18,
                        fontWeight: "700",
                      }}
                    >
                      {count}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {q && found.hidden > 0 && (
              <Text
                testID="spares-truncated"
                style={{
                  color: paper.muted,
                  fontSize: 13.5,
                  textAlign: "center",
                }}
              >
                {t.sparesTruncated.replace("{n}", String(found.hidden))}
              </Text>
            )}
          </>
        )}
      </View>
      <View style={{ alignItems: "center", gap: 10 }}>
        <PrimaryCta label={t.sparesTradeCta} onPress={() => start("signup")} />
        <View style={[s.row, { gap: 6, justifyContent: "center" }]}>
          <Text style={{ color: secondary, fontSize: 14 }}>
            {t.haveAccount}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => start("login")}
            style={{
              minHeight: 44,
              minWidth: 44,
              paddingHorizontal: 4,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              style={{
                color: cream,
                fontSize: 14,
                fontWeight: "800",
                textDecorationLine: "underline",
              }}
            >
              {t.signInShort}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

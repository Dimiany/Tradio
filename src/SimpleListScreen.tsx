import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import {
  albumTitle,
  displayCode,
  extraVariant,
  mergeToFull,
  spareQuantities,
  stockFromDuplicates,
  type Album,
  type CollectionMode,
  type Stock,
} from "./domain";
import type { Language, Strings } from "./copy";
import { simpleCopy } from "./simpleCopy";
import { parseCodes } from "./preview";
import { ShareListButton } from "./ShareListButton";
import { extraRarity, paper, radius, styles as s, theme } from "./styles";
import { ExtraCodeBadge } from "./paper";
import { Button } from "./ui";

type Props = {
  album: Album;
  albums: Album[];
  choose: (album: Album) => void;
  stock: Stock;
  mode: CollectionMode;
  missingCodes: readonly string[];
  lang: Language;
  t: Strings;
  busy: boolean;
  initialMode?: CollectionMode;
  save: (
    mode: CollectionMode,
    stock: Stock,
    missingCodes: readonly string[],
  ) => Promise<boolean>;
  close: () => void;
};

/**
 * Simple tracking without the full album: list only duplicates (with spare
 * quantities) or only needed codes. Unlisted stickers stay unknown.
 */
export function SimpleListScreen({
  album,
  albums,
  choose,
  stock,
  mode,
  missingCodes,
  lang,
  t,
  busy,
  initialMode,
  save,
  close,
}: Props) {
  const c = simpleCopy[lang];
  const [draftMode, setDraftMode] = useState<CollectionMode>(
    initialMode ?? (mode === "full" ? "duplicates" : mode),
  );
  const [text, setText] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [confirmingMerge, setConfirmingMerge] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDraftMode(initialMode ?? (mode === "full" ? "duplicates" : mode));
    setConfirmingMerge(false);
    setSaved(false);
  }, [album.id, mode, initialMode]);
  useEffect(() => {
    const initial =
      draftMode === "duplicates"
        ? Object.entries(spareQuantities(stock))
            .map(([code, n]) =>
              n > 1
                ? `${displayCode(album, code)} x${n}`
                : displayCode(album, code),
            )
            .join(", ")
        : draftMode === "missing"
          ? missingCodes.map((code) => displayCode(album, code)).join(", ")
          : "";
    setText(initial);
    setQuantities({});
    setSaved(false);
    // Reload the draft only when the album or chosen simple mode changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [album.id, draftMode]);

  const parsed = useMemo(() => parseCodes(album, text), [album, text]);
  const counts = useMemo(() => {
    const result: Record<string, number> = {};
    for (const code of parsed.codes) result[code] = (result[code] ?? 0) + 1;
    return result;
  }, [parsed]);
  const entries = album.codes
    .filter((code) => (quantities[code] ?? counts[code] ?? 0) > 0)
    .map((code) => ({
      code,
      quantity:
        draftMode === "missing" ? 1 : (quantities[code] ?? counts[code] ?? 0),
    }));
  const spareCopies = entries.reduce((sum, e) => sum + e.quantity, 0);

  function setQuantity(code: string, quantity: number) {
    setQuantities((current) => ({
      ...Object.fromEntries(entries.map((e) => [e.code, e.quantity])),
      ...current,
      [code]: Math.max(0, Math.min(99, quantity)),
    }));
    setSaved(false);
  }

  async function submit() {
    if (busy || parsed.invalid.length) return;
    let ok = false;
    if (draftMode === "duplicates") {
      const spares = Object.fromEntries(
        entries.map((e) => [e.code, e.quantity]),
      );
      ok = await save(
        "duplicates",
        stockFromDuplicates(album, stock, spares),
        missingCodes,
      );
    } else if (draftMode === "missing") {
      ok = await save(
        "missing",
        stock,
        entries.map((e) => e.code),
      );
    } else {
      if (!confirmingMerge) {
        setConfirmingMerge(true);
        return;
      }
      ok = await save(
        "full",
        mergeToFull(album, stock, missingCodes, mode),
        missingCodes,
      );
    }
    if (ok) {
      setSaved(true);
      setConfirmingMerge(false);
    }
  }

  const modeButton = (value: CollectionMode, label: string) => (
    <Pressable
      key={value}
      accessibilityRole="tab"
      accessibilityState={{ selected: draftMode === value }}
      aria-selected={draftMode === value}
      accessibilityLabel={label}
      onPress={() => {
        setDraftMode(value);
        setConfirmingMerge(false);
      }}
      style={({ pressed }) => [
        {
          flex: 1,
          minHeight: 48,
          justifyContent: "center",
          paddingHorizontal: 10,
          paddingVertical: 8,
          borderRadius: radius.control,
          borderWidth: 1,
          borderColor: draftMode === value ? theme.orange : theme.line,
          backgroundColor:
            draftMode === value ? theme.orangeSoft : theme.surface,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <Text
        style={[
          s.strong,
          { textAlign: "center", fontSize: 14, lineHeight: 18 },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );

  return (
    <View style={{ gap: 14 }}>
      <View style={[s.card, { gap: 12 }]}>
        <Text accessibilityRole="header" style={s.section}>
          {c.title}
        </Text>
        <Text style={s.muted}>{c.intro}</Text>
        {albums.length > 1 && (
          <View
            accessibilityRole="tablist"
            accessibilityLabel={c.album}
            style={[s.row, { gap: 8 }]}
          >
            {albums.map((item) => (
              <Button
                key={item.id}
                label={albumTitle(item, lang)}
                active={item.id === album.id}
                action={() => choose(item)}
              />
            ))}
          </View>
        )}
        <View
          accessibilityRole="tablist"
          accessibilityLabel={c.title}
          style={{ flexDirection: "row", gap: 8 }}
        >
          {modeButton("duplicates", c.duplicates)}
          {modeButton("missing", c.missing)}
          {modeButton("full", c.full)}
        </View>
        <View
          style={{
            backgroundColor: paper.sheet,
            borderRadius: radius.card,
            borderLeftWidth: 4,
            borderLeftColor: paper.orangeBright,
            padding: 12,
            gap: 4,
          }}
        >
          <Text style={{ color: paper.ink, fontWeight: "800" }}>
            {draftMode === "duplicates"
              ? c.currentDuplicates(entries.length, spareCopies)
              : draftMode === "missing"
                ? c.currentMissing(entries.length)
                : albumTitle(album, lang)}
          </Text>
          <Text style={{ color: paper.muted, lineHeight: 20 }}>
            {draftMode === "duplicates"
              ? c.duplicatesHelp
              : draftMode === "missing"
                ? c.missingHelp
                : c.fullHelp}
          </Text>
          {draftMode !== "full" && (
            <Text style={{ color: paper.muted, fontWeight: "700" }}>
              {c.noCompletion}
            </Text>
          )}
        </View>

        {draftMode !== "full" && (
          <>
            <Text style={s.strong}>
              {draftMode === "duplicates" ? c.pasteDuplicates : c.pasteMissing}
            </Text>
            <TextInput
              accessibilityLabel={
                draftMode === "duplicates" ? c.pasteDuplicates : c.pasteMissing
              }
              value={text}
              onChangeText={(value) => {
                setText(value);
                setQuantities({});
                setSaved(false);
              }}
              placeholder={
                draftMode === "duplicates"
                  ? c.placeholderDuplicates
                  : c.placeholderMissing
              }
              placeholderTextColor={theme.muted}
              autoCorrect={false}
              autoCapitalize="characters"
              multiline
              maxLength={10000}
              style={[
                s.field,
                { minHeight: 104, textAlignVertical: "top", fontSize: 16 },
              ]}
            />
            <Text style={s.muted}>{c.hint}</Text>
            {parsed.invalid.length > 0 && (
              <Text accessibilityRole="alert" style={s.error}>
                {c.invalid}: {parsed.invalid.join(", ")}
              </Text>
            )}
            <View style={{ gap: 8 }}>
              {entries.map(({ code, quantity }) => {
                const sticker = album.sticker(code);
                const variant = extraVariant(album, code);
                return (
                  <View
                    key={code}
                    style={[
                      s.row,
                      {
                        flexWrap: "nowrap",
                        gap: 8,
                        padding: 10,
                        borderRadius: radius.control,
                        borderWidth: 1,
                        borderColor: variant
                          ? extraRarity[variant.rarity].border
                          : theme.line,
                        borderTopWidth: variant ? 5 : 1,
                        borderTopColor: variant
                          ? extraRarity[variant.rarity].head
                          : undefined,
                        backgroundColor:
                          variant?.rarity === "superRare"
                            ? extraRarity.superRare.body
                            : variant
                              ? extraRarity.rare.soft
                              : theme.surface,
                      },
                    ]}
                  >
                    <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                      {variant ? (
                        <ExtraCodeBadge album={album} code={code} compact />
                      ) : null}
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
                        {variant ? "" : displayCode(album, code)}
                        {sticker?.name
                          ? `${variant ? "" : " · "}${sticker.name}`
                          : ""}
                      </Text>
                      <Text
                        style={[
                          s.muted,
                          variant?.rarity === "superRare"
                            ? { color: extraRarity.superRare.muted }
                            : null,
                        ]}
                      >
                        {draftMode === "duplicates"
                          ? c.spareCopies(quantity)
                          : c.needed}
                      </Text>
                    </View>
                    {draftMode === "duplicates" && (
                      <>
                        <Button
                          label="−"
                          hint={`${c.remove} ${displayCode(album, code)}`}
                          disabled={quantity <= 0}
                          action={() => setQuantity(code, quantity - 1)}
                        />
                        <Text
                          style={[
                            s.strong,
                            { minWidth: 34, textAlign: "center" },
                          ]}
                          accessibilityLabel={`${displayCode(album, code)}: ${quantity}`}
                        >
                          ×{quantity}
                        </Text>
                        <Button
                          label="+"
                          hint={`${displayCode(album, code)} +1`}
                          disabled={quantity >= 99}
                          action={() => setQuantity(code, quantity + 1)}
                        />
                      </>
                    )}
                    {draftMode === "missing" && (
                      <Button
                        label="✕"
                        hint={`${c.remove} ${displayCode(album, code)}`}
                        action={() => setQuantity(code, 0)}
                      />
                    )}
                  </View>
                );
              })}
            </View>
          </>
        )}

        {confirmingMerge && (
          <Text accessibilityRole="alert" style={s.text}>
            {c.mergeConfirm}
          </Text>
        )}
        {saved && (
          <Text accessibilityLiveRegion="polite" style={s.success}>
            {c.saved}
          </Text>
        )}
        <View style={[s.row, { gap: 8 }]}>
          <Button
            active
            wide
            label={
              draftMode === "full"
                ? confirmingMerge
                  ? c.confirmMerge
                  : c.merge
                : c.save
            }
            disabled={busy || parsed.invalid.length > 0}
            action={() => void submit()}
          />
          {confirmingMerge && (
            <Button label={c.cancel} action={() => setConfirmingMerge(false)} />
          )}
          <Button label={t.close} action={close} />
        </View>
        <ShareListButton
          album={album}
          stock={stock}
          lang={lang}
          t={t}
          mode={mode}
          missingCodes={missingCodes}
        />
      </View>
    </View>
  );
}

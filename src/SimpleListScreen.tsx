import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import {
  albumTitle,
  displayCode,
  extraVariant,
  haveTheRest,
  spareQuantities,
  saveDuplicates,
  type Album,
  type CollectionMode,
  type FirstAnswer,
  type Stock,
} from "./domain";
import type { Language, Strings } from "./copy";
import { simpleCopy } from "./simpleCopy";
import { parseCodes, resolveCode } from "./preview";
import { ShareListButton } from "./ShareListButton";
import { styles as s, theme } from "./styles";
import { BackButton, Button, Icon } from "./ui";
import { Select } from "./Select";
import { FillQuestion } from "./FillQuestion";

type ListMode = Exclude<CollectionMode, "full">;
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
  save: (
    mode: CollectionMode,
    stock: Stock,
    missingCodes: readonly string[],
  ) => Promise<boolean>;
  undo?: () => void;
  undone: boolean;
  close: () => void;
};
const pageSize = 10;

export function SimpleListScreen(props: Props) {
  const { album, albums, choose, mode, lang, busy, close } = props;
  const c = simpleCopy[lang];
  const [tab, setTab] = useState<ListMode>(
    mode === "missing" ? "missing" : "duplicates",
  );
  return (
    <View
      style={{ gap: 14, width: "100%", maxWidth: 720, alignSelf: "center" }}
    >
      <BackButton lang={lang} action={close} />
      <Text accessibilityRole="header" style={s.section}>
        {c.title}
      </Text>
      {albums.length > 1 ? (
        <Select
          label={c.album}
          disabled={busy}
          options={albums.map((a) => ({
            label: albumTitle(a, lang),
            value: a.id,
          }))}
          value={album.id}
          onChange={(id) => {
            const next = albums.find((a) => a.id === id);
            if (next) choose(next);
          }}
        />
      ) : (
        <Text style={s.muted}>{albumTitle(album, lang)}</Text>
      )}
      <View
        accessibilityRole="tablist"
        accessibilityLabel={c.title}
        style={{ flexDirection: "row", gap: 8 }}
      >
        {(["duplicates", "missing"] as const).map((item) => (
          <Pressable
            key={item}
            accessibilityRole="tab"
            accessibilityState={{ selected: item === tab }}
            aria-selected={item === tab}
            disabled={busy}
            onPress={() => setTab(item)}
            style={[
              s.button,
              { flex: 1, minHeight: 46 },
              item === tab && s.primary,
            ]}
          >
            <Text style={[s.strong, item === tab && { color: theme.onBrand }]}>
              {c[item]}
            </Text>
          </Pressable>
        ))}
      </View>
      <ListEditor key={album.id + tab} {...props} tab={tab} />
    </View>
  );
}

function ListEditor({
  tab,
  album,
  stock,
  mode,
  missingCodes,
  lang,
  t,
  busy,
  save,
  undo,
  undone,
}: Props & { tab: ListMode }) {
  const c = simpleCopy[lang];
  const duplicates = tab === "duplicates";
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState(true);
  const [confirm, setConfirm] = useState<string>();
  const [asking, setAsking] = useState(false);
  // The first entry of all: does everything else count as missing?
  const [first, setFirst] = useState(false);
  // An album being filled already knows what is missing: show that, not a
  // second list. Codes typed here are kept until the collector says whether
  // they are all that is missing.
  const filling =
    !duplicates && mode === "full" && Object.keys(stock).length > 0;
  // Saved rows never depend on the input. Only an explicit Add merges a draft.
  const quantities: Record<string, number> = duplicates
    ? spareQuantities(stock)
    : Object.fromEntries(
        (filling
          ? album.codes.filter((code) => !stock[code])
          : missingCodes
        ).map((code) => [code, 1]),
      );
  const codes = album.codes.filter((code) => quantities[code]);
  const total = Object.values(quantities).reduce((sum, n) => sum + n, 0);
  const parsed = parseCodes(album, text);
  const additions = { ...quantities };
  for (const code of parsed.codes)
    additions[code] = duplicates ? (additions[code] ?? 0) + 1 : 1;
  const overflow = parsed.codes.some((code) => additions[code]! > 99);
  const spares = duplicates
    ? []
    : parsed.codes.filter(
        (code, i, all) => (stock[code] ?? 0) > 1 && all.indexOf(code) === i,
      );
  const isFirst =
    mode === "full" && !Object.keys(stock).length && !missingCodes.length;
  const extras = duplicates
    ? 0
    : codes.filter((code) => extraVariant(album, code)).length;
  // What the collector says is missing, and what "I have the rest" would add.
  const declared = filling
    ? album.codes.filter(
        (code) =>
          (stock[code] ?? 0) < 2 &&
          (missingCodes.includes(code) || parsed.codes.includes(code)),
      )
    : missingCodes;
  const rest = haveTheRest(album, stock, declared);
  const restCount = Object.keys(rest).filter((code) => !stock[code]).length;
  const offer = duplicates
    ? false
    : filling
      ? asking
      : mode === "missing" && codes.length > 0 && !text.trim();
  const needle = query.trim().toUpperCase();
  const found = resolveCode(album, needle);
  const matches = needle
    ? codes.filter(
        (code) =>
          code === found ||
          displayCode(album, code).toUpperCase().includes(needle) ||
          album.sticker(code)?.name?.toUpperCase().includes(needle),
      )
    : codes;
  const pages = Math.ceil(matches.length / pageSize);
  const current = Math.max(0, Math.min(page, pages - 1));
  const start = current * pageSize;
  const label = duplicates ? c.pasteDuplicates : c.pasteMissing;

  async function commit(
    next: Record<string, number>,
    adding = false,
    as?: CollectionMode,
  ) {
    if (busy) return;

    const saved = duplicates
      ? saveDuplicates(album, stock, mode, next)
      : { mode: tab, stock };
    const ok = await save(
      as ?? saved.mode,
      saved.stock,
      duplicates ? missingCodes : album.codes.filter((code) => next[code]),
    );
    if (!ok) return;

    setConfirm(undefined);
    if (adding) {
      setText("");
      setQuery("");
      setExpanded(true);
      const first = album.codes
        .filter((code) => next[code])
        .indexOf(parsed.codes[0]!);
      setPage(Math.max(0, Math.floor(first / pageSize)));
    }
  }
  async function add(answer?: FirstAnswer) {
    setFirst(false);
    if (duplicates && !answer && isFirst) return setFirst(true);
    if (!filling)
      return commit(additions, true, answer === "rest" ? "full" : undefined);
    setAsking(true);
  }
  function settle() {
    setAsking(false);
    setText("");
    setQuery("");
    setPage(0);
  }
  async function haveRest() {
    if (!busy && (await save("full", rest, []))) settle();
  }
  // Not all of them: a listed sticker held once is missing after all.
  async function missingMore() {
    const next = { ...stock };
    for (const code of declared) delete next[code];
    if (!busy && (await save("full", next, declared))) settle();
  }
  function foundOne(code: string) {
    if (busy) return;
    void save(
      mode,
      { ...stock, [code]: Math.max(1, stock[code] ?? 0) },
      missingCodes.filter((x) => x !== code),
    );
  }
  function adjust(code: string, amount: number) {
    const next = { ...quantities };
    if (amount) next[code] = amount;
    else delete next[code];
    void commit(next);
  }
  return (
    <>
      <View style={{ gap: 8 }}>
        <Text style={s.strong}>{label}</Text>
        <TextInput
          accessibilityLabel={label}
          editable={!busy}
          value={text}
          onChangeText={(value) => {
            setText(value);
            setConfirm(undefined);
            setAsking(false);
          }}
          autoCorrect={false}
          autoCapitalize="characters"
          multiline
          maxLength={10000}
          style={[
            s.field,
            { height: 76, textAlignVertical: "top", fontSize: 16 },
          ]}
        />
        {parsed.invalid.length > 0 ? (
          <Text accessibilityRole="alert" style={s.error}>
            {c.invalid}: {parsed.invalid.slice(0, 5).join(", ")}
          </Text>
        ) : overflow ? (
          <Text accessibilityRole="alert" style={s.error}>
            {c.limit}
          </Text>
        ) : spares.length > 0 ? (
          <Text accessibilityRole="alert" style={s.error}>
            {c.haveSpares(
              spares
                .slice(0, 5)
                .map((code) => displayCode(album, code))
                .join(", ") + (spares.length > 5 ? "…" : ""),
            )}
          </Text>
        ) : null}
        <Button
          active
          wide
          label={c.add}
          icon="plus"
          disabled={
            busy ||
            asking ||
            !parsed.codes.length ||
            !!parsed.invalid.length ||
            overflow ||
            spares.length > 0
          }
          action={() => void add()}
        />
        {(undo || undone) && !asking && (
          <View style={[s.row, { gap: 6 }]}>
            <Text accessibilityLiveRegion="polite" style={s.success}>
              {undo ? c.saved : t.undone}
            </Text>
            {undo && (
              <Button link label={t.undo} disabled={busy} action={undo} />
            )}
          </View>
        )}
      </View>
      <FillQuestion
        lang={lang}
        visible={first}
        answer={(answer) => void add(answer)}
        cancel={() => setFirst(false)}
      />
      {offer && (
        <View
          testID="only-missing"
          accessibilityLiveRegion="polite"
          style={[s.card, { gap: 10 }]}
        >
          <Text style={s.section}>{c.onlyThese(declared.length)}</Text>
          <Text style={s.text}>{c.onlyText(restCount)}</Text>
          <Button
            active
            label={c.haveRest}
            disabled={busy}
            action={() => void haveRest()}
          />
          {filling ? (
            <Button
              label={c.missingMore}
              disabled={busy}
              action={() => void missingMore()}
            />
          ) : (
            <Text style={s.muted}>{c.addMore}</Text>
          )}
        </View>
      )}
      <View style={[s.card, { padding: 12, gap: 8 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          style={[s.between, { minHeight: 44, flexWrap: "nowrap" }]}
          onPress={() => {
            setExpanded(!expanded);
            setConfirm(undefined);
          }}
        >
          <Text style={[s.strong, { flex: 1 }]}>
            {duplicates
              ? c.currentDuplicates(codes.length, total)
              : c.currentMissing(codes.length - extras) +
                (extras ? c.extras(extras) : "")}
          </Text>
          <View
            style={{ transform: [{ rotate: expanded ? "180deg" : "0deg" }] }}
          >
            <Icon name="down" color={theme.ink} />
          </View>
        </Pressable>
        {expanded && (
          <>
            {filling && codes.length > 0 && (
              <Text style={s.muted}>{c.fromAlbum}</Text>
            )}
            {(codes.length > pageSize || !!query) && (
              <TextInput
                accessibilityLabel={c.filter}
                value={query}
                placeholder={c.filter}
                placeholderTextColor={theme.muted}
                autoCorrect={false}
                style={[s.field, { fontSize: 16 }]}
                onChangeText={(value) => {
                  setQuery(value);
                  setPage(0);
                  setConfirm(undefined);
                }}
              />
            )}
            {pages > 1 && (
              <Select
                label={c.pages}
                value={String(current)}
                onChange={(value) => {
                  setPage(Number(value));
                  setConfirm(undefined);
                }}
                options={Array.from({ length: pages }, (_, i) => ({
                  value: String(i),
                  label: `${displayCode(album, matches[i * pageSize]!)} – ${displayCode(album, matches[Math.min((i + 1) * pageSize, matches.length) - 1]!)}   ·   ${i + 1} / ${pages}`,
                }))}
              />
            )}
            {!matches.length && (
              <Text style={s.muted}>
                {codes.length ? c.noResults : c.empty}
              </Text>
            )}
            {matches.slice(start, start + pageSize).map((code) => {
              const quantity = quantities[code]!;
              const printed = displayCode(album, code);
              const name = album.sticker(code)?.name;
              return (
                <View
                  key={code}
                  testID="saved-code"
                  style={{
                    borderTopWidth: 1,
                    borderTopColor: theme.line,
                    paddingTop: 8,
                    gap: 6,
                  }}
                >
                  <View style={[s.row, { gap: 6, flexWrap: "nowrap" }]}>
                    <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                      <Text style={s.strong}>{printed}</Text>
                      {name && (
                        <Text
                          numberOfLines={2}
                          style={[s.muted, { fontSize: 13 }]}
                        >
                          {name}
                        </Text>
                      )}
                    </View>
                    {confirm !== code && (
                      <>
                        <Button
                          label={duplicates ? "−" : c.foundIt}
                          hint={
                            duplicates
                              ? c.remove + " " + printed
                              : c.foundCode(printed)
                          }
                          disabled={busy}
                          action={() =>
                            !duplicates
                              ? foundOne(code)
                              : quantity > 1
                                ? adjust(code, quantity - 1)
                                : setConfirm(code)
                          }
                        />
                        {duplicates && (
                          <>
                            <Text
                              style={[
                                s.strong,
                                { minWidth: 32, textAlign: "center" },
                              ]}
                              accessibilityLabel={
                                printed + ": " + c.spareCopies(quantity)
                              }
                            >
                              ×{quantity}
                            </Text>
                            <Button
                              label="+"
                              hint={printed + " +1"}
                              disabled={busy || quantity >= 99}
                              action={() => adjust(code, quantity + 1)}
                            />
                          </>
                        )}
                      </>
                    )}
                  </View>
                  {confirm === code && (
                    <>
                      <Text style={s.strong}>{c.confirm(printed)}</Text>
                      <View style={[s.row, { gap: 6 }]}>
                        <Button
                          label={c.cancel}
                          action={() => setConfirm(undefined)}
                        />
                        <Button
                          label={c.remove}
                          disabled={busy}
                          action={() => adjust(code, 0)}
                        />
                      </View>
                    </>
                  )}
                </View>
              );
            })}
          </>
        )}
      </View>
      <ShareListButton
        album={album}
        stock={stock}
        lang={lang}
        t={t}
        mode={tab}
        missingCodes={duplicates ? missingCodes : codes}
      />
    </>
  );
}

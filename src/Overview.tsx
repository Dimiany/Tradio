import { useAlbumSwipe } from "./useAlbumSwipe";
import { limits } from "./requestParse";
import {
  Animated,
  View,
  Text,
  TextInput,
  Platform,
  Pressable,
  useWindowDimensions,
} from "react-native";
import { useRef, useState } from "react";
import { choices, toggleAlbum } from "./followed";
import { copy } from "./copy";
import {
  albumTitle,
  collectionMode,
  completionLabel,
  summarizeAlbum,
  type Album,
  type CollectionModes,
  type Library,
  type MissingLibrary,
} from "./domain";
import { simpleCopy } from "./simpleCopy";
import { covers } from "./covers";
import { CoverThumb, Perforation, SlotStrip, Stamp } from "./paper";
import { paper, radius, styles as s, theme } from "./styles";
import type { Strings, Language } from "./copy";
import { Badge, Icon, Button } from "./ui";
import type { Filter } from "./AlbumView";

type Props = {
  t: Strings;
  lang: Language;
  album: Album;
  library: Library;
  modes?: CollectionModes;
  missing?: MissingLibrary;
  openSimple?: () => void;
  select: (album: Album, filter?: Filter) => void;
};

/**
 * The current album as a paper sheet on the navy frame: perforated top edge,
 * a small cover thumbnail for identification, progress as a strip of slots.
 */
export function Overview({
  albums,
  swipe,
  ...props
}: Props & { albums: Album[]; swipe: (next: Album) => void }) {
  const offset = useRef(new Animated.Value(0)).current;
  const settling = useRef(false);
  const [width, setWidth] = useState(0);
  const [side, setSide] = useState<1 | -1 | 0>(0);
  const span = width + 12;
  const index = albums.findIndex((a) => a.id === props.album.id);
  const neighbor = (step: number) =>
    albums[(index + step + albums.length) % albums.length];
  const preview = side && neighbor(side);
  const gesture = useAlbumSwipe(
    (step) => {
      if (settling.current) return;
      const next = step && neighbor(step);
      settling.current = true;
      setSide(step || side);
      const reduced =
        Platform.OS === "web" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      Animated.timing(offset, {
        toValue: next ? -step * span : 0,
        duration: reduced ? 0 : 165,
        useNativeDriver: Platform.OS !== "web",
      }).start(({ finished }) => {
        if (finished && next) swipe(next);
        else {
          settling.current = false;
          setSide(0);
          offset.setValue(0);
        }
      });
    },
    (dx) => {
      if (settling.current) return;
      setSide(dx < 0 ? 1 : -1);
      offset.setValue(Math.max(-span, Math.min(span, dx)));
    },
    albums.length > 1 && width > 0,
  );
  return (
    <View
      testID="album-swipe"
      {...gesture}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ overflow: "hidden", margin: -8, padding: 8 }}
    >
      <Animated.View style={{ transform: [{ translateX: offset }] }}>
        <View testID="current-album">
          <OverviewCard {...props} />
        </View>
        {!!preview && (
          <View
            pointerEvents="none"
            aria-hidden
            importantForAccessibility="no-hide-descendants"
            style={{
              position: "absolute",
              top: 0,
              width: "100%",
              left: side * span,
            }}
          >
            <OverviewCard {...props} album={preview} />
          </View>
        )}
      </Animated.View>
    </View>
  );
}

function OverviewCard({
  t,
  lang,
  album,
  library,
  modes = {},
  missing = {},
  openSimple,
  select,
}: Props) {
  const { width } = useWindowDimensions();
  const compact = width < 780;
  const small = width < 520;
  const tiny = width < 380;
  const stock = library[album.id] ?? {};
  const mode = collectionMode(modes, album.id);
  const missingCodes = missing[album.id] ?? [];
  const c = simpleCopy[lang];
  const summary = summarizeAlbum(album, stock);
  const percent = summary.percent;
  // Base counts, so the stats agree with the completion label and percent.
  // Duplicates here are spare copies available to swap, matching the app
  // header; the album filter tab counts the distinct codes it lists.
  const counts = {
    owned: summary.base.owned,
    missing: mode === "missing" ? missingCodes.length : summary.base.missing,
    duplicates: summary.spareCopies,
  };
  return (
    <View style={{ gap: 18, flexDirection: compact ? "column" : "row" }}>
      <View style={[s.hero, compact ? {} : { flex: 1 }]}>
        <View style={{ padding: small ? 18 : 26, gap: 14 }}>
          <Perforation count={small ? 16 : 30} />
          <View
            style={{
              flexDirection: "row",
              gap: tiny ? 10 : small ? 14 : 22,
              alignItems: "flex-start",
            }}
          >
            <View style={{ flex: 1, gap: 10, minWidth: 0 }}>
              <Stamp label={t.active.toLocaleUpperCase(lang)} tone="mint" />
              <Text
                style={{
                  color: paper.ink,
                  fontSize: tiny ? 20 : small ? 23 : 32,
                  lineHeight: tiny ? 25 : small ? 28 : 37,
                  fontWeight: "800",
                  letterSpacing: -0.6,
                }}
              >
                {albumTitle(album, lang)}
              </Text>
              <Text
                style={{
                  color: paper.muted,
                  fontSize: 15,
                  fontWeight: "700",
                }}
              >
                {mode === "duplicates"
                  ? c.currentDuplicates(
                      summary.duplicateCodes,
                      summary.spareCopies,
                    )
                  : mode === "missing"
                    ? c.currentMissing(missingCodes.length)
                    : completionLabel(album, stock, t.extraTag)}
                {mode === "full" && summary.complete ? ` · ${t.complete}` : ""}
              </Text>
            </View>
            <View style={{ transform: [{ rotate: "2deg" }] }}>
              <CoverThumb
                album={album}
                lang={lang}
                width={tiny ? 54 : small ? 68 : 92}
                caption={!small && !!covers[album.id]}
              />
            </View>
          </View>
          {small && covers[album.id] && (
            <Text style={{ fontSize: 11, lineHeight: 15, color: paper.muted }}>
              {t.coverCaption}
            </Text>
          )}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
            }}
          >
            {mode === "full" ? (
              <SlotStrip percent={percent} slots={small ? 14 : 22} />
            ) : (
              <Text style={{ color: paper.muted, fontWeight: "700" }}>
                {mode === "duplicates" ? c.duplicates : c.missing}
              </Text>
            )}
            <Text
              style={{
                color: paper.ink,
                fontWeight: "800",
                fontSize: 20,
                minWidth: 52,
                textAlign: "right",
              }}
            >
              {mode === "full" ? `${percent}%` : "—"}
            </Text>
          </View>
          <Pressable
            onPress={() => select(album)}
            accessibilityLabel={t.view}
            accessibilityRole="button"
            style={({ pressed }) => [
              {
                alignSelf: "flex-start",
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                minHeight: 46,
                paddingHorizontal: 18,
                borderRadius: radius.control,
                backgroundColor: paper.ink,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text
              style={{ color: paper.bright, fontWeight: "800", fontSize: 15 }}
            >
              {t.view}
            </Text>
            <Icon name="arrow" color={theme.orange} size={18} />
          </Pressable>
          {openSimple && (
            <Button
              icon="duplicates"
              label={c.entry}
              action={() => openSimple()}
              colors={{
                bg: paper.bright,
                fg: paper.ink,
                border: paper.line,
              }}
            />
          )}
        </View>
      </View>
      <View
        style={[
          s.card,
          compact
            ? { flexDirection: "row", padding: 12, gap: 2 }
            : { width: "31%", justifyContent: "space-between" },
        ]}
      >
        {!compact && <Text style={s.section}>{t.stats}</Text>}
        {(mode === "duplicates"
          ? (["duplicates"] as const)
          : mode === "missing"
            ? (["missing"] as const)
            : (["owned", "missing", "duplicates"] as const)
        ).map((key, i) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={t[key] + " " + counts[key]}
            onPress={() => select(album, key)}
            style={({ pressed }) => [
              s.row,
              { opacity: pressed ? 0.6 : 1 },
              compact
                ? { flex: 1, flexDirection: "column", gap: 6 }
                : { paddingVertical: 4 },
            ]}
          >
            <Badge
              name={key}
              bg={[theme.limeSoft, theme.noticeBg, theme.magentaSoft][i]}
              color={[theme.limeInk, theme.noticeInk, theme.magenta][i]}
            />
            {compact && <Text style={s.number}>{counts[key]}</Text>}
            <Text style={[s.strong, compact ? { fontSize: 13 } : { flex: 1 }]}>
              {t[key]}
            </Text>
            {!compact && (
              <>
                <Text style={s.number}>{counts[key]}</Text>
                <Icon name="right" color={theme.muted} size={16} />
              </>
            )}
          </Pressable>
        ))}
      </View>
    </View>
  );
}
type PickerProps = {
  options?: readonly Album[];
  lang: Language;
  followed: string[];
  request: (name: string) => void;
  change: (ids: string[]) => void;
};

/** One album on the shelf: a paper row with a small cover thumbnail. */
function ShelfRow({
  album,
  lang,
  current,
  progress,
  children,
}: {
  album: Album;
  lang: Language;
  current?: boolean;
  /** Owned / total line with a mini slot strip, when the album is live. */
  progress?: { owned: number; total: number; label: string };
  children?: React.ReactNode;
}) {
  const t = copy[lang];
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        backgroundColor: paper.sheet,
        borderRadius: radius.card,
        borderWidth: 1,
        borderColor: paper.line,
        borderLeftWidth: current ? 5 : 1,
        borderLeftColor: current ? paper.orangeBright : paper.line,
        padding: 12,
      }}
    >
      <CoverThumb album={album} lang={lang} width={46} />
      <View style={{ flex: 1, gap: 5, minWidth: 0 }}>
        <Text style={{ color: paper.ink, fontSize: 15, fontWeight: "700" }}>
          {albumTitle(album, lang)}
        </Text>
        {album.status === "coming-soon" && (
          <Stamp label={t.comingSoon.toLocaleUpperCase(lang)} rotate={-3} />
        )}
        {progress && (
          <>
            <SlotStrip
              percent={
                progress.total ? (progress.owned * 100) / progress.total : 0
              }
              slots={12}
              style={{ flex: 0, maxWidth: 260 }}
            />
            <Text style={{ color: paper.muted, fontSize: 13 }}>
              {progress.label}
            </Text>
          </>
        )}
      </View>
      {children}
    </View>
  );
}

/** Independence note, printed once under a list that shows a real cover. */
function CoverCaption({ lang, albums }: { lang: Language; albums: Album[] }) {
  if (!albums.some((a) => covers[a.id])) return null;
  return (
    <Text style={{ color: theme.muted, fontSize: 11.5, lineHeight: 16 }}>
      {copy[lang].coverCaption}
    </Text>
  );
}

export function AlbumPicker({
  lang,
  followed,
  request,
  change,
  options = choices,
  multi = false,
}: PickerProps & { multi?: boolean }) {
  const t = copy[lang];
  const [query, setQuery] = useState("");
  const search = query.trim().toLocaleLowerCase(lang);
  const shown = options
    .filter((a) => albumTitle(a, lang).toLocaleLowerCase(lang).includes(search))
    .filter((a) => multi || !followed.includes(a.id));
  return (
    <View style={{ gap: 10 }}>
      <TextInput
        style={s.field}
        accessibilityLabel={t.searchAlbums}
        placeholder={t.searchAlbums}
        placeholderTextColor={theme.muted}
        maxLength={limits.album}
        value={query}
        onChangeText={setQuery}
      />
      {shown.map((a) => {
        const checked = followed.includes(a.id);
        const toggle = () => change(toggleAlbum(followed, a.id));
        const title =
          albumTitle(a, lang) +
          (a.status === "coming-soon" ? " · " + t.comingSoon : "");
        return (
          <Pressable
            key={a.id}
            accessibilityRole={multi ? "checkbox" : "button"}
            accessibilityState={multi ? { checked } : undefined}
            aria-checked={multi ? checked : undefined}
            accessibilityLabel={multi ? title : t.follow + " " + title}
            // React Native Web only handles Enter for role="checkbox".
            onKeyDown={(event) => {
              if (
                !multi ||
                Platform.OS !== "web" ||
                event.nativeEvent.key !== " "
              )
                return;
              event.preventDefault();
              if (!event.nativeEvent.repeat) toggle();
            }}
            onPress={toggle}
            style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}
          >
            <View
              style={
                checked
                  ? {
                      borderWidth: 2,
                      borderColor: theme.orange,
                      borderRadius: radius.card + 2,
                    }
                  : undefined
              }
            >
              <ShelfRow album={a} lang={lang} current={checked}>
                <Text
                  style={{
                    color: checked ? paper.mintInk : paper.orange,
                    fontWeight: "800",
                    fontSize: 14,
                  }}
                >
                  {checked ? "✓ " + t.selectedAlbum : "+ " + t.follow}
                </Text>
              </ShelfRow>
            </View>
          </Pressable>
        );
      })}
      <CoverCaption lang={lang} albums={shown} />
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={t.requestAlbum}
        {...(Platform.OS === "web" ? { href: "#support/album" } : {})}
        onPress={(event) => {
          event.preventDefault();
          request(query.trim());
        }}
        style={{ minHeight: 44, justifyContent: "center" }}
      >
        <Text
          style={[
            s.strong,
            { color: theme.orange, textDecorationLine: "underline" },
          ]}
        >
          {t.requestAlbum}
        </Text>
      </Pressable>
    </View>
  );
}

export function Selector({
  options = choices,
  library,
  select,
  lang,
  t,
  album,
  followed,
  change,
  request,
}: Props & PickerProps) {
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState<string>();
  const mine = options.filter((a) => followed.includes(a.id));
  return (
    <View style={[s.card, { flexGrow: 1, flexShrink: 1 }]}>
      <Text accessibilityRole="header" style={s.section}>
        {t.albums}
      </Text>
      {mine.map((a) => {
        const title = albumTitle(a, lang);
        const live = a.status !== "coming-soon";
        const shelfSummary = summarizeAlbum(a, library[a.id] ?? {});
        const current = a.id === album.id;
        const row = (
          <ShelfRow
            album={a}
            lang={lang}
            current={current}
            progress={
              live
                ? {
                    owned: shelfSummary.base.owned,
                    total: shelfSummary.base.total,
                    label:
                      (current ? t.active + " · " : "") +
                      `${completionLabel(a, library[a.id] ?? {}, t.extraTag)} · ${shelfSummary.percent}%` +
                      (shelfSummary.complete ? ` · ${t.complete}` : ""),
                  }
                : undefined
            }
          >
            {live && <Icon name="right" color={paper.muted} size={18} />}
          </ShelfRow>
        );
        return (
          <View key={a.id} style={{ gap: 6 }}>
            {live ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={title}
                accessibilityState={{ selected: current }}
                onPress={() => select(a)}
                style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }]}
              >
                {row}
              </Pressable>
            ) : (
              row
            )}
            {confirm === a.id ? (
              <>
                <Text accessibilityRole="alert" style={s.text}>
                  {t.removeAlbum.replace("{title}", title)}
                </Text>
                <View style={s.between}>
                  <Button
                    label={t.keepAlbum}
                    action={() => setConfirm(undefined)}
                  />
                  <Button
                    label={t.unfollow}
                    action={() => {
                      setConfirm(undefined);
                      change(toggleAlbum(followed, a.id));
                    }}
                  />
                </View>
              </>
            ) : (
              <View style={{ alignItems: "flex-start" }}>
                <Button
                  link
                  label={t.unfollow}
                  hint={t.unfollow + " " + title}
                  action={() => setConfirm(a.id)}
                />
              </View>
            )}
          </View>
        );
      })}
      <CoverCaption lang={lang} albums={mine} />
      <Button
        label={adding ? t.hideAlbums : t.addAlbum}
        icon={adding ? undefined : "plus"}
        action={() => setAdding(!adding)}
      />
      {adding && (
        <AlbumPicker
          options={options}
          lang={lang}
          followed={followed}
          change={(ids) => {
            change(ids);
            setAdding(false);
          }}
          request={request}
        />
      )}
    </View>
  );
}

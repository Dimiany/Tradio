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
import { byHomePriority } from "./catalogue";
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
import { CoverThumb, SlotStrip, Stamp } from "./paper";
import { paper, radius, styles as s, theme } from "./styles";
import type { Strings, Language } from "./copy";
import { Icon, Button } from "./ui";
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
  // No wrap-around: the first album has nothing to its left and the last
  // nothing to its right, so a swipe past either end springs back.
  const neighbor = (step: number) =>
    index < 0 ? undefined : albums[index + step];
  const preview = side && neighbor(side);
  const jump = (target: Album) => {
    if (settling.current || target.id === props.album.id) return;
    swipe(target);
  };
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
      const step = dx < 0 ? 1 : -1;
      setSide(step);
      // At an end, resist the drag instead of revealing an empty page.
      const pull = neighbor(step) ? dx : dx / 4;
      offset.setValue(Math.max(-span, Math.min(span, pull)));
    },
    albums.length > 1 && width > 0,
  );
  // Previous/next buttons beside the dots: the swipe is not discoverable
  // on a desktop, and the dots alone do not say there are more albums.
  const arrow = (step: 1 | -1) => {
    const target = neighbor(step);
    return (
      <Pressable
        key={"arrow" + step}
        accessibilityRole="button"
        accessibilityLabel={
          step > 0 ? props.t.nextAlbum : props.t.previousAlbum
        }
        disabled={!target}
        onPress={() => target && jump(target)}
        style={{
          width: 44,
          height: 44,
          borderRadius: 22,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.surface,
          borderWidth: 1,
          borderColor: "rgba(214,191,255,0.4)",
          opacity: target ? 1 : 0,
        }}
      >
        <Icon
          name={step > 0 ? "right" : "left"}
          color={paper.bright}
          size={22}
        />
      </Pressable>
    );
  };
  return (
    <View>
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
        {albums.length > 1 && index >= 0 && (
          <View
            testID="album-dots"
            style={[
              s.row,
              {
                justifyContent: "center",
                gap: 0,
                marginTop: 4,
              },
            ]}
          >
            {arrow(-1)}
            {albums.map((a, i) => {
              const on = i === index;
              return (
                <Pressable
                  key={a.id}
                  accessibilityRole="button"
                  aria-selected={on}
                  accessibilityLabel={fill(props.t.slideLabel, {
                    n: i + 1,
                    count: albums.length,
                    title: albumTitle(a, props.lang),
                  })}
                  onPress={() => jump(a)}
                  // The 44 px Pressable is the hit area; the dot sits inside.
                  style={{
                    minWidth: 44,
                    height: 44,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <View
                    style={{
                      width: on ? 22 : 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: on ? theme.brand : theme.muted,
                      opacity: on ? 1 : 0.6,
                    }}
                  />
                </Pressable>
              );
            })}
            {arrow(1)}
          </View>
        )}
      </View>
    </View>
  );
}

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));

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
  const cream = "#fff7e7";
  const label = {
    color: cream,
    fontWeight: "700" as const,
    fontSize: tiny ? 13 : 15,
  };
  const cover = (
    <View
      style={{
        transform: [{ rotate: "-5deg" }],
        ...(Platform.OS === "web" && {
          filter: "drop-shadow(6px 10px 9px #0e072988)",
        }),
      }}
    >
      <CoverThumb
        album={album}
        lang={lang}
        width={tiny ? 60 : small ? 84 : compact ? 108 : 136}
      />
    </View>
  );
  const title = (
    <View style={{ gap: 6, flexShrink: 1, minWidth: 0 }}>
      <Text
        style={{
          color: "#d5c1ff",
          letterSpacing: 1,
          fontWeight: "700",
          fontSize: tiny ? 10 : 12,
        }}
      >
        {t.active.toLocaleUpperCase(lang)}
      </Text>
      <Text
        style={{
          color: cream,
          fontWeight: "800",
          letterSpacing: -0.5,
          fontSize: tiny ? 17 : small ? 21 : compact ? 26 : 34,
        }}
      >
        {albumTitle(album, lang)}
      </Text>
    </View>
  );
  function stat(key: keyof typeof counts, text: string) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t[key] + " " + counts[key]}
        onPress={() => select(album, key === "owned" ? "all" : key)}
        style={({ pressed }) => ({
          minHeight: 44,
          minWidth: 44,
          justifyContent: "center",
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Text
          style={[label, { fontSize: key === "owned" ? 19 : tiny ? 12 : 14 }]}
        >
          {text}
        </Text>
      </Pressable>
    );
  }
  function action(
    primary: boolean,
    text: string,
    name: string,
    press: () => void,
  ) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        onPress={press}
        style={({ pressed }) => [
          {
            minHeight: 48,
            width: small ? "100%" : undefined,
            paddingHorizontal: 18,
            paddingVertical: 10,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: primary ? "#fff9" : "#d6baff88",
            backgroundColor: primary ? "#e1ccff" : "#473265",
            opacity: pressed ? 0.8 : 1,
          },
          Platform.OS === "web" && {
            backgroundImage: primary
              ? "linear-gradient(174deg,#fffefa88,transparent 50%),linear-gradient(108deg,#fff4db,#f5ebff 50%,#c9acff)"
              : "linear-gradient(165deg,#c7a6ff42,#b99ff81a 50%,#ccaaff35)",
            boxShadow: primary
              ? "inset 0 1px 0 #fff9,inset 0 -2px 3px #68479a35,0 5px 16px #11062555"
              : "inset 0 1px 0 #fff4,inset 0 -1px 2px #dbbdff36",
          },
        ]}
      >
        <Text
          style={[
            label,
            {
              color: primary ? "#281441" : cream,
              flexShrink: 1,
              textAlign: "center",
            },
          ]}
        >
          {text}
        </Text>
        {primary && <Icon name="arrow" color="#281441" size={18} />}
      </Pressable>
    );
  }
  const mainLabel = summary.owned && mode === "full" ? c.resume : t.view;
  return (
    <View
      style={{
        backgroundColor: "#24183f",
        borderRadius: 22,
        borderWidth: 1,
        borderColor: "#bfa5ea66",
        padding: tiny ? 14 : small ? 18 : 30,
        flexDirection: compact ? "column" : "row",
        alignItems: compact ? "stretch" : "center",
        gap: compact ? 12 : 44,
        ...(Platform.OS === "web" && {
          backgroundImage:
            "radial-gradient(ellipse 52% 110% at 12% 0%,#60448b77,transparent),linear-gradient(119deg,#302052,#201438 54%,#302048)",
          boxShadow: "inset 0 1px 0 #ffffff28",
        }),
      }}
    >
      {!compact && (
        <View style={{ alignItems: "center", width: "21%" }}>{cover}</View>
      )}
      <View style={compact ? undefined : { flex: 1, minWidth: 0 }}>
        {compact ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            {cover}
            {title}
          </View>
        ) : (
          title
        )}
        <View style={{ marginTop: 12, marginBottom: 12 }}>
          {mode === "full" ? (
            <>
              <View style={s.between}>
                {stat(
                  "owned",
                  c.progress(summary.base.owned, summary.base.total),
                )}
                <Text style={label}>
                  {summary.complete ? t.complete + " · " : ""}
                  {percent}%
                </Text>
              </View>
              <View
                accessibilityRole="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
                accessibilityLabel={t.owned}
                accessibilityValue={{ min: 0, max: 100, now: percent }}
                style={{
                  height: 10,
                  borderRadius: 8,
                  backgroundColor: "#ffffff21",
                  overflow: "hidden",
                }}
              >
                <View
                  style={{
                    height: 10,
                    width: `${percent}%`,
                    borderRadius: 8,
                    backgroundColor: "#d7baff",
                    ...(Platform.OS === "web" && {
                      backgroundImage:
                        "linear-gradient(180deg,#ffffff70,transparent 58%,#56378522),linear-gradient(90deg,#ac87fa,#d7baff 60%,#fff5db)",
                    }),
                  }}
                />
              </View>
              <View style={[s.row, { gap: tiny ? 8 : 16 }]}>
                {stat("missing", t.missing + " " + counts.missing)}
                {summary.extra.total > 0 && (
                  <Text style={[label, { fontSize: tiny ? 12 : 14 }]}>
                    {t.extraTag} {summary.extra.owned}/{summary.extra.total}
                  </Text>
                )}
                {stat("duplicates", t.duplicates + " " + counts.duplicates)}
              </View>
            </>
          ) : (
            stat(
              mode,
              mode === "duplicates"
                ? c.currentDuplicates(
                    summary.duplicateCodes,
                    summary.spareCopies,
                  )
                : c.currentMissing(missingCodes.length),
            )
          )}
        </View>
        <View
          style={{
            flexDirection: small ? "column" : "row",
            gap: 12,
            flexWrap: small ? "nowrap" : "wrap",
          }}
        >
          {action(true, mainLabel, mainLabel, () => select(album))}
          {openSimple && action(false, c.shortEntry, c.entry, openSimple)}
        </View>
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
  // Stable sort: albums without a priority keep their catalogue order.
  const shown = options
    .filter((a) => albumTitle(a, lang).toLocaleLowerCase(lang).includes(search))
    .filter((a) => multi || !followed.includes(a.id))
    .sort(byHomePriority);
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

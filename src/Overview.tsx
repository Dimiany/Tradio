import { limits } from "./requestParse";
import {
  View,
  Text,
  TextInput,
  Platform,
  Pressable,
  useWindowDimensions,
} from "react-native";
import { useState } from "react";
import Svg, { Circle } from "react-native-svg";
import { choices, toggleAlbum } from "./followed";
import { copy } from "./copy";
import {
  albumTitle,
  completionLabel,
  summarizeAlbum,
  type Album,
  type Library,
} from "./domain";
import { styles as s, blue, line, album as palette, theme } from "./styles";
import type { Strings, Language } from "./copy";
import { Artwork } from "./Artwork";
import { Badge, Icon, Button } from "./ui";
import { ShareListButton } from "./ShareListButton";
import type { Filter } from "./AlbumView";

type Props = {
  t: Strings;
  lang: Language;
  album: Album;
  library: Library;
  select: (album: Album, filter?: Filter) => void;
};
export function Overview({ t, lang, album, library, select }: Props) {
  const { width } = useWindowDimensions();
  const compact = width < 780;
  const small = width < 520;
  const stock = library[album.id] ?? {};
  // One counts model for the hero, the stats and the album filters.
  const summary = summarizeAlbum(album, stock);
  const percent = summary.percent;
  const size = small
    ? Math.min(138, width * 0.32)
    : Math.min(330, width * 0.33);
  const counts = {
    owned: summary.base.owned,
    missing: summary.base.missing,
    duplicates: summary.spareCopies,
  };
  return (
    <View style={{ gap: 18, flexDirection: compact ? "column" : "row" }}>
      <View style={[s.hero, compact ? {} : { flex: 1 }]}>
        <View
          style={{
            position: "absolute",
            right: -120,
            top: -124,
            width: 530,
            height: 530,
            borderRadius: 265,
            backgroundColor: palette.empty,
          }}
        />
        <View
          style={{
            position: "absolute",
            right: -120,
            top: -80,
            width: 425,
            height: 425,
            borderWidth: 1,
            borderRadius: 215,
            borderColor: palette.emptyEdge,
          }}
        />
        <View
          style={{
            position: "absolute",
            right: small ? 3 : 12,
            top: small ? 18 : "50%",
            marginTop: small ? 0 : -size * 0.41,
          }}
        >
          <Artwork width={size} album={album} />
        </View>
        <View style={{ gap: small ? 14 : 20, padding: small ? 20 : 30 }}>
          <View style={{ marginRight: size * 0.88, gap: 10 }}>
            <Text style={[s.label, { color: palette.lime }]}>
              {t.active.toLocaleUpperCase(lang)}
            </Text>
            <Text style={[s.title, s.white, { fontSize: small ? 23 : 33 }]}>
              {albumTitle(album, lang)}
            </Text>
          </View>
          <View style={{ gap: 9, marginRight: small ? 0 : size * 0.89 }}>
            <View style={s.between}>
              <Text style={[s.strong, s.white]}>
                {completionLabel(album, stock, t.extraTag)}
                {summary.complete ? ` · ${t.complete}` : ""}
              </Text>
              <View style={{ alignItems: "center", justifyContent: "center" }}>
                <Svg width={54} height={54} viewBox="0 0 54 54">
                  <Circle
                    cx={27}
                    cy={27}
                    r={23}
                    stroke={theme.line}
                    strokeWidth={5}
                    fill="none"
                  />
                  <Circle
                    cx={27}
                    cy={27}
                    r={23}
                    stroke={palette.lime}
                    strokeWidth={5}
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray={`${(percent / 100) * 144.5} 144.5`}
                    transform="rotate(-90 27 27)"
                  />
                </Svg>
                <Text
                  style={{
                    position: "absolute",
                    color: theme.ink,
                    fontWeight: "800",
                    fontSize: 13,
                  }}
                >
                  {percent}%
                </Text>
              </View>
            </View>
            <View style={s.track}>
              <View
                style={{
                  height: 8,
                  width: `${percent}%`,
                  backgroundColor: palette.lime,
                }}
              />
            </View>
          </View>
          <Pressable
            onPress={() => select(album)}
            accessibilityLabel={t.view}
            accessibilityRole="button"
            style={({ pressed }) => [
              s.button,
              { alignSelf: "flex-start", opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Text style={[s.strong, { color: blue }]}>{t.view}</Text>
            <Icon name="arrow" color={blue} size={18} />
          </Pressable>
          <ShareListButton album={album} stock={stock} lang={lang} t={t} />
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
        {(["owned", "missing", "duplicates"] as const).map((key, i) => (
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
  lang: Language;
  followed: string[];
  request: (name: string) => void;
  change: (ids: string[]) => void;
};

function Cover({ album, lang }: { album: Album; lang: Language }) {
  const t = copy[lang];
  return (
    <>
      <View style={{ backgroundColor: palette.page, borderRadius: 8 }}>
        <Artwork width={54} album={album} />
      </View>
      <View style={{ flex: 1, gap: 5 }}>
        <Text style={s.strong}>{albumTitle(album, lang)}</Text>
        {album.status === "coming-soon" && (
          <Text
            style={[
              s.label,
              {
                color: theme.limeInk,
                backgroundColor: theme.limeSoft,
                padding: 5,
                borderRadius: 6,
                alignSelf: "flex-start",
              },
            ]}
          >
            {t.comingSoon}
          </Text>
        )}
      </View>
    </>
  );
}

export function AlbumPicker({
  lang,
  followed,
  request,
  change,
  multi = false,
}: PickerProps & { multi?: boolean }) {
  const t = copy[lang];
  const [query, setQuery] = useState("");
  const search = query.trim().toLocaleLowerCase(lang);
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
      {choices
        .filter((a) =>
          albumTitle(a, lang).toLocaleLowerCase(lang).includes(search),
        )
        .filter((a) => multi || !followed.includes(a.id))
        .map((a) => {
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
              style={({ pressed }) => [
                s.tile,
                {
                  alignItems: "stretch",
                  padding: 12,
                  borderColor: checked ? blue : line,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <View style={s.row}>
                <Cover album={a} lang={lang} />
              </View>
              <Text style={[s.strong, { color: blue }]}>
                {checked ? "✓ " + t.selectedAlbum : "+ " + t.follow}
              </Text>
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
          style={[s.strong, { color: blue, textDecorationLine: "underline" }]}
        >
          {t.requestAlbum}
        </Text>
      </Pressable>
    </View>
  );
}

export function Selector({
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
  return (
    <View style={[s.card, { flexGrow: 1, flexShrink: 1 }]}>
      <Text accessibilityRole="header" style={s.section}>
        {t.albums}
      </Text>
      {choices
        .filter((a) => followed.includes(a.id))
        .map((a) => {
          const title = albumTitle(a, lang);
          const live = a.status !== "coming-soon";
          const n = summarizeAlbum(a, library[a.id] ?? {}).owned;
          const current = a.id === album.id;
          return (
            <View
              key={a.id}
              style={{
                gap: 6,
                borderBottomWidth: 1,
                borderColor: line,
                paddingBottom: 10,
              }}
            >
              {live ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={title}
                  accessibilityState={{ selected: current }}
                  onPress={() => select(a)}
                  style={({ pressed }) => [
                    s.row,
                    { opacity: pressed ? 0.6 : 1 },
                  ]}
                >
                  <Cover album={a} lang={lang} />
                  <Icon name="right" color={theme.muted} size={18} />
                </Pressable>
              ) : (
                <View style={s.row}>
                  <Cover album={a} lang={lang} />
                </View>
              )}
              {live && (
                <Text style={s.muted}>
                  {current ? t.active + " · " : ""}
                  {n} / {a.codes.length} ·{" "}
                  {Math.floor((100 * n) / a.codes.length)}%
                </Text>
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

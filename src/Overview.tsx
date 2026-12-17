import { View, Text, Pressable, useWindowDimensions } from "react-native";
import { albumCopy } from "./albumCopy";
import {
  albumTitle,
  shelf,
  summarize,
  upcoming,
  type Album,
  type Library,
} from "./domain";
import { styles as s, blue, line, album as palette, theme } from "./styles";
import type { Strings, Language } from "./copy";
import { Artwork } from "./Artwork";
import { Badge, Icon } from "./ui";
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
  const { owned, spares } = summarize(library[album.id] ?? {});
  const percent = Math.floor((owned * 100) / album.codes.length);
  const size = small
    ? Math.min(138, width * 0.32)
    : Math.min(330, width * 0.33);
  const counts = {
    owned,
    missing: album.codes.length - owned,
    duplicates: spares,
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
          <Artwork
            width={size}
            special={album.status === "demo" && album.sport === "other"}
          />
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
                {owned} / {album.codes.length}
              </Text>
              <Text style={[s.strong, s.white]}>{percent}%</Text>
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
              bg={[theme.limeSoft, theme.warnSoft, theme.magentaSoft][i]}
              color={[theme.limeInk, theme.warn, theme.magenta][i]}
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
export function Selector({ library, select, lang, t }: Props) {
  return (
    <View style={[s.card, { flexGrow: 1, flexBasis: "auto", flexShrink: 1 }]}>
      <Text style={s.section}>{t.albums}</Text>
      {shelf.map((a, i) => {
        const n = summarize(library[a.id] ?? {}).owned;
        return (
          <Pressable
            key={a.id}
            accessibilityRole="button"
            accessibilityLabel={albumTitle(a, lang)}
            onPress={() => select(a)}
            style={({ pressed }) => [
              s.row,
              {
                opacity: pressed ? 0.6 : 1,
                paddingTop: i ? 15 : 0,
                borderTopWidth: i ? 1 : 0,
                borderColor: line,
              },
            ]}
          >
            <View
              style={{
                backgroundColor: i ? palette.magenta : palette.page,
                borderRadius: 8,
              }}
            >
              <Artwork width={67} special={!!i} />
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={s.strong}>{albumTitle(a, lang)}</Text>
              <Text style={s.muted}>
                {n} / {a.codes.length} ·{" "}
                {Math.floor((100 * n) / a.codes.length)}%
              </Text>
            </View>
            <Icon name="right" color={theme.muted} size={18} />
          </Pressable>
        );
      })}
      {upcoming.map((a) => (
        <View
          key={a.id}
          style={[
            s.row,
            { paddingTop: 15, borderTopWidth: 1, borderColor: line },
          ]}
        >
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={[s.strong, { color: theme.muted }]}>
              {albumTitle(a, lang)}
            </Text>
            <Text style={s.muted}>{albumCopy[lang].soon}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

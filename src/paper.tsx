import { useId } from "react";
import Svg, {
  ClipPath,
  Defs,
  Image as SvgImage,
  Polygon,
} from "react-native-svg";
import {
  Image,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { albumTitle, extraVariant, type Album } from "./catalogue";
import { copy, type Language } from "./copy";
import { coverClips, coverRatio, covers } from "./covers";
import { extraRarity, paper, radius, theme } from "./styles";

/**
 * The collector's paper kit: perforated edges, sticker slots printed on warm
 * album sheets, rubber stamps and small album-cover thumbnails. Everything
 * here is typographic or geometric — never invented album artwork. The one
 * real cover (Euroleague 2026-27) appears only small, for identification,
 * with the independence caption next to it.
 */

const hidden = {
  "aria-hidden": true,
  accessibilityElementsHidden: true,
  importantForAccessibility: "no-hide-descendants" as const,
};

/** A row of punched holes along a sheet edge, like a torn-out album page. */
export function Perforation({
  count = 30,
  hole = theme.bg,
  style,
}: {
  count?: number;
  /** Colour showing through the holes (the surface behind the sheet). */
  hole?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      {...hidden}
      style={[
        {
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          overflow: "hidden",
        },
        style,
      ]}
    >
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={{
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: hole,
            borderWidth: 1,
            borderColor: paper.dash,
          }}
        />
      ))}
    </View>
  );
}

/**
 * Printed Extra code badge mirroring the physical backs: Rare S has an
 * orange head/body, Super-Rare SR a silver-grey head over deep
 * indigo-purple. Colour never stands alone; callers keep rarity text in
 * the accessible label or beside the badge.
 */
export function ExtraCodeBadge({
  album,
  code,
  compact = false,
}: {
  album: Album;
  code: string;
  compact?: boolean;
}) {
  const variant = extraVariant(album, code);
  if (!variant) return null;
  const c = extraRarity[variant.rarity];
  return (
    <View
      style={{
        alignSelf: "flex-start",
        borderRadius: 5,
        borderWidth: 1,
        borderColor: c.border,
        overflow: "hidden",
        backgroundColor: c.body,
      }}
    >
      <View style={{ height: compact ? 3 : 4, backgroundColor: c.head }} />
      <Text
        style={{
          paddingHorizontal: compact ? 5 : 7,
          paddingVertical: compact ? 1 : 2,
          color: c.bodyInk,
          fontSize: compact ? 11.5 : 13,
          lineHeight: compact ? 15 : 17,
          fontWeight: "800",
          letterSpacing: 0.2,
        }}
      >
        {variant.displayCode}
      </Text>
    </View>
  );
}

export type SlotState = "have" | "missing" | "spare";

/** Printed slot outline: solid mint edge once stuck in, dashed while empty. */
export function slotStyle(state: SlotState): ViewStyle {
  return {
    borderRadius: radius.slot,
    borderWidth: 1,
    borderStyle: state === "missing" ? "dashed" : "solid",
    borderColor:
      state === "missing"
        ? paper.dash
        : state === "spare"
          ? paper.coralInk
          : "#3e7c5b",
    backgroundColor:
      state === "missing"
        ? "rgba(23,35,60,0.04)"
        : state === "spare"
          ? paper.bright
          : paper.mintBg,
  };
}

/**
 * One sticker slot on a paper sheet. Children carry the printed code/name;
 * a spare gets a small coral count badge in the corner.
 */
export function StickerSlot({
  state,
  spare = 0,
  style,
  children,
}: {
  state: SlotState;
  /** Extra copies beyond the one in the album. */
  spare?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}) {
  return (
    <View style={[slotStyle(state), style]}>
      {children}
      {spare > 0 && (
        <View
          {...hidden}
          style={{
            position: "absolute",
            top: -7,
            right: -6,
            paddingHorizontal: 5,
            paddingVertical: 1,
            borderRadius: 4,
            backgroundColor: paper.coralBg,
            borderWidth: 1,
            borderColor: paper.coralInk,
          }}
        >
          <Text
            style={{ fontSize: 9.5, fontWeight: "800", color: paper.coralInk }}
          >
            +{spare}
          </Text>
        </View>
      )}
    </View>
  );
}

/** A rotated rubber stamp: NEW, a season, a swap agreed. */
export function Stamp({
  label,
  tone = "orange",
  rotate = -6,
}: {
  label: string;
  tone?: "orange" | "mint";
  rotate?: number;
}) {
  const color = tone === "orange" ? paper.orange : paper.mintInk;
  return (
    <View
      style={{
        alignSelf: "flex-start",
        borderWidth: 2,
        borderColor: color,
        borderRadius: 4,
        paddingHorizontal: 8,
        paddingVertical: 3,
        transform: [{ rotate: `${rotate}deg` }],
      }}
    >
      <Text
        style={{
          color,
          fontSize: 11,
          fontWeight: "800",
          letterSpacing: 1.4,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

/**
 * Progress as a strip of mini slots instead of a SaaS bar: filled slots are
 * mint, the rest are empty dashed outlines. Decorative; the numbers beside
 * it carry the meaning.
 */
export function SlotStrip({
  percent,
  slots = 20,
  style,
}: {
  percent: number;
  slots?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const filled = Math.round(
    (Math.max(0, Math.min(100, percent)) / 100) * slots,
  );
  return (
    <View
      {...hidden}
      style={[{ flexDirection: "row", gap: 3, flex: 1 }, style]}
    >
      {Array.from({ length: slots }, (_, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: 14,
            borderRadius: 2,
            borderWidth: 1,
            borderStyle: i < filled ? "solid" : "dashed",
            borderColor: i < filled ? "#3e7c5b" : paper.dash,
            backgroundColor: i < filled ? paper.mintBg : "transparent",
          }}
        />
      ))}
    </View>
  );
}

/**
 * Small album thumbnail. Albums with a real cover on file (only Euroleague
 * 2026-27) show it small with alt text; every other album gets a typographic
 * spine — publisher, title and season set like print, never fake artwork.
 * Pass `caption` to print the independence note under a real cover.
 */
export function CoverThumb({
  album,
  lang,
  width = 54,
  caption = false,
  captionColor = paper.muted,
}: {
  album: Album;
  lang: Language;
  width?: number;
  caption?: boolean;
  captionColor?: string;
}) {
  const t = copy[lang];
  const title = albumTitle(album, lang);
  const uri = covers[album.id];
  const clip = coverClips[album.id];
  const clipId = "cover" + useId().replace(/:/g, "");
  const height = Math.round(
    width / (album.id === "fifa-world-cup-2026" ? 200 / 258 : coverRatio),
  );
  if (uri) {
    return (
      <View style={{ gap: 6, maxWidth: caption ? width + 90 : width }}>
        {clip ? (
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={t.coverAlt.replace("{title}", title)}
          >
            <Svg width={width} height={height} viewBox="0 0 160 269">
              <Defs>
                <ClipPath id={clipId}>
                  <Polygon points={clip} />
                </ClipPath>
              </Defs>
              <SvgImage
                href={{ uri }}
                width={160}
                height={269}
                clipPath={`url(#${clipId})`}
              />
            </Svg>
          </View>
        ) : (
          <Image
            source={{ uri }}
            accessibilityLabel={t.coverAlt.replace("{title}", title)}
            resizeMode="cover"
            style={{
              width,
              height,
              borderRadius: 4,
              borderWidth: 1,
              borderColor: paper.dash,
              backgroundColor: paper.dim,
            }}
          />
        )}
        {caption && (
          <Text style={{ fontSize: 11, lineHeight: 15, color: captionColor }}>
            {t.coverCaption}
          </Text>
        )}
      </View>
    );
  }
  // Typographic spine: purple cloth, orange rule, perforated left edge.
  const words = album[lang]
    .replace(album.publisher ?? "", "")
    .trim()
    .split(/\s+/)
    .filter((w) => !/^\d{4}/.test(w));
  const small = width < 76;
  // Shrink the title until its longest word fits on one line, so a word
  // such as "Παγκόσμιο" never breaks in the middle (bold ≈ 0.8 em a letter).
  const longest = Math.max(1, ...words.map((w) => w.length));
  const titleSize = Math.max(9, Math.min(14, (width - 19) / (longest * 0.8)));
  return (
    <View
      accessibilityLabel={title}
      style={{
        width,
        height,
        borderRadius: 4,
        backgroundColor: "#2a1a47",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.22)",
        paddingLeft: small ? 9 : 13,
        paddingRight: 6,
        paddingVertical: small ? 7 : 10,
        overflow: "hidden",
      }}
    >
      <View
        {...hidden}
        style={{
          position: "absolute",
          left: small ? 3 : 5,
          top: 6,
          bottom: 6,
          justifyContent: "space-between",
        }}
      >
        {Array.from({ length: 9 }, (_, i) => (
          <View
            key={i}
            style={{
              width: 3,
              height: 3,
              borderRadius: 2,
              backgroundColor: paper.sheet,
              opacity: 0.55,
            }}
          />
        ))}
      </View>
      {!!album.publisher && (
        <Text
          numberOfLines={1}
          style={{
            color: theme.orange,
            fontSize: small ? 6.5 : 9,
            fontWeight: "800",
            letterSpacing: small ? 0.4 : 1.2,
          }}
        >
          {album.publisher.toLocaleUpperCase(lang)}
        </Text>
      )}
      {/* Small spines carry a monogram; the full title sits beside them. */}
      <Text
        numberOfLines={small ? 1 : 5}
        style={{
          color: paper.bright,
          fontSize: small ? 15 : titleSize,
          lineHeight: small ? 20 : Math.round(titleSize * 1.2),
          fontWeight: "800",
          letterSpacing: small ? 1 : 0,
          marginTop: 3,
        }}
      >
        {small
          ? words
              .slice(0, 2)
              .map((w) => w.charAt(0).toLocaleUpperCase(lang))
              .join("")
          : words.join(" ")}
      </Text>
      <View
        style={{
          marginTop: "auto",
          borderTopWidth: 2,
          borderTopColor: theme.orange,
          paddingTop: 4,
        }}
      >
        <Text
          numberOfLines={1}
          style={{
            color: paper.bright,
            fontSize: small ? 7 : 12,
            fontWeight: "800",
            letterSpacing: 0.6,
          }}
        >
          {album.season}
        </Text>
      </View>
    </View>
  );
}

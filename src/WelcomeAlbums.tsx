import { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  Animated,
  Easing,
  Pressable,
  type ViewStyle,
} from "react-native";
import { homeAlbums, type Album, albumTitle } from "./catalogue";
import type { Strings, Language } from "./copy";
import { styles as s, welcome, paper, motion } from "./styles";
import { covers } from "./covers";
import { CoverThumb, StickerSlot } from "./paper";
import { fill, albumSheet, native } from "./WelcomeStyles";
import { SlideStack } from "./WelcomeMotion";

/** Six by three sticker slots: collected, missing and spare. */
const slots = [1, 1, 0, 1, 2, 1, 1, 0, 1, 1, 1, 0, 0, 1, 1, 2, 1, 1];

/** Newly released albums get a "New" tag. */
const fresh = new Set(["euroleague-2026-27"]);

const showcase = homeAlbums.filter((a) => a.status !== "demo").slice(0, 4);

/** Sample numbers for an album whose checklist is not out yet. */
const placeholderCodes = Array.from({ length: 18 }, (_, i) => String(i + 1));

/** Eighteen real codes from the first section long enough, else the first ones. */
function sampleCodes(album: Album) {
  const section = album.sections.find((x) => x.codes.length >= 18);
  return (section ? section.codes : album.codes).slice(0, 18);
}

function AlbumSummary({
  album,
  shift,
  t,
  lang,
}: {
  album: Album;
  shift: number;
  t: Strings;
  lang: Language;
}) {
  const soon = album.status === "coming-soon";
  const total = album.baseCodes.length;
  const owned = Math.round(total * (0.72 - shift * 0.11));
  const spares = Math.round(total * 0.04);
  const pct = total ? Math.round((owned / total) * 100) : 0;
  return (
    <View
      style={[
        s.between,
        { flexWrap: "nowrap", minHeight: 48, alignItems: "flex-start" },
      ]}
    >
      <CoverThumb
        album={album}
        lang={lang}
        width={covers[album.id] ? 56 : 42}
      />
      <View style={{ gap: 2, flexShrink: 1, flex: 1 }}>
        <Text
          style={{
            alignSelf: "flex-start",
            fontVariant: ["tabular-nums"],
            color: welcome.chipInk,
            backgroundColor: welcome.chip,
            borderRadius: 6,
            paddingHorizontal: 7,
            paddingVertical: 2,
            fontWeight: "800",
            fontSize: 11,
          }}
        >
          {soon ? t.comingSoon : fresh.has(album.id) ? t.newAlbum : pct + "%"}
        </Text>
        <Text style={{ color: paper.ink, fontWeight: "800", fontSize: 15 }}>
          {albumTitle(album, lang)}
        </Text>
        <Text style={{ color: paper.muted, fontSize: 12.5 }}>
          {soon
            ? t.comingSoonPreview
            : fill(t.sampleStats, {
                owned,
                total: album.extraCodes.length
                  ? `${total} + ${album.extraCodes.length} ${t.extraTag}`
                  : total,
                spares,
              })}
        </Text>
      </View>
    </View>
  );
}

/** One album page as a paper sheet: small cover, real codes, sample progress. */
function AlbumCard({
  t,
  lang,
  album,
  shift,
  width,
}: {
  t: Strings;
  lang: Language;
  album: Album;
  /** Rotates the sample pattern so each slide looks different. */
  shift: number;
  width: number;
}) {
  const gap = 7;
  const padding = width < 340 ? 14 : 20;
  const tile = Math.floor((width - 2 * (padding + 1) - gap * 5) / 6);
  const soon = album.status === "coming-soon";
  // Albums without a checklist yet show placeholder numbers, not question marks.
  const codes = soon ? placeholderCodes : sampleCodes(album);
  return (
    <View
      style={[
        albumSheet,
        {
          width,
          borderRadius: 22,
          padding,
          gap: 14,
        },
      ]}
    >
      <SlideStack active={shift}>
        {showcase.map((item, index) => (
          <AlbumSummary
            key={item.id}
            album={item}
            shift={index}
            t={t}
            lang={lang}
          />
        ))}
      </SlideStack>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap }}>
        {slots.map((base, i) => {
          const v = slots[(i + shift * 5) % slots.length] ?? base;
          const code = codes[i];
          const [, prefix, number] = code?.match(/^([A-Z]+)\s*(\d+)$/) ?? [];
          return (
            <StickerSlot
              key={i}
              state={v === 2 ? "spare" : v ? "have" : "missing"}
              spare={v === 2 ? 1 : 0}
              style={{
                width: tile,
                height: tile * 1.3,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {prefix && (
                <Text
                  style={{
                    fontSize: 8.5,
                    fontWeight: "700",
                    letterSpacing: 0.5,
                    color: paper.faint,
                  }}
                >
                  {prefix}
                </Text>
              )}
              <Text
                numberOfLines={1}
                style={{
                  fontSize: 11,
                  fontWeight: "800",
                  color: v ? paper.ink : paper.faint,
                }}
              >
                {number ?? code ?? ""}
              </Text>
            </StickerSlot>
          );
        })}
      </View>
    </View>
  );
}

/**
 * The catalogue's albums, one card at a time. Goes through the albums once,
 * back to the first, and then stays still: no endless rotation and so no pause
 * button. It stops for good on hover, focus, touch or any change by the
 * visitor, and never moves on its own when the system asks for reduced motion.
 * Swipe or the dots change the album.
 */
export function AlbumCarousel({
  t,
  lang,
  width,
  still,
}: {
  t: Strings;
  lang: Language;
  width: number;
  still: boolean;
}) {
  const [index, setIndex] = useState(0);
  // Automatic steps left: one full lap back to the first album.
  const [steps, setSteps] = useState(showcase.length);
  const stop = () => setSteps(0);
  const fade = useRef(new Animated.Value(1)).current;
  const count = showcase.length;
  const go = (next: number) => {
    const target = (next + count) % count;
    if (target === index) return;
    if (still) return setIndex(target);
    Animated.timing(fade, {
      toValue: 0,
      duration: 160,
      easing: Easing.out(Easing.quad),
      useNativeDriver: native,
    }).start(() => {
      setIndex(target);
      Animated.timing(fade, {
        toValue: 1,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: native,
      }).start();
    });
  };
  const goRef = useRef(go);
  goRef.current = go;
  const moving = !still && steps > 0 && count > 1;
  useEffect(() => {
    if (!moving) return;
    const timer = setTimeout(() => {
      setSteps((n) => n - 1);
      goRef.current(index + 1);
    }, 4500);
    return () => clearTimeout(timer);
  }, [moving, index]);
  const swipe = useRef({ x: 0 });
  const current = showcase[index];
  if (!current) return null;
  return (
    <View
      accessibilityRole="none"
      accessibilityLabel={t.albumSlides}
      style={{ width, gap: 12 }}
      onPointerEnter={stop}
      onTouchStart={(e) => {
        stop();
        swipe.current.x = e.nativeEvent.pageX;
      }}
      onTouchEnd={(e) => {
        const dx = e.nativeEvent.pageX - swipe.current.x;
        if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
      }}
    >
      <Animated.View
        accessibilityLiveRegion={moving ? "none" : "polite"}
        style={{
          opacity: fade,
          transform: [
            {
              translateX: fade.interpolate({
                inputRange: [0, 1],
                outputRange: [18, 0],
              }),
            },
          ],
        }}
      >
        <AlbumCard
          t={t}
          lang={lang}
          album={current}
          shift={index}
          width={width}
        />
      </Animated.View>
      {count > 1 && (
        <View style={[s.row, { justifyContent: "center", gap: 0 }]}>
          {showcase.map((a, i) => {
            const on = i === index;
            return (
              <Pressable
                key={a.id}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={fill(t.slideLabel, {
                  n: i + 1,
                  count,
                  title: albumTitle(a, lang),
                })}
                onPress={() => {
                  stop();
                  go(i);
                }}
                onFocus={stop}
                // hitSlop does nothing on the web: the 44 px hit area is the
                // Pressable itself, the 8 px dot sits in its middle (S-13).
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
                    backgroundColor: on ? welcome.dotOn : welcome.dotOff,
                    ...(motion as ViewStyle),
                  }}
                />
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

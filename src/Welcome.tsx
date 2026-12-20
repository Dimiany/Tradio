import { useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  Platform,
  StyleSheet,
  Pressable,
  ScrollView,
  TextInput,
  Text,
  View,
  useWindowDimensions,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { expo } from "../app.json";
import { albumTitle, homeAlbums, type Album } from "./catalogue";
import { displayCode, extraVariant, foldSearch } from "./domain";
import { Access } from "./AccountPanel";
import type { Language, Strings } from "./copy";
import { Contact } from "./RequestScreens";
import { LegalDialog, LegalLinks, LegalPage } from "./Legal";
import type { LegalDoc } from "./legalCopy";
import type { Tab } from "./Navigation";
import { PackScene } from "./PackScene";
import { fetchAlbumSpares, searchAlbum, type PublicSpare } from "./publicStats";
import {
  album,
  extraRarity,
  motion,
  paper,
  radius,
  styles as s,
  theme,
  welcome,
} from "./styles";
import { covers } from "./covers";
import { CoverThumb, StickerSlot } from "./paper";
import { BackButton, Icon, Mark, type Glyph } from "./ui";

const { text: cream, soft: pearl, muted: secondary, bg: welcomeBg } = welcome;
const native = Platform.OS !== "web";

/** True when the person asked the system for less motion. */
function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(
      (on) => live && setReduced(on),
    );
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduced,
    );
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  return reduced;
}

/** Slides in after `delay`, then bobs gently. Static with reduced motion. */
function Float({
  delay = 0,
  drift = 6,
  still,
  style,
  children,
}: {
  delay?: number;
  drift?: number;
  still: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const enter = useRef(new Animated.Value(still ? 1 : 0)).current;
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) {
      enter.setValue(1);
      return;
    }
    // On the web the bob runs as a CSS animation below: driving it from
    // JavaScript rewrote the style every frame, and the frosted panels next to
    // it flickered in Edge while the pointer moved over the page.
    const wave = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, {
          toValue: 1,
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: native,
        }),
        Animated.timing(bob, {
          toValue: 0,
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: native,
        }),
      ]),
    );
    const run = Animated.sequence([
      Animated.delay(delay),
      Animated.spring(enter, {
        toValue: 1,
        friction: 7,
        tension: 50,
        useNativeDriver: native,
      }),
    ]);
    run.start(() => {
      if (native) wave.start();
    });
    return () => {
      run.stop();
      wave.stop();
    };
  }, [still, delay, enter, bob]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: enter,
          transform: [
            {
              translateY: Animated.add(
                enter.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }),
                bob.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -drift],
                }),
              ),
            },
          ],
        },
      ]}
    >
      {native || still || !drift ? (
        children
      ) : (
        <View style={bobStyle(drift, delay)}>{children}</View>
      )}
    </Animated.View>
  );
}

/**
 * Web-only gentle float, run by the browser's compositor. Keyframes only work
 * through StyleSheet.create in react-native-web, so one sheet per drift.
 */
const bobSheets = new Map<number, ViewStyle>();
function bobStyle(drift: number, delay: number) {
  let base = bobSheets.get(drift);
  if (!base) {
    base = StyleSheet.create({
      bob: {
        animationKeyframes: [
          {
            "0%": { transform: "translateY(0px)" },
            "100%": { transform: `translateY(${-drift}px)` },
          },
        ],
        animationDuration: "2600ms",
        animationTimingFunction: "ease-in-out",
        animationIterationCount: "infinite",
        animationDirection: "alternate",
        animationFillMode: "both",
      } as unknown as ViewStyle,
    }).bob;
    bobSheets.set(drift, base);
  }
  return [base, { animationDelay: `${delay + 600}ms` } as unknown as ViewStyle];
}

// Native uses solid surfaces. On web the soft pools of light sit behind the glass.
const canvas: ViewStyle = {
  backgroundColor: welcomeBg,
  ...(!native && {
    backgroundImage:
      "radial-gradient(ellipse 58% 470px at 88% 0%, #57249596, transparent), radial-gradient(ellipse 62% 380px at 5% 420px, #45148970, transparent), radial-gradient(ellipse 42% 320px at 67% 640px, #9d21742e, transparent)",
  }),
};
// Fade only the edge of the scrolling content. The signup button has its own
// space below the viewport, so it cannot cover links or intercept their taps.
const fade = "linear-gradient(to bottom, black calc(100% - 20px), transparent)";
const scrollFade = {
  maskImage: fade,
  WebkitMaskImage: fade,
  scrollPaddingBottom: 24,
} as ViewStyle;
const glass: ViewStyle = {
  backgroundColor: native ? welcome.glass : welcome.glassWeb,
  borderWidth: 1,
  borderColor: "rgba(220,198,255,.26)",
  ...(!native && {
    backdropFilter: "blur(22px) saturate(155%)",
    WebkitBackdropFilter: "blur(22px) saturate(155%)",
    backgroundImage:
      "linear-gradient(145deg, #ffffff1f, #ffffff05 46%, #b78aff12)",
    boxShadow:
      "inset 0 1px 0 #ffffff38, inset 0 -1px 0 #c6a2ff1f, 0 10px 32px #09031830",
  }),
};
const glassAction: ViewStyle = {
  backgroundColor: theme.welcomeAction.bg,
  borderWidth: 1,
  borderColor: "#c5a1ff99",
  ...(!native && {
    backgroundImage:
      "linear-gradient(175deg, #ffffff2b, transparent 39%), linear-gradient(110deg, #9138f355, #4300cd66 56%, #aa18ce44)",
    boxShadow:
      "inset 0 1px 1px #ffffff80, inset 0 -2px 6px #b277ff66, 0 6px 26px #7825f04d",
  }),
};

/** Light tints keep dark album text readable against the violet canvas. */
function tintedSheet(from: string, to: string): ViewStyle {
  return {
    backgroundColor: from,
    borderColor: "rgba(255,255,255,.5)",
    borderWidth: 1,
    ...(!native && {
      backgroundImage: "linear-gradient(125deg, " + from + ", " + to + ")",
      boxShadow: "inset 0 1px 0 #ffffff66, 0 12px 32px #09031830",
    }),
  };
}
const albumSheet = tintedSheet(...welcome.albumSheet);
const spareSheet = tintedSheet(...welcome.spareSheet);

/** A notification card used as decoration in the illustration. */
function Toast({
  initials,
  tint,
  icon,
  text,
  time,
}: {
  initials?: string;
  tint: string;
  icon?: Glyph;
  text: string;
  time: string;
}) {
  return (
    <View
      style={[
        glass,
        {
          flexDirection: "row",
          alignItems: "center",
          gap: 11,
          borderRadius: radius.card,
          paddingVertical: 11,
          paddingLeft: 11,
          paddingRight: 15,
          maxWidth: 300,
        },
      ]}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 8,
          backgroundColor: tint,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {icon ? (
          <Icon name={icon} color={theme.onBrand} size={18} />
        ) : (
          <Text style={{ color: theme.onBrand, fontWeight: "800" }}>
            {initials}
          </Text>
        )}
      </View>
      <View style={{ flexShrink: 1, gap: 2 }}>
        <Text
          style={{
            color: cream,
            fontWeight: "650" as "600",
            fontSize: 13.5,
            lineHeight: 18,
          }}
        >
          {text}
        </Text>
        <Text style={{ color: theme.faint, fontSize: 11.5 }}>{time}</Text>
      </View>
    </View>
  );
}

/** Slides in from the right like a phone notification, then stays. */
function Popup({
  delay,
  still,
  children,
}: {
  delay: number;
  still: boolean;
  children: React.ReactNode;
}) {
  const enter = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) {
      enter.setValue(1);
      return;
    }
    const run = Animated.sequence([
      Animated.delay(delay),
      Animated.spring(enter, {
        toValue: 1,
        friction: 8,
        tension: 70,
        useNativeDriver: native,
      }),
    ]);
    run.start();
    return () => run.stop();
  }, [still, delay, enter]);
  return (
    <Animated.View
      style={{
        opacity: enter.interpolate({
          inputRange: [0, 0.5, 1],
          outputRange: [0, 1, 1],
          extrapolate: "clamp",
        }),
        transform: [
          {
            translateX: enter.interpolate({
              inputRange: [0, 1],
              outputRange: [56, 0],
            }),
          },
          {
            scale: enter.interpolate({
              inputRange: [0, 1],
              outputRange: [0.9, 1],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

/** Decorative only: screen readers skip the illustration. */
const hidden = {
  "aria-hidden": true,
  accessibilityElementsHidden: true,
  importantForAccessibility: "no-hide-descendants" as const,
};

/** Overlap full-width siblings in one flex row. All contribute to its
 * height, even when a longer translation or larger text wraps. */
function SlideStack({
  active,
  children,
}: {
  active: number;
  children: React.ReactElement[];
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      {children.map((child, i) => (
        <View
          key={child.key ?? i}
          {...(i !== active ? hidden : {})}
          pointerEvents={i === active ? "auto" : "none"}
          style={{
            width: "100%",
            flexShrink: 0,
            marginLeft: i === 0 ? 0 : "-100%",
            opacity: i === active ? 1 : 0,
          }}
        >
          {child}
        </View>
      ))}
    </View>
  );
}

/** Two demo notifications that arrive one after the other. */
function Popups({ t, still }: { t: Strings; still: boolean }) {
  return (
    <View {...hidden} style={{ gap: 10, alignItems: "flex-start" }}>
      <Popup delay={900} still={still}>
        <Toast
          initials={t.toastOfferInitial}
          tint={cream}
          text={t.toastOffer}
          time={t.toastNow}
        />
      </Popup>
      <Popup delay={2100} still={still}>
        <Toast
          initials={t.toastMatchInitial}
          tint={album.lime}
          text={t.toastMatch}
          time={t.toastAgo}
        />
      </Popup>
    </View>
  );
}

/**
 * Phones: one demo notification at a time, swapping every few seconds, so the
 * two cards do not stack under the album. The first one stays with reduced motion.
 */
function RotatingToast({ t, still }: { t: Strings; still: boolean }) {
  const [index, setIndex] = useState(0);
  const fade = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) {
      fade.setValue(1);
      setIndex(0);
      return;
    }
    let live = true;
    let next = 0;
    const cycle = () =>
      Animated.sequence([
        Animated.timing(fade, {
          toValue: 1,
          duration: 350,
          useNativeDriver: native,
        }),
        Animated.delay(3200),
        Animated.timing(fade, {
          toValue: 0,
          duration: 300,
          useNativeDriver: native,
        }),
      ]).start(({ finished }) => {
        if (!live || !finished) return;
        next = (next + 1) % 2;
        setIndex(next);
        cycle();
      });
    const timer = setTimeout(cycle, 900);
    return () => {
      live = false;
      clearTimeout(timer);
      fade.stopAnimation();
    };
  }, [still, fade]);
  return (
    <View
      {...hidden}
      style={{ alignItems: "center", justifyContent: "center", minHeight: 68 }}
    >
      <Animated.View
        style={{
          width: "100%",
          maxWidth: 300,
          opacity: fade,
          transform: [
            {
              translateY: fade.interpolate({
                inputRange: [0, 1],
                outputRange: [8, 0],
              }),
            },
          ],
        }}
      >
        <SlideStack active={index}>
          <Toast
            initials={t.toastOfferInitial}
            tint={cream}
            text={t.toastOffer}
            time={t.toastNow}
          />
          <Toast
            initials={t.toastMatchInitial}
            tint={album.lime}
            text={t.toastMatch}
            time={t.toastAgo}
          />
        </SlideStack>
      </Animated.View>
    </View>
  );
}

/** Mint for spare badges (the album prop below shadows the palette name). */
const mint = album.lime;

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

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ""));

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
function AlbumCarousel({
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

/** Pack, stickers, the album carousel and a notification. The artwork is decorative. */
function Scene({
  t,
  lang,
  width,
  still,
  compact,
}: {
  t: Strings;
  lang: Language;
  width: number;
  still: boolean;
  compact: boolean;
}) {
  if (compact)
    return (
      <View style={{ width, alignItems: "center", gap: 4 }}>
        <View {...hidden}>
          <Float still={still} drift={5}>
            <PackScene width={Math.min(width, 274)} />
          </Float>
        </View>
        <Float still={still} delay={300} drift={0} style={{ marginTop: -26 }}>
          <View>
            <AlbumCarousel
              t={t}
              lang={lang}
              width={Math.min(width, 380)}
              still={still}
            />
          </View>
        </Float>
        <View style={{ marginTop: 12, width: "100%" }}>
          <RotatingToast t={t} still={still} />
        </View>
      </View>
    );
  const card = Math.min(360, width * 0.56);
  return (
    <View style={{ width, height: Math.max(card * 0.84 + 150, card + 90) }}>
      <View {...hidden} style={{ position: "absolute", right: 0, top: -10 }}>
        <Float still={still} delay={250} drift={7}>
          <PackScene width={Math.min(330, width - card + 90)} />
        </Float>
      </View>
      <View
        style={{
          position: "absolute",
          left: card + 14,
          top: card * 0.84,
          width: 310,
        }}
      >
        <Popups t={t} still={still} />
      </View>
      <Float
        still={still}
        drift={0}
        style={{ position: "absolute", left: 0, top: 30 }}
      >
        <AlbumCarousel t={t} lang={lang} width={card} still={still} />
      </Float>
    </View>
  );
}

function Logo({
  size = 21,
  tagline,
  home,
}: {
  size?: number;
  tagline?: string;
  /** Pressing the logo opens the start of the welcome page. */
  home: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={expo.name}
      onPress={home}
      style={[
        s.row,
        {
          gap: 6,
          flexWrap: "nowrap",
          flexShrink: tagline ? 1 : 0,
          minHeight: 44,
        },
      ]}
    >
      <Mark />
      <View style={{ flexShrink: 1, gap: 2 }}>
        <Text
          numberOfLines={1}
          style={[s.logo, { color: cream, fontSize: size }]}
        >
          {expo.name}
        </Text>
        {!!tagline && (
          <Text style={{ color: secondary, fontSize: 13.5, lineHeight: 18 }}>
            {tagline}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

function HeaderPill({
  icon,
  label,
  accessibilityLabel,
  onPress,
}: {
  icon: "globe" | "profile";
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({
        pressed,
        hovered,
      }: {
        pressed: boolean;
        hovered?: boolean;
      }) => [
        s.pill,
        motion,
        glass,
        { paddingHorizontal: 11 },
        hovered && { backgroundColor: theme.surfaceStrong },
        pressed && { opacity: 0.6 },
      ]}
    >
      <Icon name={icon} size={16} color={cream} />
      <Text style={{ color: cream, fontWeight: "700", fontSize: 13 }}>
        {label}
      </Text>
    </Pressable>
  );
}

function LanguagePill({ t, toggle }: { t: Strings; toggle: () => void }) {
  return (
    <HeaderPill
      icon="globe"
      label={t.shortLanguage}
      accessibilityLabel={t.otherLanguage}
      onPress={toggle}
    />
  );
}

function Headline({
  t,
  size,
  centered = false,
}: {
  t: Strings;
  size: number;
  centered?: boolean;
}) {
  return (
    <Text
      accessibilityRole="header"
      style={{
        color: cream,
        fontSize: size,
        maxWidth: size * 9.5,
        alignSelf: centered ? "center" : "flex-start",
        textAlign: centered ? "center" : "left",
        lineHeight: Math.round(size * 1.13),
        fontWeight: "700",
        letterSpacing: -size * 0.03,
      }}
    >
      {t.welcomeHeadlineLead}
      {"\n"}
      <Text style={{ color: pearl }}>{t.welcomeHeadlineEnd}</Text>
    </Text>
  );
}

/** Welcome heading, the sign-in form and the legal footer, in a card. */
function FormPane({
  lang,
  t,
  wide,
  still,
  request,
  contact,
}: {
  contact: () => void;
  lang: Language;
  t: Strings;
  wide: boolean;
  still: boolean;
  request?: { mode: "login" | "signup"; n: number };
}) {
  // The documents open over the form, so nothing typed is lost.
  const [reading, read] = useState<LegalDoc | null>(null);
  return (
    <Float
      still={still}
      drift={0}
      delay={150}
      style={wide ? { flex: 1 } : undefined}
    >
      <View
        style={[
          glass,
          {
            flex: wide ? 1 : undefined,
            gap: 20,
            width: "100%",
            maxWidth: 460,
            alignSelf: "center",
            borderRadius: 26,
            padding: wide ? 30 : 22,
          },
        ]}
      >
        <View style={{ gap: 6 }}>
          <Text
            style={{
              color: cream,
              fontSize: wide ? 26 : 22,
              fontWeight: "700",
              letterSpacing: -0.6,
            }}
          >
            {t.welcomeTitle}
          </Text>
          <Text style={[s.muted, { fontSize: 14.5, lineHeight: 21 }]}>
            {t.welcomeAccount}
          </Text>
        </View>
        <Access lang={lang} plain request={request} />
        <View style={{ gap: 6, marginTop: wide ? "auto" : undefined }}>
          <LegalLinks lang={lang} open={read} contact={contact} />
        </View>
        <LegalDialog doc={reading} lang={lang} close={() => read(null)} />
      </View>
    </Float>
  );
}

function Features({ t, wide = false }: { t: Strings; wide?: boolean }) {
  const points: [Glyph, string, string][] = [
    ["trades", t.welcomeAlbumsTitle, t.welcomeAlbums],
    ["chat", t.welcomeChatTitle, t.welcomeChat],
  ];
  const iconBox = (icon: Glyph) => (
    <View
      style={{
        width: 40,
        height: 40,
        borderRadius: 8,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(177,130,255,0.16)",
        borderWidth: 1,
        borderColor: "rgba(210,179,255,0.22)",
      }}
    >
      <Icon name={icon} color={welcome.accent} size={19} />
    </View>
  );
  return (
    <View
      style={{
        width: "100%",
        maxWidth: 820,
        alignSelf: "center",
        gap: wide ? 22 : 14,
      }}
    >
      <Text
        accessibilityRole="header"
        style={[
          s.section,
          { color: cream },
          wide && { fontSize: 30, fontWeight: "800", textAlign: "center" },
        ]}
      >
        {t.welcomeFeatures}
      </Text>
      <View
        style={[
          glass,
          { borderRadius: radius.sheet, paddingHorizontal: wide ? 26 : 16 },
        ]}
      >
        {points.map(([icon, title, text], i) => (
          <View
            key={title}
            style={{
              flexDirection: "row",
              gap: 14,
              paddingVertical: 16,
              borderTopWidth: i ? 1 : 0,
              borderTopColor: "rgba(214,191,255,0.18)",
            }}
          >
            {iconBox(icon)}
            <View style={{ flex: 1, gap: 3 }}>
              <Text
                accessibilityRole="header"
                style={{
                  color: cream,
                  fontSize: wide ? 18 : 15.5,
                  fontWeight: "800",
                }}
              >
                {title}
              </Text>
              <Text
                style={{
                  color: secondary,
                  fontSize: wide ? 16 : 14,
                  lineHeight: wide ? 24 : 20,
                }}
              >
                {text}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

/** App screenshots taken from a guest build with synthetic stock. */
const screens: Record<
  "home" | "album" | "pack",
  Record<Language, ImageSourcePropType>
> = {
  home: {
    en: require("../assets/screens/app-home-en.webp"),
    el: require("../assets/screens/app-home-el.webp"),
  },
  album: {
    en: require("../assets/screens/app-album-en.webp"),
    el: require("../assets/screens/app-album-el.webp"),
  },
  pack: {
    en: require("../assets/screens/app-pack-en.webp"),
    el: require("../assets/screens/app-pack-el.webp"),
  },
};
/** Screenshot size in CSS pixels (390 wide, cropped below the guest header). */
const shotRatio = 785 / 390;

/** True once the element has scrolled into view (always on native or still). */
function useInView(still: boolean) {
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const [seen, setSeen] = useState(native || still);
  useEffect(() => {
    if (seen) return;
    const node = ref.current as unknown as Element | null;
    if (!node || typeof IntersectionObserver === "undefined") {
      setSeen(true);
      return;
    }
    const watch = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          watch.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    watch.observe(node);
    return () => watch.disconnect();
  }, [seen]);
  return [ref, seen] as const;
}

/** Rises and fades in once `show` turns true. */
function Reveal({
  show,
  delay,
  still,
  children,
}: {
  show: boolean;
  delay: number;
  still: boolean;
  children: React.ReactNode;
}) {
  const enter = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) {
      enter.setValue(1);
      return;
    }
    if (!show) return;
    const run = Animated.sequence([
      Animated.delay(delay),
      Animated.timing(enter, {
        toValue: 1,
        duration: 650,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: native,
      }),
    ]);
    run.start();
    return () => run.stop();
  }, [show, still, delay, enter]);
  return (
    <Animated.View
      style={{
        opacity: enter,
        transform: [
          {
            translateY: enter.interpolate({
              inputRange: [0, 1],
              outputRange: [36, 0],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

/** A generic phone: dark bezel, rounded screen and a small camera pill. */
function Phone({
  source,
  width,
  label,
}: {
  source: ImageSourcePropType;
  width: number;
  label: string;
}) {
  const bezel = Math.round(width * 0.035);
  const radius = Math.round(width * 0.16);
  const screen = width - bezel * 2;
  const bar = Math.round(width * 0.1);
  return (
    <View
      style={{
        width,
        padding: bezel,
        borderRadius: radius,
        backgroundColor: welcome.device,
        borderWidth: 1,
        borderColor: welcome.deviceEdge,
        shadowColor: "#000",
        shadowOpacity: 0.45,
        shadowRadius: 36,
        shadowOffset: { width: 0, height: 22 },
        elevation: 10,
      }}
    >
      <View
        style={{
          width: screen,
          borderRadius: radius - bezel,
          overflow: "hidden",
          backgroundColor: welcomeBg,
          paddingTop: bar,
        }}
      >
        <Image
          source={source}
          accessibilityRole="image"
          accessibilityLabel={label}
          resizeMode="cover"
          style={{ width: screen, height: Math.round(screen * shotRatio) }}
        />
      </View>
      <View
        style={{
          position: "absolute",
          top: bezel + bar * 0.28,
          left: (width - width * 0.28) / 2,
          width: width * 0.28,
          height: bar * 0.5,
          borderRadius: 999,
          backgroundColor: welcome.device,
        }}
      />
    </View>
  );
}

/** Three app screens in phone frames, revealed as the visitor scrolls. */
function Phones({
  t,
  lang,
  width,
  row,
  still,
}: {
  t: Strings;
  lang: Language;
  width: number;
  row: boolean;
  still: boolean;
}) {
  const [ref, seen] = useInView(still);
  const items: [keyof typeof screens, string, string][] = [
    ["home", t.phoneHomeTitle, t.phoneHome],
    ["album", t.phoneAlbumTitle, t.phoneAlbum],
    ["pack", t.phonePackTitle, t.phonePack],
  ];
  const gap = row ? 40 : 18;
  const phone = row
    ? Math.min(260, (width - gap * 2) / 3)
    : Math.min(236, Math.round(width * 0.66));
  const cards = items.map(([key, title, text], i) => (
    <Reveal key={key} show={seen} delay={i * 160} still={still}>
      <View style={{ width: phone, gap: 14, alignItems: "center" }}>
        <Phone source={screens[key][lang]} width={phone} label={title} />
        <View style={{ gap: 4, paddingHorizontal: 4 }}>
          <Text
            style={{
              color: cream,
              fontSize: 16,
              fontWeight: "700",
              textAlign: "center",
            }}
          >
            {title}
          </Text>
          <Text
            style={[
              s.muted,
              { fontSize: 14, lineHeight: 20, textAlign: "center" },
            ]}
          >
            {text}
          </Text>
        </View>
      </View>
    </Reveal>
  ));
  return (
    <View
      ref={ref}
      accessibilityLabel={t.phonesLabel}
      style={{ gap: row ? 36 : 20 }}
    >
      <Text
        accessibilityRole="header"
        style={
          row
            ? {
                color: cream,
                fontSize: 34,
                fontWeight: "800",
                textAlign: "center",
              }
            : s.section
        }
      >
        {t.phonesTitle}
      </Text>
      {row ? (
        <View
          style={{
            flexDirection: "row",
            justifyContent: "center",
            gap,
          }}
        >
          {cards}
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={phone + gap}
          decelerationRate="fast"
          style={{ marginHorizontal: -20 }}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingBottom: 30,
            gap,
          }}
        >
          {cards}
        </ScrollView>
      )}
    </View>
  );
}

type Jump = "about" | "spares" | "contact";

/** Section links: text in the desktop header, a chip row on phones. */
/** Section links in the desktop header. */
function NavLinks({ t, jump }: { t: Strings; jump: (to: Jump) => void }) {
  const links: [Jump, string][] = [
    ["about", t.navAbout],
    ["spares", t.navSpares],
    ["contact", t.navContact],
  ];
  const items = links.map(([key, label]) => (
    <Pressable
      key={key}
      accessibilityRole="link"
      onPress={() => jump(key)}
      style={({
        pressed,
        hovered,
      }: {
        pressed: boolean;
        hovered?: boolean;
      }) => [
        motion,
        {
          minHeight: 44,
          justifyContent: "center",
          paddingHorizontal: 4,
          borderRadius: 8,
        },
        hovered && { opacity: 0.75 },
        pressed && { opacity: 0.6 },
      ]}
    >
      <Text
        style={{
          color: secondary,
          fontSize: 14.5,
          fontWeight: "600",
        }}
      >
        {label}
      </Text>
    </Pressable>
  ));
  return (
    <View
      accessibilityRole="navigation"
      accessibilityLabel={t.navLabel}
      style={[s.row, { gap: 22, flexWrap: "nowrap" }]}
    >
      {items}
    </View>
  );
}

/** Live albums only: the demo fixtures never appear on the public page. */
const liveAlbums = homeAlbums.filter((a) => a.status === "live");

/** Public spare totals per live album. Asking for a sticker needs an account. */
function Spares({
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
          rows: [...rows].sort(
            (a, b) => b.collectors - a.collectors || b.spares - a.spares,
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
  // Browsing shows sticker numbers only, a fixed few, however many spares
  // exist; the rest are behind sign-up. Searching shows detailed cards.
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
  const shown = q ? searched : rows.slice(0, limit);
  const empty = ready && !ready.failed && !q && !rows.length;
  const label = (row: PublicSpare) => {
    const name = current.sticker(row.code)?.name ?? "";
    const count = row.collectors ? t.sparesSome : t.sparesNoneYet;
    const shown = displayCode(current, row.code);
    return `${shown} ${name}, ${count}. ${t.sparesAsk.replace("{code}", shown)}`;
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
              onPress={() => setAlbumId(a.id)}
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
          placeholder={t.sparesSearchShort}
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
              {t.sparesLegend}
            </Text>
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
                        extraVariant(current, row.code)?.rarity === "superRare"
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
                        extraVariant(current, row.code)?.rarity === "superRare"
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
                        extraVariant(current, row.code)?.rarity === "superRare"
                          ? extraRarity.superRare.bodyInk
                          : extraVariant(current, row.code)
                            ? extraRarity.rare.ink
                            : paper.ink,
                      fontWeight: "800",
                      fontSize: 15,
                    }}
                  >
                    {displayCode(current, row.code)}
                  </Text>
                </Pressable>
              ))}
            </View>
            {rows.length > limit && (
              <Pressable
                accessibilityRole="button"
                onPress={() => start("signup")}
                style={{
                  alignSelf: "flex-start",
                  minHeight: 44,
                  justifyContent: "center",
                }}
              >
                <Text
                  testID="spares-more"
                  style={{
                    color: welcome.cardInk,
                    fontWeight: "800",
                    textDecorationLine: "underline",
                  }}
                >
                  {t.sparesMoreSignup.replace(
                    "{n}",
                    String(rows.length - limit),
                  )}
                </Text>
              </Pressable>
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
                const count = row.collectors ? t.sparesSome : t.sparesNoneYet;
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

function PrimaryCta({
  label,
  onPress,
  floating = false,
}: {
  floating?: boolean;
  label: string;
  onPress: () => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const showArrow = width / fontScale >= 360;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({
        pressed,
        hovered,
      }: {
        pressed: boolean;
        hovered?: boolean;
      }) => [
        motion,
        {
          alignSelf: "center",
          width: "100%",
          maxWidth: floating ? 360 : 420,
          flexDirection: "row",
          justifyContent: "center",
          alignItems: "center",
          gap: 10,
          ...glassAction,
          borderRadius: floating ? 28 : 19,
          minHeight: floating ? 50 : 54,
          paddingVertical: floating ? 12 : 14,
          paddingHorizontal: 16,
        },
        hovered && { backgroundColor: theme.welcomeAction.hover },
        pressed && { backgroundColor: theme.welcomeAction.pressed },
      ]}
    >
      <Text
        style={{
          flexShrink: 1,
          textAlign: "center",
          color: theme.welcomeAction.fg,
          fontWeight: "800",
          fontSize: showArrow ? 16 : 15,
        }}
      >
        {label}
      </Text>
      {showArrow && (
        <Icon name="arrow" color={theme.welcomeAction.fg} size={19} />
      )}
    </Pressable>
  );
}

/** The owner's story: first paragraph, then the rest. */
function About({ t, wide }: { t: Strings; wide: boolean }) {
  const [open, setOpen] = useState(false);
  const shown = open ? t.aboutBody : t.aboutBody.slice(0, 1);
  return (
    <View
      style={[
        glass,
        {
          borderRadius: radius.sheet,
          padding: wide ? 40 : 22,
          gap: 12,
          alignItems: "flex-start",
          maxWidth: 820,
          alignSelf: wide ? "center" : "stretch",
          width: "100%",
        },
      ]}
    >
      <Mark />
      <Text
        accessibilityRole="header"
        style={
          wide
            ? { color: cream, fontSize: 30, fontWeight: "800" }
            : { color: cream, fontSize: 19, fontWeight: "800" }
        }
      >
        {t.aboutTitle}
      </Text>
      {shown.map((text) => (
        <Text
          key={text}
          style={{
            color: secondary,
            fontSize: wide ? 17 : 15.5,
            lineHeight: wide ? 27 : 24,
            maxWidth: 680,
          }}
        >
          {text}
        </Text>
      ))}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={({ pressed }) => [
          { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
          pressed && { opacity: 0.6 },
        ]}
      >
        <Text
          style={{
            color: welcome.accent,
            fontWeight: "800",
            fontSize: 15,
            textDecorationLine: "underline",
          }}
        >
          {open ? t.aboutLess : t.aboutMore}
        </Text>
      </Pressable>
    </View>
  );
}

function Footer({
  lang,
  t,
  go,
}: {
  lang: Language;
  t: Strings;
  go: (tab: Tab) => void;
}) {
  return (
    <View
      accessibilityRole="contentinfo"
      style={{
        borderTopWidth: 1,
        borderTopColor: theme.line,
        paddingTop: 22,
        paddingBottom: 30,
        gap: 8,
        alignItems: "center",
      }}
    >
      <LegalLinks lang={lang} open={go} contact={() => go("contact")} />
      {[t.footerCreated, t.footerRights, t.footerUnofficial].map((line) => (
        <Text
          key={line}
          style={{ color: theme.faint, fontSize: 12.5, textAlign: "center" }}
        >
          {line}
        </Text>
      ))}
    </View>
  );
}

/** Signed-out landing page: what Tradio does, then sign in or sign up. */
export function Welcome({
  lang,
  t,
  bar,
  tab,
  go,
  back,
  toggle,
}: {
  lang: Language;
  t: Strings;
  bar: React.ReactNode;
  tab: Tab;
  go: (tab: Tab) => void;
  back: () => void;
  toggle: () => void;
}) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const wide = width >= 960;
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const sectionAt = useRef({ about: 0, spares: 0 });
  const ctaEnd = useRef(0);
  const [sticky, setSticky] = useState(false);
  const [request, setRequest] = useState<{
    mode: "login" | "signup";
    n: number;
  }>();
  const account = tab === "login" || tab === "signup" ? tab : undefined;
  // Desktop keeps the form beside the headline: #login and #signup pick its tab.
  useEffect(() => {
    if (!wide || !account) return;
    setRequest((r) => ({ mode: account, n: (r?.n ?? 0) + 1 }));
    scroller.current?.scrollTo({ y: 0, animated: !still });
  }, [wide, account, still]);
  const phoneRequest = useMemo(
    () => (account ? { mode: account, n: 0 } : undefined),
    [account],
  );
  if (tab === "contact")
    return (
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1 }}
      >
        {bar}
        <View style={s.body}>
          <Contact lang={lang} back={() => go("home")} />
        </View>
      </ScrollView>
    );
  if (tab === "terms" || tab === "privacy")
    return (
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        {bar}
        <View style={s.body}>
          <LegalPage doc={tab} lang={lang} back={() => go("home")} />
          <LegalLinks lang={lang} open={go} />
        </View>
      </ScrollView>
    );
  const frame = Math.min(width, 1240);
  const pad = wide ? 40 : 20;
  // Phones open the account screens; wide screens show the form at the top.
  const start = (mode: "login" | "signup") => {
    if (!wide) return go(mode);
    setRequest((r) => ({ mode, n: (r?.n ?? 0) + 1 }));
    scroller.current?.scrollTo({ y: 0, animated: !still });
  };
  const jump = (to: Jump) => {
    if (to === "contact") return go("contact");
    scroller.current?.scrollTo({
      y: Math.max(0, sectionAt.current[to] - 16),
      animated: !still,
    });
  };
  const home = () => {
    if (tab !== "home") return go("home");
    scroller.current?.scrollTo({ y: 0, animated: !still });
  };
  const mark =
    (to: "about" | "spares") =>
    (e: { nativeEvent: { layout: { y: number } } }) =>
      (sectionAt.current[to] = e.nativeEvent.layout.y);
  const top = (
    <View
      style={[
        s.between,
        {
          flexWrap: "nowrap",
          paddingHorizontal: pad,
          paddingVertical: wide ? 22 : 16,
        },
      ]}
    >
      <Logo
        size={wide ? 21 : 19}
        tagline={wide ? t.welcomeTagline : undefined}
        home={home}
      />
      <View style={[s.row, { gap: 28, flexWrap: "nowrap" }]}>
        <NavLinks t={t} jump={jump} />
        <LanguagePill t={t} toggle={toggle} />
      </View>
    </View>
  );
  if (wide) {
    const left = (frame - pad * 2 - 64) * 0.54;
    return (
      <ScrollView
        ref={scroller}
        keyboardShouldPersistTaps="handled"
        style={canvas}
        contentContainerStyle={{ flexGrow: 1 }}
      >
        <View style={{ width: frame, alignSelf: "center" }}>
          {top}
          <View
            style={{
              flexDirection: "row",
              gap: 64,
              paddingHorizontal: pad,
              paddingTop: 36,
              paddingBottom: 72,
              alignItems: "stretch",
            }}
          >
            <View
              style={{ width: left, gap: 22, justifyContent: "space-between" }}
            >
              <View style={{ gap: 22 }}>
                <Float still={still} drift={0} delay={80}>
                  <Headline
                    t={t}
                    size={Math.min(left / 9.5, lang === "el" ? 54 : 62)}
                  />
                </Float>
                <Float still={still} drift={0} delay={160}>
                  <Text
                    style={{
                      color: secondary,
                      fontSize: 18,
                      lineHeight: 28,
                      maxWidth: 520,
                    }}
                  >
                    {t.welcomeIntro}
                  </Text>
                </Float>
              </View>
              <View style={{ marginTop: 18 }}>
                <Scene
                  t={t}
                  lang={lang}
                  width={left}
                  still={still}
                  compact={false}
                />
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <FormPane
                contact={() => go("contact")}
                lang={lang}
                t={t}
                wide
                still={still}
                request={request}
              />
            </View>
          </View>
          <View
            style={{ paddingHorizontal: pad, paddingBottom: 88 }}
            onLayout={mark("spares")}
          >
            <Spares lang={lang} t={t} wide start={start} />
          </View>
          <View style={{ paddingHorizontal: pad, paddingBottom: 88 }}>
            <Phones
              t={t}
              lang={lang}
              width={frame - pad * 2}
              row
              still={still}
            />
          </View>
          <View style={{ paddingHorizontal: pad, paddingBottom: 72 }}>
            <Features t={t} wide />
          </View>
          <View
            style={{ paddingHorizontal: pad, paddingBottom: 72 }}
            onLayout={mark("about")}
          >
            <About t={t} wide />
          </View>
          <View style={{ paddingHorizontal: pad }}>
            <Footer lang={lang} t={t} go={go} />
          </View>
        </View>
      </ScrollView>
    );
  }
  const phoneTop = (withSignIn: boolean) => (
    <View
      style={[
        s.between,
        { flexWrap: "nowrap", paddingHorizontal: pad, paddingVertical: 16 },
      ]}
    >
      <Logo size={19} home={home} />
      <View style={[s.row, { gap: 8, flexWrap: "nowrap" }]}>
        <LanguagePill t={t} toggle={toggle} />
        {withSignIn && (
          <HeaderPill
            icon="profile"
            label={t.signInShort}
            onPress={() => start("login")}
          />
        )}
      </View>
    </View>
  );
  const column = Math.min(width, 560) - pad * 2;
  // Phones: sign in and sign up on their own screen, with Back to the page.
  if (account)
    return (
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={canvas}
        contentContainerStyle={{
          flexGrow: 1,
          paddingBottom: 24 + insets.bottom,
        }}
      >
        <View style={{ width: "100%", maxWidth: 560, alignSelf: "center" }}>
          {phoneTop(false)}
          <View style={{ paddingHorizontal: 10, marginBottom: 20 }}>
            <BackButton lang={lang} action={back} />
          </View>
          <View style={{ paddingHorizontal: 12 }}>
            <FormPane
              contact={() => go("contact")}
              lang={lang}
              t={t}
              wide={false}
              still={still}
              request={phoneRequest}
            />
          </View>
        </View>
      </ScrollView>
    );
  const signIn = (
    <View style={[s.row, { justifyContent: "center", gap: 6 }]}>
      <Text style={{ color: secondary, fontSize: 14.5 }}>{t.haveAccount}</Text>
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
            fontSize: 14.5,
            fontWeight: "800",
            textDecorationLine: "underline",
          }}
        >
          {t.signInShort}
        </Text>
      </Pressable>
    </View>
  );
  return (
    <View style={[canvas, { flex: 1 }]}>
      <ScrollView
        ref={scroller}
        keyboardShouldPersistTaps="handled"
        style={sticky && !native ? scrollFade : undefined}
        scrollEventThrottle={64}
        onScroll={(e) => {
          const past = e.nativeEvent.contentOffset.y > ctaEnd.current;
          if (past !== sticky) setSticky(past);
        }}
        contentContainerStyle={{ flexGrow: 1 }}
      >
        <View style={{ width: "100%", maxWidth: 560, alignSelf: "center" }}>
          <View
            onLayout={({ nativeEvent: { layout } }) => {
              ctaEnd.current = layout.height;
            }}
          >
            {phoneTop(true)}
            <View style={{ paddingHorizontal: pad, gap: 18, paddingTop: 26 }}>
              <Headline t={t} centered size={Math.min(43, column / 9.5)} />
              <Text
                style={{
                  textAlign: "center",
                  alignSelf: "center",
                  maxWidth: 420,
                  color: secondary,
                  fontSize: 16,
                  lineHeight: 24,
                }}
              >
                {t.welcomeIntro}
              </Text>
              <View style={{ gap: 14, marginTop: 4 }}>
                <PrimaryCta
                  label={t.sparesCta}
                  onPress={() => start("signup")}
                />
                {signIn}
              </View>
            </View>
          </View>
          <View style={{ paddingHorizontal: pad, paddingTop: 18 }}>
            <Scene t={t} lang={lang} width={column} still={still} compact />
          </View>
          <View style={{ paddingHorizontal: pad, paddingTop: 32 }}>
            <Spares lang={lang} t={t} wide={false} start={start} />
          </View>
          <View style={{ paddingHorizontal: pad, paddingTop: 28 }}>
            <Phones
              t={t}
              lang={lang}
              width={column}
              row={false}
              still={still}
            />
          </View>
          <View style={{ paddingHorizontal: pad, paddingTop: 32 }}>
            <Features t={t} />
          </View>
          <View style={{ paddingHorizontal: pad, paddingTop: 32 }}>
            <About t={t} wide={false} />
          </View>
          <View
            style={{
              paddingHorizontal: pad,
              paddingTop: 32,
              paddingBottom: 4,
            }}
          >
            <Footer lang={lang} t={t} go={go} />
          </View>
        </View>
      </ScrollView>
      {sticky && (
        <View
          style={{
            paddingHorizontal: pad,
            paddingTop: 10,
            paddingBottom: 18 + insets.bottom,
          }}
        >
          <PrimaryCta
            floating
            label={t.sparesCta}
            onPress={() => start("signup")}
          />
        </View>
      )}
    </View>
  );
}

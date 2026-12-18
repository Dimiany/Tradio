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
import { albumTitle, catalogue, shelf, type Album } from "./catalogue";
import { foldSearch } from "./domain";
import { Access } from "./AccountPanel";
import type { Language, Strings } from "./copy";
import { Contact } from "./RequestScreens";
import { LegalDialog, LegalLinks, LegalPage } from "./Legal";
import type { LegalDoc } from "./legalCopy";
import type { Tab } from "./Navigation";
import { PackScene } from "./PackScene";
import { fetchAlbumSpares, type PublicSpare } from "./publicStats";
import { album, glass, motion, styles as s, theme } from "./styles";
import { BackButton, CtaGradient, Icon, Mark, type Glyph } from "./ui";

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

/**
 * Solid panel with a brighter top edge. It used to be frosted glass
 * (backdrop-filter), which flashed light patches in Edge while the artwork
 * behind it moved; the solid fill is the glass colour over the page.
 */
const panel: ViewStyle = {
  backgroundColor: "#172233",
  borderWidth: 1,
  borderColor: theme.line,
  borderTopColor: theme.edgeTop,
  shadowColor: "#000",
  shadowOpacity: 0.4,
  shadowRadius: 40,
  shadowOffset: { width: 0, height: 20 },
  elevation: 8,
};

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
        panel,
        {
          flexDirection: "row",
          alignItems: "center",
          gap: 11,
          borderRadius: 18,
          paddingVertical: 11,
          paddingLeft: 11,
          paddingRight: 15,
          maxWidth: 300,
          backgroundColor: "rgba(19,32,56,0.78)",
        },
      ]}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 11,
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
            color: theme.ink,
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

/** Two demo notifications that arrive one after the other. */
function Popups({ t, still }: { t: Strings; still: boolean }) {
  return (
    <View {...hidden} style={{ gap: 10, alignItems: "flex-start" }}>
      <Popup delay={900} still={still}>
        <Toast
          initials={t.toastOfferInitial}
          tint={theme.ink}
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
        {index === 0 ? (
          <Toast
            initials={t.toastOfferInitial}
            tint={theme.ink}
            text={t.toastOffer}
            time={t.toastNow}
          />
        ) : (
          <Toast
            initials={t.toastMatchInitial}
            tint={album.lime}
            text={t.toastMatch}
            time={t.toastAgo}
          />
        )}
      </Animated.View>
    </View>
  );
}

/** Mint for spare badges (the album prop below shadows the palette name). */
const mint = album.lime;

/** Six by three sticker slots: collected, missing and spare. */
const slots = [1, 1, 0, 1, 2, 1, 1, 0, 1, 1, 1, 0, 0, 1, 1, 2, 1, 1];

/** Newly released albums: first on the welcome page, with a "New" tag. */
const fresh = new Set(["euroleague-2026-27"]);
/** Albums shown on the welcome page: new ones first, then catalogue order, up to four. */
const showcase = catalogue
  .filter((a) => a.status !== "demo")
  .sort((a, b) => Number(fresh.has(b.id)) - Number(fresh.has(a.id)))
  .slice(0, 4);

/** Sample numbers for an album whose checklist is not out yet. */
const placeholderCodes = Array.from({ length: 18 }, (_, i) => String(i + 1));

/** Eighteen real codes from the first section long enough, else the first ones. */
function sampleCodes(album: Album) {
  const section = album.sections.find((x) => x.codes.length >= 18);
  return (section ? section.codes : album.codes).slice(0, 18);
}

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ""));

/** One album page in a card: real codes, sample progress. */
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
  const tile = Math.floor((width - 44 - gap * 5) / 6);
  const soon = album.status === "coming-soon";
  const total = album.baseCodes.length;
  const owned = Math.round(total * (0.72 - shift * 0.11));
  const spares = Math.round(total * 0.04);
  const pct = total ? Math.round((owned / total) * 100) : 0;
  // Albums without a checklist yet show placeholder numbers, not question marks.
  const codes = soon ? placeholderCodes : sampleCodes(album);
  return (
    <View style={[panel, { width, borderRadius: 24, padding: 20, gap: 14 }]}>
      <View style={[s.between, { flexWrap: "nowrap", minHeight: 48 }]}>
        <View style={{ gap: 2, flexShrink: 1 }}>
          <Text
            numberOfLines={1}
            style={{ color: theme.ink, fontWeight: "700", fontSize: 15 }}
          >
            {albumTitle(album, lang)}
          </Text>
          <Text style={{ color: theme.muted, fontSize: 12.5 }}>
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
        {soon ? (
          <View
            style={{
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 999,
              backgroundColor: theme.noticeBg,
            }}
          >
            <Text
              style={{
                color: theme.noticeInk,
                fontSize: 12,
                fontWeight: "700",
              }}
            >
              {t.comingSoon}
            </Text>
          </View>
        ) : fresh.has(album.id) ? (
          <View
            style={{
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 999,
              backgroundColor: theme.limeSoft,
            }}
          >
            <Text
              style={{ color: theme.limeInk, fontSize: 12, fontWeight: "800" }}
            >
              {t.newAlbum}
            </Text>
          </View>
        ) : (
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              borderWidth: 5,
              borderColor: theme.ink,
              borderLeftColor: "rgba(255,255,255,0.14)",
              alignItems: "center",
              justifyContent: "center",
              transform: [{ rotate: "-20deg" }],
            }}
          >
            <Text
              style={{
                color: theme.ink,
                fontSize: 11.5,
                fontWeight: "800",
                transform: [{ rotate: "20deg" }],
              }}
            >
              {pct}%
            </Text>
          </View>
        )}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap }}>
        {slots.map((base, i) => {
          const v = slots[(i + shift * 5) % slots.length] ?? base;
          const code = codes[i];
          const [, prefix, number] = code?.match(/^([A-Z]+)\s*(\d+)$/) ?? [];
          return (
            <View
              key={i}
              style={{
                width: tile,
                height: tile * 1.3,
                borderRadius: 8,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 1,
                borderStyle: v ? "solid" : "dashed",
                borderColor: v
                  ? "rgba(255,255,255,0.32)"
                  : "rgba(255,255,255,0.18)",
                backgroundColor: v ? "rgba(255,255,255,0.13)" : "transparent",
              }}
            >
              {prefix && (
                <Text
                  style={{
                    fontSize: 8.5,
                    fontWeight: "700",
                    letterSpacing: 0.5,
                    color: theme.faint,
                  }}
                >
                  {prefix}
                </Text>
              )}
              <Text
                numberOfLines={1}
                style={{
                  fontSize: 11,
                  fontWeight: "700",
                  color: v ? theme.ink : theme.faint,
                }}
              >
                {number ?? code ?? ""}
              </Text>
              {v === 2 && (
                <View
                  style={{
                    position: "absolute",
                    top: -7,
                    right: -6,
                    paddingHorizontal: 5,
                    paddingVertical: 1,
                    borderRadius: 6,
                    backgroundColor: mint,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 9.5,
                      fontWeight: "800",
                      color: "#06251a",
                    }}
                  >
                    ×2
                  </Text>
                </View>
              )}
            </View>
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
        <View style={[s.row, { justifyContent: "center", gap: 6 }]}>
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
                hitSlop={8}
                style={{
                  width: on ? 22 : 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: on ? theme.ink : "rgba(255,255,255,0.28)",
                  ...(motion as ViewStyle),
                }}
              />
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
            <PackScene width={Math.min(width, 320)} />
          </Float>
        </View>
        <Float still={still} delay={300} drift={0} style={{ marginTop: -26 }}>
          <AlbumCarousel
            t={t}
            lang={lang}
            width={Math.min(width, 380)}
            still={still}
          />
        </Float>
        <View style={{ marginTop: 12, width: "100%" }}>
          <RotatingToast t={t} still={still} />
        </View>
      </View>
    );
  const card = Math.min(360, width * 0.56);
  return (
    <View style={{ width, height: card * 1.02 + 130 }}>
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

/** Soft blurred light behind the page. */
function Glow({ width }: { width: number }) {
  const blob = (style: ViewStyle) => (
    <View
      pointerEvents="none"
      style={[
        { position: "absolute", borderRadius: 999 },
        { filter: "blur(90px)" } as ViewStyle,
        style,
      ]}
    />
  );
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        overflow: "hidden",
      }}
    >
      {blob({
        width: width * 0.55,
        height: width * 0.45,
        top: -width * 0.12,
        right: -width * 0.1,
        backgroundColor: "#3d6fd6",
        opacity: 0.28,
      })}
      {blob({
        width: width * 0.45,
        height: width * 0.4,
        top: width * 0.35,
        left: -width * 0.15,
        backgroundColor: "#2a4f9e",
        opacity: 0.25,
      })}
    </View>
  );
}

function Logo({ size = 21, tagline }: { size?: number; tagline?: string }) {
  return (
    <View
      style={[
        s.row,
        { gap: 10, flexWrap: "nowrap", flexShrink: tagline ? 1 : 0 },
      ]}
    >
      <Mark />
      <View style={{ flexShrink: 1, gap: 2 }}>
        <Text numberOfLines={1} style={[s.logo, { fontSize: size }]}>
          {expo.name}
        </Text>
        {!!tagline && (
          <Text style={{ color: theme.muted, fontSize: 13.5, lineHeight: 18 }}>
            {tagline}
          </Text>
        )}
      </View>
    </View>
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
        { paddingHorizontal: 13 },
        hovered && { backgroundColor: theme.surfaceStrong },
        pressed && { opacity: 0.6 },
      ]}
    >
      <Icon name={icon} size={16} color={theme.ink} />
      <Text style={{ color: theme.ink, fontWeight: "700", fontSize: 13 }}>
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

function Headline({ t, size }: { t: Strings; size: number }) {
  return (
    <Text
      accessibilityRole="header"
      style={{
        color: theme.ink,
        fontSize: size,
        lineHeight: Math.round(size * 1.06),
        fontWeight: "700",
        letterSpacing: -size * 0.03,
      }}
    >
      {t.welcomeHeadlineLead}{" "}
      <Text style={{ color: theme.muted }}>{t.welcomeHeadlineEnd}</Text>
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
    <Float still={still} drift={0} delay={150}>
      <View
        style={[
          panel,
          {
            gap: 20,
            width: "100%",
            maxWidth: 460,
            alignSelf: "center",
            borderRadius: 28,
            padding: wide ? 30 : 22,
          },
        ]}
      >
        <View style={{ gap: 6 }}>
          <Text
            style={{
              color: theme.ink,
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
        <View style={{ gap: 6 }}>
          <LegalLinks lang={lang} open={read} contact={contact} />
        </View>
        <LegalDialog doc={reading} lang={lang} close={() => read(null)} />
      </View>
    </Float>
  );
}

function Features({ t, row }: { t: Strings; row: boolean }) {
  const points: [Glyph, string, string][] = [
    ["albums", t.welcomeAlbumsTitle, t.welcomeAlbums],
    ["trades", t.welcomeTradesTitle, t.welcomeTrades],
    ["chat", t.welcomeChatTitle, t.welcomeChat],
  ];
  // Phones: one card with a short row per point instead of three tall cards.
  if (!row)
    return (
      <View style={[panel, { borderRadius: 22, paddingHorizontal: 16 }]}>
        {points.map(([icon, title, text], i) => (
          <View
            key={icon}
            style={{
              flexDirection: "row",
              gap: 14,
              paddingVertical: 16,
              borderTopWidth: i ? 1 : 0,
              borderTopColor: theme.line,
            }}
          >
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 12,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: theme.brandSoft,
                borderWidth: 1,
                borderColor: theme.line,
              }}
            >
              <Icon name={icon} color={theme.ink} size={18} />
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text
                accessibilityRole="header"
                style={{ color: theme.ink, fontSize: 15.5, fontWeight: "700" }}
              >
                {title}
              </Text>
              <Text style={[s.muted, { fontSize: 14, lineHeight: 20 }]}>
                {text}
              </Text>
            </View>
          </View>
        ))}
      </View>
    );
  return (
    <View style={{ gap: 14, flexDirection: row ? "row" : "column" }}>
      {points.map(([icon, title, text]) => (
        <View
          key={icon}
          style={[
            panel,
            {
              flex: row ? 1 : undefined,
              borderRadius: 22,
              padding: 22,
              gap: 8,
            },
          ]}
        >
          <View
            style={{
              width: 42,
              height: 42,
              borderRadius: 13,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: theme.brandSoft,
              borderWidth: 1,
              borderColor: theme.line,
              marginBottom: 8,
            }}
          >
            <Icon name={icon} color={theme.ink} size={20} />
          </View>
          <Text
            accessibilityRole="header"
            style={{ color: theme.ink, fontSize: 16.5, fontWeight: "700" }}
          >
            {title}
          </Text>
          <Text style={[s.muted, { fontSize: 14.5 }]}>{text}</Text>
        </View>
      ))}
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
        backgroundColor: "#04070d",
        borderWidth: 1,
        borderColor: "#2c3a57",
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
          backgroundColor: theme.bg,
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
          backgroundColor: "#04070d",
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
              color: theme.ink,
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
                color: theme.ink,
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
        { paddingVertical: 8, paddingHorizontal: 4, borderRadius: 8 },
        hovered && { opacity: 0.75 },
        pressed && { opacity: 0.6 },
      ]}
    >
      <Text
        style={{
          color: theme.muted,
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
const liveAlbums = shelf.filter((a) => a.status === "live");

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
  const [all, setAll] = useState(false);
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
    setAll(false);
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
  const limit = wide ? 12 : 8;
  const cols = wide ? 4 : 2;
  const rows = ready?.rows ?? [];
  const q = foldSearch(query.trim());
  const spareByCode = new Map(rows.map((r) => [r.code, r]));
  const searchLimit = 24;
  const matched = q
    ? current.stickers.filter((st) => {
        const section = current.sections.find((x) => x.key === st.section);
        return [
          st.code,
          st.name,
          st.team,
          section?.en ?? "",
          section?.el ?? "",
        ].some((v) => foldSearch(v).includes(q));
      })
    : [];
  const searched = matched.slice(0, searchLimit).map(
    (st) =>
      spareByCode.get(st.code) ?? {
        code: st.code,
        collectors: 0,
        spares: 0,
      },
  );
  const shown = q ? searched : all ? rows : rows.slice(0, limit);
  const note = (text: string) => (
    <Text style={[s.muted, { fontSize: 14.5, textAlign: "center" }]}>
      {text}
    </Text>
  );
  return (
    <View style={{ gap: 18 }}>
      <View style={{ gap: 8, alignItems: wide ? "center" : "flex-start" }}>
        <Text
          accessibilityRole="header"
          style={
            wide
              ? { color: theme.ink, fontSize: 34, fontWeight: "800" }
              : s.section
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
          {t.sparesIntro}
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
              accessibilityState={{ selected: on }}
              onPress={() => setAlbumId(a.id)}
              style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [
                s.pill,
                motion,
                { paddingHorizontal: 14 },
                on && { backgroundColor: theme.ink, borderColor: theme.ink },
                !on && hovered && { backgroundColor: theme.surfaceStrong },
              ]}
            >
              <Text
                style={{
                  color: on ? theme.bg : theme.ink,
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
      <TextInput
        accessibilityLabel={t.sparesSearch}
        placeholder={t.sparesSearch}
        placeholderTextColor={theme.muted}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        autoCapitalize="none"
        style={[
          s.field,
          { alignSelf: "stretch", borderRadius: 999, paddingHorizontal: 18 },
        ]}
      />
      <View
        accessibilityLiveRegion="polite"
        style={[panel, { borderRadius: 22, padding: wide ? 22 : 14, gap: 14 }]}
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
                { paddingHorizontal: 16 },
                hovered && { backgroundColor: theme.surfaceStrong },
                pressed && { opacity: 0.6 },
              ]}
            >
              <Text
                style={{ color: theme.ink, fontWeight: "700", fontSize: 13 }}
              >
                {t.sparesRetry}
              </Text>
            </Pressable>
          </View>
        ) : !shown.length ? (
          note(q ? t.sparesNoMatch : t.sparesEmpty)
        ) : (
          <>
            <View
              style={[s.row, { gap: 10 }]}
              onLayout={(e) => setGridWidth(e.nativeEvent.layout.width)}
            >
              {shown.map((row) => {
                const name = current.sticker(row.code)?.name ?? "";
                const count = row.collectors
                  ? t.sparesCount
                      .replace("{collectors}", String(row.collectors))
                      .replace("{spares}", String(row.spares))
                  : t.sparesNoneYet;
                return (
                  <Pressable
                    key={row.code}
                    accessibilityRole="button"
                    accessibilityLabel={`${row.code} ${name}, ${count}. ${t.sparesAsk.replace("{code}", row.code)}`}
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
                        borderRadius: 16,
                        borderWidth: 1,
                        borderColor: theme.line,
                        backgroundColor: theme.surface,
                        padding: 12,
                        gap: 3,
                      },
                      hovered && {
                        borderColor: mint,
                        backgroundColor: theme.surfaceStrong,
                      },
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Text
                      style={{
                        color: theme.ink,
                        fontWeight: "800",
                        fontSize: 15,
                      }}
                    >
                      {row.code}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{ color: theme.muted, fontSize: 13 }}
                    >
                      {name}
                      {current.sticker(row.code)?.team
                        ? ` · ${current.sticker(row.code)?.team}`
                        : ""}
                    </Text>
                    <Text
                      style={{ color: mint, fontSize: 12, fontWeight: "700" }}
                    >
                      {count}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {q && matched.length > searchLimit && (
              <Text
                testID="spares-truncated"
                style={[s.muted, { fontSize: 13.5, textAlign: "center" }]}
              >
                {t.sparesTruncated.replace(
                  "{n}",
                  String(matched.length - searchLimit),
                )}
              </Text>
            )}
            {!q && rows.length > limit && (
              <Pressable
                accessibilityRole="button"
                onPress={() => setAll((v) => !v)}
                style={{ alignSelf: "center", padding: 6 }}
              >
                <Text
                  style={{
                    color: theme.ink,
                    fontWeight: "700",
                    textDecorationLine: "underline",
                  }}
                >
                  {all
                    ? t.sparesLess
                    : t.sparesMore.replace("{n}", String(rows.length))}
                </Text>
              </Pressable>
            )}
          </>
        )}
      </View>
      <View style={{ alignItems: "center", gap: 10 }}>
        <Pressable
          accessibilityRole="button"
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
              backgroundColor: theme.ctaTo,
              borderRadius: 999,
              overflow: "hidden",
              paddingVertical: 13,
              paddingHorizontal: 24,
            },
            hovered && { opacity: 0.9 },
            pressed && { opacity: 0.7 },
          ]}
        >
          <CtaGradient />
          <Text style={{ color: theme.onCta, fontWeight: "800", fontSize: 15 }}>
            {t.sparesCta}
          </Text>
        </Pressable>
        <View style={[s.row, { gap: 6, justifyContent: "center" }]}>
          <Text style={{ color: theme.muted, fontSize: 14 }}>
            {t.haveAccount}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => start("login")}
            hitSlop={10}
          >
            <Text
              style={{
                color: theme.ink,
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

/**
 * Phones: a live strip of public spares across every live album, shown only
 * when some album has any, so the page never carries an empty box.
 */
function LiveSpares({
  lang,
  t,
  start,
}: {
  lang: Language;
  t: Strings;
  start: (mode: "login" | "signup") => void;
}) {
  const [data, setData] = useState<{ album: Album; rows: PublicSpare[] }[]>();
  const [albumId, setAlbumId] = useState<string>();
  useEffect(() => {
    let live = true;
    void Promise.all(
      liveAlbums.map((a) =>
        fetchAlbumSpares(a).then(
          (rows) => ({
            album: a,
            rows: [...rows].sort(
              (x, y) => y.collectors - x.collectors || y.spares - x.spares,
            ),
          }),
          () => ({ album: a, rows: [] as PublicSpare[] }),
        ),
      ),
    ).then((all) => live && setData(all.filter((x) => x.rows.length)));
    return () => {
      live = false;
    };
  }, []);
  if (!data?.length) return null;
  const current = data.find((x) => x.album.id === albumId) ?? data[0]!;
  return (
    <View style={{ gap: 12, paddingTop: 28 }}>
      <View style={[s.row, { gap: 8, flexWrap: "nowrap" }]}>
        <View
          style={{
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: mint,
          }}
        />
        <Text
          style={{
            color: mint,
            fontSize: 12,
            fontWeight: "800",
            letterSpacing: 1,
          }}
        >
          {t.sparesLive.toUpperCase()}
        </Text>
        <Text accessibilityRole="header" style={s.section}>
          {t.sparesTitle}
        </Text>
      </View>
      <Text style={[s.muted, { fontSize: 14.5 }]}>
        {fill(t.sparesLiveSummary, { n: current.rows.length })}
      </Text>
      {data.length > 1 && (
        <View
          accessibilityRole="tablist"
          accessibilityLabel={t.sparesAlbums}
          style={[s.row, { gap: 8 }]}
        >
          {data.map(({ album: a }) => {
            const on = a.id === current.album.id;
            return (
              <Pressable
                key={a.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                onPress={() => setAlbumId(a.id)}
                style={[
                  s.pill,
                  motion,
                  { paddingHorizontal: 12, minHeight: 36 },
                  on && { backgroundColor: theme.ink, borderColor: theme.ink },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={{
                    color: on ? theme.bg : theme.ink,
                    fontWeight: "700",
                    fontSize: 12.5,
                  }}
                >
                  {albumTitle(a, lang)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 10, paddingRight: 20 }}
        style={{ marginRight: -20 }}
      >
        {current.rows.slice(0, 20).map((row) => {
          const name = current.album.sticker(row.code)?.name ?? "";
          const count = t.sparesCount
            .replace("{collectors}", String(row.collectors))
            .replace("{spares}", String(row.spares));
          return (
            <Pressable
              key={row.code}
              accessibilityRole="button"
              accessibilityLabel={`${row.code} ${name}, ${count}. ${t.sparesAsk.replace("{code}", row.code)}`}
              onPress={() => start("signup")}
              style={({ pressed }) => [
                panel,
                motion,
                {
                  width: 150,
                  borderRadius: 16,
                  padding: 12,
                  gap: 3,
                  shadowOpacity: 0,
                },
                pressed && { opacity: 0.7 },
              ]}
            >
              <Text
                style={{ color: theme.ink, fontWeight: "800", fontSize: 15 }}
              >
                {row.code}
              </Text>
              <Text
                numberOfLines={1}
                style={{ color: theme.muted, fontSize: 13 }}
              >
                {name}
              </Text>
              <Text
                numberOfLines={1}
                style={{ color: mint, fontSize: 12, fontWeight: "700" }}
              >
                {count}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** The sign-up button in the app's brand colours. Full width, never wider than its frame. */
function PrimaryCta({
  label,
  onPress,
  onLayout,
}: {
  label: string;
  onPress: () => void;
  onLayout?: (e: {
    nativeEvent: { layout: { y: number; height: number } };
  }) => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      onLayout={onLayout}
      style={({
        pressed,
        hovered,
      }: {
        pressed: boolean;
        hovered?: boolean;
      }) => [
        motion,
        {
          alignSelf: "stretch",
          alignItems: "center",
          backgroundColor: theme.ctaTo,
          borderRadius: 999,
          overflow: "hidden",
          paddingVertical: 15,
          paddingHorizontal: 20,
        },
        hovered && { opacity: 0.9 },
        pressed && { opacity: 0.7 },
      ]}
    >
      <CtaGradient />
      <Text
        numberOfLines={1}
        style={{ color: theme.onCta, fontWeight: "800", fontSize: 16 }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** The owner's story: the first paragraph, then the rest on request. */
function About({ t, wide }: { t: Strings; wide: boolean }) {
  const [open, setOpen] = useState(false);
  const shown = open ? t.aboutBody : t.aboutBody.slice(0, 1);
  return (
    <View
      style={[
        panel,
        {
          borderRadius: 26,
          padding: wide ? 40 : 22,
          gap: 12,
          alignItems: wide ? "center" : "flex-start",
        },
      ]}
    >
      <Mark />
      <Text
        accessibilityRole="header"
        style={
          wide
            ? { color: theme.ink, fontSize: 30, fontWeight: "800" }
            : s.section
        }
      >
        {t.aboutTitle}
      </Text>
      {shown.map((text) => (
        <Text
          key={text}
          style={{
            color: theme.muted,
            fontSize: wide ? 17 : 15.5,
            lineHeight: wide ? 27 : 24,
            maxWidth: 680,
            textAlign: wide ? "center" : "left",
          }}
        >
          {text}
        </Text>
      ))}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        hitSlop={8}
        style={({ pressed }) => [
          { paddingVertical: 6 },
          pressed && { opacity: 0.6 },
        ]}
      >
        <Text
          style={{
            color: theme.ink,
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
        style={{ backgroundColor: theme.bg }}
        contentContainerStyle={{ flexGrow: 1 }}
      >
        <Glow width={width} />
        <View style={{ width: frame, alignSelf: "center" }}>
          {top}
          <View
            style={{
              flexDirection: "row",
              gap: 64,
              paddingHorizontal: pad,
              paddingTop: 36,
              paddingBottom: 72,
              alignItems: "flex-start",
            }}
          >
            <View style={{ width: left, gap: 22 }}>
              <Float still={still} drift={0} delay={80}>
                <Headline t={t} size={lang === "el" ? 54 : 62} />
              </Float>
              <Float still={still} drift={0} delay={160}>
                <Text
                  style={{
                    color: theme.muted,
                    fontSize: 18,
                    lineHeight: 28,
                    maxWidth: 520,
                  }}
                >
                  {t.welcomeIntro}
                </Text>
              </Float>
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
          <View style={{ paddingHorizontal: pad, paddingBottom: 88 }}>
            <Phones
              t={t}
              lang={lang}
              width={frame - pad * 2}
              row
              still={still}
            />
          </View>
          <View
            style={{ paddingHorizontal: pad, paddingBottom: 88 }}
            onLayout={mark("spares")}
          >
            <Spares lang={lang} t={t} wide start={start} />
          </View>
          <View style={{ paddingHorizontal: pad, paddingBottom: 72 }}>
            <Features t={t} row />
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
      <Logo size={19} />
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
        style={{ backgroundColor: theme.bg }}
        contentContainerStyle={{
          flexGrow: 1,
          paddingBottom: 24 + insets.bottom,
        }}
      >
        <Glow width={Math.max(width, 700)} />
        <View style={{ width: "100%", maxWidth: 560, alignSelf: "center" }}>
          {phoneTop(false)}
          <View style={{ paddingHorizontal: 10, marginBottom: 6 }}>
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
      <Text style={{ color: theme.muted, fontSize: 14.5 }}>
        {t.haveAccount}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => start("login")}
        hitSlop={10}
      >
        <Text
          style={{
            color: theme.ink,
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
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView
        ref={scroller}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={64}
        onScroll={(e) => {
          const past = e.nativeEvent.contentOffset.y > ctaEnd.current;
          if (past !== sticky) setSticky(past);
        }}
        contentContainerStyle={{ flexGrow: 1 }}
      >
        <Glow width={Math.max(width, 700)} />
        <View style={{ width: "100%", maxWidth: 560, alignSelf: "center" }}>
          {phoneTop(true)}
          <View style={{ paddingHorizontal: pad, gap: 16, paddingTop: 10 }}>
            <Headline t={t} size={width < 380 ? 34 : 38} />
            <Text style={{ color: theme.muted, fontSize: 16, lineHeight: 24 }}>
              {t.welcomeIntro}
            </Text>
            <View style={{ gap: 14, marginTop: 4 }}>
              <PrimaryCta
                label={t.sparesCta}
                onPress={() => start("signup")}
                onLayout={(e) =>
                  (ctaEnd.current =
                    e.nativeEvent.layout.y + e.nativeEvent.layout.height + 60)
                }
              />
              {signIn}
            </View>
            <Scene t={t} lang={lang} width={column} still={still} compact />
          </View>
          <View style={{ paddingHorizontal: pad }}>
            <LiveSpares lang={lang} t={t} start={start} />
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
          <View style={{ paddingHorizontal: pad, paddingTop: 32, gap: 14 }}>
            <Text style={s.section}>{t.welcomeFeatures}</Text>
            <Features t={t} row={false} />
          </View>
          <View style={{ paddingHorizontal: pad, paddingTop: 32 }}>
            <About t={t} wide={false} />
          </View>
          <View
            style={{
              paddingHorizontal: pad,
              paddingTop: 32,
              paddingBottom: 96,
            }}
          >
            <Footer lang={lang} t={t} go={go} />
          </View>
        </View>
      </ScrollView>
      {sticky && (
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            paddingHorizontal: pad,
            paddingTop: 12,
            paddingBottom: 12 + insets.bottom,
            backgroundColor: "rgba(9,14,26,0.72)",
            ...(glass as object),
            borderTopWidth: 1,
            borderTopColor: theme.line,
          }}
        >
          <View style={{ width: "100%", maxWidth: 520, alignSelf: "center" }}>
            <PrimaryCta label={t.sparesCta} onPress={() => start("signup")} />
          </View>
        </View>
      )}
    </View>
  );
}

import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { expo } from "../app.json";
import { albumTitle, catalogue, type Album } from "./catalogue";
import { Access } from "./AccountPanel";
import type { Language, Strings } from "./copy";
import { LegalDialog, LegalLinks, LegalPage } from "./Legal";
import type { LegalDoc } from "./legalCopy";
import type { Tab } from "./Navigation";
import { PackScene } from "./PackScene";
import { album, motion, styles as s, theme } from "./styles";
import { Icon, Mark, type Glyph } from "./ui";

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

/** Mint for spare badges (the album prop below shadows the palette name). */
const mint = album.lime;

/** Six by three sticker slots: collected, missing and spare. */
const slots = [1, 1, 0, 1, 2, 1, 1, 0, 1, 1, 1, 0, 0, 1, 1, 2, 1, 1];

/** Albums shown on the welcome page, in catalogue order: up to four. */
const showcase = catalogue.filter((a) => a.status !== "demo").slice(0, 4);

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
  const total = album.codes.length;
  const owned = Math.round(total * (0.72 - shift * 0.11));
  const spares = Math.round(total * 0.04);
  const pct = total ? Math.round((owned / total) * 100) : 0;
  const codes = sampleCodes(album);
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
              ? t.comingSoonHint
              : fill(t.sampleStats, { owned, total, spares })}
          </Text>
        </View>
        {soon ? (
          <View
            style={{
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 999,
              backgroundColor: theme.warnSoft,
            }}
          >
            <Text
              style={{ color: theme.warn, fontSize: 12, fontWeight: "700" }}
            >
              {t.comingSoon}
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
          const v = soon ? 0 : (slots[(i + shift * 5) % slots.length] ?? base);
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
                {soon ? "?" : (number ?? code ?? "")}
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
  const hidden = {
    "aria-hidden": true,
    accessibilityElementsHidden: true,
    importantForAccessibility: "no-hide-descendants" as const,
  };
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
      </View>
    );
  const card = Math.min(360, width * 0.56);
  return (
    <View style={{ width, height: card * 1.02 + 120 }}>
      <View {...hidden} style={{ position: "absolute", right: 0, top: -10 }}>
        <Float still={still} delay={250} drift={7}>
          <PackScene width={Math.min(330, width - card + 90)} />
        </Float>
      </View>
      <View
        {...hidden}
        style={{ position: "absolute", left: card - 30, top: card * 1.04 }}
      >
        <Float still={still} delay={800}>
          <Toast
            initials={t.toastOfferInitial}
            tint={theme.ink}
            text={t.toastOffer}
            time={t.toastNow}
          />
        </Float>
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

function Logo({ size = 21 }: { size?: number }) {
  return (
    <View style={[s.row, { gap: 10, flexWrap: "nowrap" }]}>
      <Mark />
      <Text style={[s.logo, { fontSize: size }]}>{expo.name}</Text>
    </View>
  );
}

function LanguagePill({ t, toggle }: { t: Strings; toggle: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t.otherLanguage}
      onPress={toggle}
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
      <Icon name="globe" size={16} color={theme.ink} />
      <Text style={{ color: theme.ink, fontWeight: "700", fontSize: 13 }}>
        {t.shortLanguage}
      </Text>
    </Pressable>
  );
}

function Eyebrow({ text }: { text: string }) {
  return (
    <View
      style={{
        alignSelf: "flex-start",
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderRadius: 999,
        paddingVertical: 7,
        paddingLeft: 10,
        paddingRight: 13,
        backgroundColor: theme.brandSoft,
        borderWidth: 1,
        borderColor: theme.line,
      }}
    >
      <View
        style={{
          width: 7,
          height: 7,
          borderRadius: 4,
          backgroundColor: album.lime,
        }}
      />
      <Text
        style={{ color: theme.ink, fontWeight: "650" as "600", fontSize: 13 }}
      >
        {text}
      </Text>
    </View>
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
}: {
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
          <LegalLinks lang={lang} open={read} />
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

/** Signed-out landing page: what Tradio does, then sign in or sign up. */
export function Welcome({
  lang,
  t,
  bar,
  tab,
  go,
  toggle,
}: {
  lang: Language;
  t: Strings;
  bar: React.ReactNode;
  tab: Tab;
  go: (tab: Tab) => void;
  toggle: () => void;
}) {
  const { width } = useWindowDimensions();
  const still = useReducedMotion();
  const wide = width >= 960;
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const formAt = useRef(0);
  const [request, setRequest] = useState<{
    mode: "login" | "signup";
    n: number;
  }>();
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
      <Logo size={wide ? 21 : 19} />
      <LanguagePill t={t} toggle={toggle} />
    </View>
  );
  if (wide) {
    const left = (frame - pad * 2 - 64) * 0.54;
    return (
      <ScrollView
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
              <Float still={still} drift={0}>
                <Eyebrow text={t.welcomeEyebrow} />
              </Float>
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
              <FormPane lang={lang} t={t} wide still={still} />
            </View>
          </View>
          <View style={{ paddingHorizontal: pad, paddingBottom: 80 }}>
            <Features t={t} row />
          </View>
        </View>
      </ScrollView>
    );
  }
  // Phones: the form sits below the artwork, so both a sign-in button at the
  // top and a central "Start here" bring it into view on the right tab.
  const start = (mode: "login" | "signup") => {
    setRequest((r) => ({ mode, n: (r?.n ?? 0) + 1 }));
    scroller.current?.scrollTo({
      y: Math.max(0, formAt.current - 12),
      animated: !still,
    });
  };
  return (
    <ScrollView
      ref={scroller}
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: theme.bg }}
      contentContainerStyle={{ flexGrow: 1 }}
    >
      <Glow width={Math.max(width, 700)} />
      <View style={{ width: "100%", maxWidth: 560, alignSelf: "center" }}>
        <View
          style={[
            s.between,
            {
              flexWrap: "nowrap",
              paddingHorizontal: pad,
              paddingVertical: 16,
            },
          ]}
        >
          <Logo size={19} />
          <View style={[s.row, { gap: 8, flexWrap: "nowrap" }]}>
            <LanguagePill t={t} toggle={toggle} />
            <Pressable
              accessibilityRole="button"
              onPress={() => start("login")}
              style={({ pressed }) => [
                s.pill,
                {
                  paddingHorizontal: 13,
                  backgroundColor: album.yellow,
                  borderColor: album.yellow,
                },
                pressed && { opacity: 0.7 },
              ]}
            >
              <Icon name="profile" size={16} color="#1b1300" />
              <Text
                style={{ color: "#1b1300", fontWeight: "800", fontSize: 13 }}
              >
                {t.signInShort}
              </Text>
            </Pressable>
          </View>
        </View>
        <View style={{ paddingHorizontal: pad, gap: 16, paddingTop: 4 }}>
          <Eyebrow text={t.welcomeEyebrow} />
          <Headline t={t} size={width < 380 ? 32 : 37} />
          <Text style={{ color: theme.muted, fontSize: 16, lineHeight: 24 }}>
            {t.welcomeIntro}
          </Text>
          <View style={{ gap: 10, marginTop: 4 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityHint={t.startHereHint}
              onPress={() => start("signup")}
              style={({ pressed }) => ({
                backgroundColor: album.yellow,
                borderRadius: 16,
                minHeight: 56,
                paddingHorizontal: 20,
                paddingVertical: 10,
                alignItems: "center",
                justifyContent: "center",
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <Text
                style={{ color: "#1b1300", fontSize: 18, fontWeight: "800" }}
              >
                {t.startHere}
              </Text>
              <Text
                style={{
                  color: "#3d2e00",
                  fontSize: 13,
                  fontWeight: "600",
                  textAlign: "center",
                }}
              >
                {t.startHereHint}
              </Text>
            </Pressable>
            <View
              style={[
                s.row,
                { justifyContent: "center", gap: 6, flexWrap: "wrap" },
              ]}
            >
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
          </View>
          <Scene
            t={t}
            lang={lang}
            width={Math.min(width, 560) - pad * 2}
            still={still}
            compact
          />
        </View>
        <View
          style={{ paddingHorizontal: 12, paddingTop: 20 }}
          onLayout={(e) => (formAt.current = e.nativeEvent.layout.y)}
        >
          <FormPane
            lang={lang}
            t={t}
            wide={false}
            still={still}
            request={request}
          />
        </View>
        <View
          style={{
            paddingHorizontal: pad,
            paddingTop: 28,
            paddingBottom: 48,
            gap: 14,
          }}
        >
          <Text style={s.section}>{t.welcomeFeatures}</Text>
          <Features t={t} row={false} />
        </View>
      </View>
    </ScrollView>
  );
}

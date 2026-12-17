import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { expo } from "../app.json";
import { Access } from "./AccountPanel";
import type { Language, Strings } from "./copy";
import { LegalDialog, LegalLinks, LegalPage } from "./Legal";
import type { LegalDoc } from "./legalCopy";
import type { Tab } from "./Navigation";
import { PackScene } from "./PackScene";
import { album, glass, motion, styles as s, theme } from "./styles";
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
    run.start(() => wave.start());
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
      {children}
    </Animated.View>
  );
}

/** Frosted glass panel with a brighter top edge. */
const panel: ViewStyle = {
  backgroundColor: theme.surface,
  borderWidth: 1,
  borderColor: theme.line,
  borderTopColor: theme.edgeTop,
  shadowColor: "#000",
  shadowOpacity: 0.4,
  shadowRadius: 40,
  shadowOffset: { width: 0, height: 20 },
  elevation: 8,
  ...(glass as ViewStyle),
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

/** Six by three sticker slots: collected, missing and spare. */
const slots = [1, 1, 0, 1, 2, 1, 1, 0, 1, 1, 1, 0, 0, 1, 1, 2, 1, 1];

/** A sample album page in a glass card. Synthetic data. */
function AlbumCard({ t, width }: { t: Strings; width: number }) {
  const gap = 7;
  const tile = Math.floor((width - 44 - gap * 5) / 6);
  return (
    <View style={[panel, { width, borderRadius: 24, padding: 20, gap: 14 }]}>
      <View style={[s.between, { flexWrap: "nowrap" }]}>
        <View style={{ gap: 2, flexShrink: 1 }}>
          <Text style={{ color: theme.ink, fontWeight: "700", fontSize: 15 }}>
            {t.sampleAlbum}
          </Text>
          <Text style={{ color: theme.muted, fontSize: 12.5 }}>
            {t.sampleAlbumStats}
          </Text>
        </View>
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
            72%
          </Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap }}>
        {slots.map((v, i) => (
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
            <Text
              style={{
                fontSize: 11,
                fontWeight: "700",
                color: v ? theme.ink : theme.faint,
              }}
            >
              {String(i + 37).padStart(3, "0")}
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
                  backgroundColor: album.lime,
                }}
              >
                <Text
                  style={{ fontSize: 9.5, fontWeight: "800", color: "#06251a" }}
                >
                  ×2
                </Text>
              </View>
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Pack, stickers, a sample album and notifications. Decorative: hidden from screen readers. */
function Scene({
  t,
  width,
  still,
  compact,
}: {
  t: Strings;
  width: number;
  still: boolean;
  compact: boolean;
}) {
  const hidden = {
    "aria-hidden": true,
    accessibilityElementsHidden: true,
    importantForAccessibility: "no-hide-descendants" as const,
  };
  if (compact) {
    const art = Math.min(width, 340);
    return (
      <View {...hidden} style={{ width, alignItems: "center" }}>
        <Float still={still} drift={5}>
          <PackScene width={art} />
        </Float>
        <Float still={still} delay={700} style={{ marginTop: -18 }}>
          <Toast
            initials={t.toastMatchInitial}
            tint={album.lime}
            text={t.toastMatch}
            time={t.toastAgo}
          />
        </Float>
      </View>
    );
  }
  const card = Math.min(360, width * 0.56);
  return (
    <View {...hidden} style={{ width, height: card * 1.02 + 110 }}>
      <Float
        still={still}
        drift={3}
        style={{ position: "absolute", left: 0, top: 30 }}
      >
        <AlbumCard t={t} width={card} />
      </Float>
      <Float
        still={still}
        delay={250}
        drift={7}
        style={{ position: "absolute", right: 0, top: -10 }}
      >
        <PackScene width={Math.min(330, width - card + 90)} />
      </Float>
      <Float
        still={still}
        delay={800}
        style={{ position: "absolute", left: card - 30, top: card * 1.0 }}
      >
        <Toast
          initials={t.toastOfferInitial}
          tint={theme.ink}
          text={t.toastOffer}
          time={t.toastNow}
        />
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

/** Welcome heading, the sign-in form and the legal footer, in a glass card. */
function FormPane({
  lang,
  t,
  wide,
  still,
}: {
  lang: Language;
  t: Strings;
  wide: boolean;
  still: boolean;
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
        <Access lang={lang} plain />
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
                <Scene t={t} width={left} still={still} compact={false} />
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
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: theme.bg }}
      contentContainerStyle={{ flexGrow: 1 }}
    >
      <Glow width={Math.max(width, 700)} />
      <View style={{ width: "100%", maxWidth: 560, alignSelf: "center" }}>
        {top}
        <View style={{ paddingHorizontal: pad, gap: 16, paddingTop: 4 }}>
          <Eyebrow text={t.welcomeEyebrow} />
          <Headline t={t} size={width < 380 ? 32 : 37} />
          <Text style={{ color: theme.muted, fontSize: 16, lineHeight: 24 }}>
            {t.welcomeIntro}
          </Text>
          <Scene t={t} width={width - pad * 2} still={still} compact />
        </View>
        <View style={{ paddingHorizontal: 12, paddingTop: 20 }}>
          <FormPane lang={lang} t={t} wide={false} still={still} />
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

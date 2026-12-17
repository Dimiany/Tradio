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
import { album, styles as s, theme } from "./styles";
import { TradeScene } from "./TradeScene";
import { Badge, Icon, Mark, type Glyph } from "./ui";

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
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        backgroundColor: "white",
        borderRadius: 16,
        paddingVertical: 10,
        paddingLeft: 10,
        paddingRight: 14,
        maxWidth: 330,
        shadowColor: "#060d22",
        shadowOpacity: 0.28,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 8 },
        elevation: 6,
      }}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          backgroundColor: tint,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {icon ? (
          <Icon name={icon} color={theme.brandDark} size={18} />
        ) : (
          <Text style={{ color: theme.brandDark, fontWeight: "800" }}>
            {initials}
          </Text>
        )}
      </View>
      <Text
        style={{
          flexShrink: 1,
          color: theme.ink,
          fontWeight: "700",
          fontSize: 13,
          lineHeight: 18,
        }}
      >
        {text}
      </Text>
      <Text style={{ color: theme.muted, fontSize: 11 }}>{time}</Text>
    </View>
  );
}

/** Illustration with floating notifications. Decorative: hidden from screen readers. */
function Scene({
  t,
  size,
  frame,
  still,
  compact,
}: {
  t: Strings;
  size: number;
  /** Width of the area the notifications spread across, if wider. */
  frame?: number;
  still: boolean;
  compact: boolean;
}) {
  return (
    <View
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: frame ?? size,
        alignSelf: compact ? "center" : "flex-start",
        alignItems: compact ? "center" : "flex-start",
        paddingVertical: compact ? 0 : 30,
        paddingLeft: compact ? 0 : 20,
      }}
    >
      <Float still={still} drift={4} delay={0}>
        <TradeScene width={size} />
      </Float>
      <Float
        still={still}
        delay={500}
        style={{
          position: "absolute",
          top: compact ? -6 : 0,
          left: compact ? -4 : 0,
        }}
      >
        <Toast
          initials={t.toastOfferInitial}
          tint={theme.sun}
          text={t.toastOffer}
          time={t.toastNow}
        />
      </Float>
      {!compact && (
        <Float
          still={still}
          delay={1100}
          drift={8}
          style={{ position: "absolute", top: 44, right: 0 }}
        >
          <Toast
            initials={t.toastMatchInitial}
            tint={theme.coral}
            text={t.toastMatch}
            time={t.toastAgo}
          />
        </Float>
      )}
      <Float
        still={still}
        delay={compact ? 1000 : 1700}
        style={{
          position: "absolute",
          bottom: compact ? -4 : 0,
          right: compact ? -4 : undefined,
          left: compact ? undefined : 36,
        }}
      >
        <Toast
          icon="check"
          tint={album.lime}
          text={t.toastDone}
          time={t.toastNow}
        />
      </Float>
    </View>
  );
}

/** Soft colour blobs behind the navy hero. */
function Glow() {
  const blob = (style: ViewStyle) => (
    <View
      pointerEvents="none"
      style={[{ position: "absolute", borderRadius: 999 }, style]}
    />
  );
  return (
    <>
      {blob({
        width: 420,
        height: 420,
        top: -160,
        right: -140,
        backgroundColor: "#24357a",
        opacity: 0.55,
      })}
      {blob({
        width: 360,
        height: 360,
        bottom: -170,
        left: -130,
        backgroundColor: album.lime,
        opacity: 0.07,
      })}
    </>
  );
}

function Logo({ size = 22 }: { size?: number }) {
  return (
    <View style={[s.row, { gap: 8, flexWrap: "nowrap" }]}>
      <Mark />
      <Text style={[s.logo, { fontSize: size, color: "white" }]}>
        {expo.name}
      </Text>
    </View>
  );
}

function LanguagePill({
  t,
  toggle,
  dark,
}: {
  t: Strings;
  toggle: () => void;
  dark?: boolean;
}) {
  const color = dark ? "white" : theme.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t.otherLanguage}
      onPress={toggle}
      style={({ pressed }) => [
        s.pill,
        !dark && { borderColor: theme.brandLine, backgroundColor: "white" },
        pressed && { opacity: 0.6 },
      ]}
    >
      <Icon name="globe" size={16} color={color} />
      <Text style={{ color, fontWeight: "700", fontSize: 13 }}>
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
        paddingVertical: 6,
        paddingHorizontal: 12,
        backgroundColor: "rgba(255,197,61,0.14)",
        borderWidth: 1,
        borderColor: "rgba(255,197,61,0.4)",
      }}
    >
      <View
        style={{
          width: 8,
          height: 8,
          borderRadius: 4,
          backgroundColor: theme.sun,
        }}
      />
      <Text
        style={{
          color: theme.sun,
          fontWeight: "800",
          fontSize: 12,
          letterSpacing: 0.3,
        }}
      >
        {text}
      </Text>
    </View>
  );
}

/** Welcome heading, the sign-in form and the legal footer. */
function FormPane({
  lang,
  t,
  wide,
}: {
  lang: Language;
  t: Strings;
  wide: boolean;
}) {
  // The documents open over the form, so nothing typed is lost.
  const [reading, read] = useState<LegalDoc | null>(null);
  return (
    <View
      style={{ gap: 22, width: "100%", maxWidth: 420, alignSelf: "center" }}
    >
      <View style={{ gap: 8 }}>
        <Text
          accessibilityRole="header"
          style={[s.title, { fontSize: wide ? 34 : 26, letterSpacing: -1 }]}
        >
          {t.welcomeTitle}
        </Text>
        <Text style={[s.muted, { fontSize: 16, lineHeight: 23 }]}>
          {t.welcomeAccount}
        </Text>
      </View>
      <Access lang={lang} plain />
      <View style={{ gap: 6 }}>
        <LegalLinks lang={lang} open={read} />
      </View>
      <LegalDialog doc={reading} lang={lang} close={() => read(null)} />
    </View>
  );
}

function Features({ t, dark }: { t: Strings; dark?: boolean }) {
  const points: [Glyph, string][] = [
    ["albums", t.welcomeAlbums],
    ["trades", t.welcomeTrades],
    ["chat", t.welcomeChat],
  ];
  return (
    <View style={{ gap: 12 }}>
      {points.map(([icon, text]) => (
        <View key={icon} style={[s.row, { flexWrap: "nowrap" }]}>
          <Badge
            name={icon}
            color={dark ? theme.sun : theme.brand}
            bg={dark ? "rgba(255,255,255,0.08)" : theme.brandSoft}
          />
          <Text
            style={[
              s.strong,
              { flex: 1, fontWeight: "500" },
              dark && { color: theme.onDark },
            ]}
          >
            {text}
          </Text>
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
  const { width, height } = useWindowDimensions();
  const still = useReducedMotion();
  // A direct visit to the English landing page overrides the device locale
  // once. Subsequent language choices still belong to the visitor.
  const initialLanding = useRef(true);
  useEffect(() => {
    if (!initialLanding.current || typeof document === "undefined") return;
    initialLanding.current = false;
    if (document.location.pathname === "/en/" && lang !== "en") toggle();
  }, [lang, toggle]);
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
  if (wide) {
    const half = width * 0.52;
    // Wide enough to spread three notifications around the illustration.
    const roomy = half >= 680;
    return (
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1 }}
      >
        <View style={{ flexDirection: "row", minHeight: height, flexGrow: 1 }}>
          <View
            style={{
              width: half,
              backgroundColor: theme.brandDark,
              overflow: "hidden",
              paddingHorizontal: 56,
              paddingVertical: 40,
              gap: 24,
              justifyContent: "space-between",
            }}
          >
            <Glow />
            <Logo />
            <View style={{ gap: 16, maxWidth: 640 }}>
              <Eyebrow text={t.welcomeEyebrow} />
              <Text
                style={{
                  color: "white",
                  fontSize: width > 1280 ? 44 : 36,
                  lineHeight: width > 1280 ? 50 : 42,
                  fontWeight: "800",
                  letterSpacing: -1.4,
                }}
              >
                {t.welcomeHeadline}
              </Text>
              <Text
                style={{ color: theme.onDark, fontSize: 17, lineHeight: 25 }}
              >
                {t.welcomeIntro}
              </Text>
            </View>
            <Scene
              t={t}
              still={still}
              compact={!roomy}
              size={
                roomy
                  ? Math.min(440, half - 300, height * 0.42)
                  : Math.min(half - 112, 340, height * 0.4)
              }
              frame={roomy ? Math.min(half - 112, 680) : undefined}
            />
            {height >= 820 && <Features t={t} dark />}
          </View>
          <View
            style={{
              flex: 1,
              backgroundColor: theme.bg,
              paddingHorizontal: 48,
              paddingVertical: 32,
            }}
          >
            <View style={{ alignItems: "flex-end" }}>
              <LanguagePill t={t} toggle={toggle} />
            </View>
            <View
              style={{ flex: 1, justifyContent: "center", paddingVertical: 24 }}
            >
              <FormPane lang={lang} t={t} wide />
            </View>
          </View>
        </View>
      </ScrollView>
    );
  }
  const scene = Math.min(width - 56, 360);
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: theme.bg }}
      contentContainerStyle={{ flexGrow: 1 }}
    >
      <View
        style={{
          backgroundColor: theme.brandDark,
          overflow: "hidden",
          borderBottomLeftRadius: 32,
          borderBottomRightRadius: 32,
          paddingHorizontal: 20,
          paddingTop: 14,
          paddingBottom: 52,
          gap: 18,
        }}
      >
        <Glow />
        <View style={s.between}>
          <Logo size={20} />
          <LanguagePill t={t} toggle={toggle} dark />
        </View>
        <View style={{ gap: 12, maxWidth: 560 }}>
          <Eyebrow text={t.welcomeEyebrow} />
          <Text
            style={{
              color: "white",
              fontSize: width < 380 ? 25 : 29,
              lineHeight: width < 380 ? 31 : 35,
              fontWeight: "800",
              letterSpacing: -0.9,
            }}
          >
            {t.welcomeHeadline}
          </Text>
        </View>
        <Scene t={t} still={still} compact size={scene} />
      </View>
      <View
        style={{
          marginTop: -32,
          marginHorizontal: 12,
          backgroundColor: "white",
          borderRadius: 28,
          paddingHorizontal: 20,
          paddingVertical: 26,
          maxWidth: 520,
          width: width - 24,
          alignSelf: "center",
          shadowColor: theme.brandDark,
          shadowOpacity: 0.12,
          shadowRadius: 24,
          shadowOffset: { width: 0, height: 10 },
          elevation: 4,
        }}
      >
        <FormPane lang={lang} t={t} wide={false} />
      </View>
      <View
        style={{
          paddingHorizontal: 24,
          paddingTop: 28,
          paddingBottom: 40,
          gap: 14,
          maxWidth: 520,
          width: "100%",
          alignSelf: "center",
        }}
      >
        <Text style={s.section}>{t.welcomeFeatures}</Text>
        <Features t={t} />
      </View>
    </ScrollView>
  );
}

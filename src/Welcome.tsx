import { useRef, useState, useEffect, useMemo } from "react";
import {
  useWindowDimensions,
  ScrollView,
  View,
  Text,
  Pressable,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Language, Strings } from "./copy";
import { Contact } from "./RequestScreens";
import { LegalPage, LegalLinks } from "./Legal";
import type { Tab } from "./Navigation";
import { styles as s } from "./styles";
import { BackButton } from "./ui";
import { useReducedMotion, Float } from "./WelcomeMotion";
import {
  type Jump,
  Logo,
  NavLinks,
  LanguagePill,
  HeaderPill,
} from "./WelcomeHeader";
import { canvas, secondary, cream, native, scrollFade } from "./WelcomeStyles";
import {
  Headline,
  FormPane,
  Features,
  About,
  Footer,
  PrimaryCta,
} from "./WelcomeSections";
import { Scene } from "./WelcomeScene";
import { Spares } from "./WelcomeSpares";
import { Phones } from "./WelcomePhones";
import { PublicLinks } from "./WelcomeLinks";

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
            <View style={{ width: left, gap: 22 }}>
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
              <View testID="welcome-scene" style={{ marginTop: 18 }}>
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
          <View style={{ paddingHorizontal: pad, paddingBottom: 72 }}>
            <PublicLinks lang={lang} wide />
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
            <PublicLinks lang={lang} wide={false} />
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

import { useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
  type ImageSourcePropType,
  type ViewStyle,
} from "react-native";
import { expo } from "../app.json";
import { Access } from "./AccountPanel";
import { AlbumMark } from "./AlbumMark";
import { albumTitle, shelf, upcoming } from "./catalogue";
import type { Language, Strings } from "./copy";
import { LegalDialog, LegalLinks, LegalPage } from "./Legal";
import type { LegalDoc } from "./legalCopy";
import type { Tab } from "./Navigation";
import { album, styles as s, theme } from "./styles";
import { Icon, Mark } from "./ui";
import { welcomeCopy } from "./welcomeCopy";

// Real app screens with a synthetic collection, captured by scripts/app-screens.mjs.
const screens: Record<Language, ImageSourcePropType[]> = {
  el: [
    require("../assets/screens/album-el.jpg"),
    require("../assets/screens/pack-el.jpg"),
    require("../assets/screens/home-el.jpg"),
  ],
  en: [
    require("../assets/screens/album-en.jpg"),
    require("../assets/screens/pack-en.jpg"),
    require("../assets/screens/home-en.jpg"),
  ],
};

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

/** A screenshot in a phone outline. Screens are 390 × 780. */
function Phone({
  source,
  width,
  label,
  dark,
}: {
  source: ImageSourcePropType;
  width: number;
  label: string;
  dark?: boolean;
}) {
  const bezel = Math.max(5, Math.round(width * 0.03));
  return (
    <View
      style={{
        width,
        borderRadius: width * 0.13,
        padding: bezel,
        backgroundColor: dark ? "#2a3766" : theme.brandDark,
        shadowColor: album.pageEdge,
        shadowOpacity: 0.3,
        shadowRadius: 24,
        shadowOffset: { width: 0, height: 12 },
        elevation: 6,
      }}
    >
      <Image
        source={source}
        accessibilityRole="image"
        accessibilityLabel={label}
        resizeMode="cover"
        style={{
          width: width - 2 * bezel,
          height: (width - 2 * bezel) * 2,
          borderRadius: width * 0.1,
          backgroundColor: theme.bg,
        }}
      />
    </View>
  );
}

/** The albums a collector can track today, and the next one. */
function Albums({ lang, compact }: { lang: Language; compact?: boolean }) {
  const w = welcomeCopy[lang];
  return (
    <View style={{ gap: compact ? 10 : 14 }}>
      <Text style={[s.label, { color: album.lime }]} accessibilityRole="header">
        {w.albumsTitle.toLocaleUpperCase(lang)}
      </Text>
      {[...shelf, ...upcoming].map((a) => (
        <View
          key={a.id}
          style={[
            s.row,
            { flexWrap: "nowrap", gap: 12 },
            a.status === "coming-soon" && { opacity: 0.6 },
          ]}
        >
          <AlbumMark album={a} width={compact ? 30 : 36} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[s.strong, s.white]}>{albumTitle(a, lang)}</Text>
            <Text style={{ color: theme.onDark, fontSize: 13 }}>
              {a.status === "coming-soon" ? w.soon : w.stickers(a.codes.length)}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/** Three real screens, each with what it does. */
function HowItWorks({ lang, wide }: { lang: Language; wide: boolean }) {
  const w = welcomeCopy[lang];
  const { width } = useWindowDimensions();
  const phone = wide ? Math.min(250, (width - 200) / 3 - 40) : 230;
  return (
    <View
      style={{
        backgroundColor: "white",
        borderTopWidth: 1,
        borderColor: theme.line,
        paddingHorizontal: wide ? 48 : 24,
        paddingVertical: wide ? 64 : 40,
        gap: wide ? 40 : 28,
      }}
    >
      <Text
        accessibilityRole="header"
        style={[
          s.title,
          { textAlign: "center", fontSize: wide ? 34 : 26, letterSpacing: -1 },
        ]}
      >
        {w.howTitle}
      </Text>
      <View
        style={{
          flexDirection: wide ? "row" : "column",
          justifyContent: "center",
          alignItems: wide ? "flex-start" : "center",
          gap: wide ? 40 : 40,
          maxWidth: 1160,
          width: "100%",
          alignSelf: "center",
        }}
      >
        {w.steps.map((step, i) => (
          <View
            key={step.title}
            style={{
              flex: wide ? 1 : undefined,
              maxWidth: 340,
              alignItems: "center",
              gap: 18,
            }}
          >
            <Phone source={screens[lang][i]!} width={phone} label={step.alt} />
            <View style={{ gap: 6, alignItems: "center" }}>
              <View
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: theme.brandSoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ color: theme.brand, fontWeight: "800" }}>
                  {i + 1}
                </Text>
              </View>
              <Text
                accessibilityRole="header"
                style={[s.strong, { fontSize: 18, textAlign: "center" }]}
              >
                {step.title}
              </Text>
              <Text
                style={[
                  s.muted,
                  { textAlign: "center", fontSize: 15, lineHeight: 22 },
                ]}
              >
                {step.text}
              </Text>
            </View>
          </View>
        ))}
      </View>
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
  const wide = width >= 960;
  const w = welcomeCopy[lang];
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
    const phone = Math.max(200, Math.min(270, half - 380));
    // The phone rises from the bottom edge and shows as much as fits.
    const visible = Math.max(220, Math.min(phone * 2, height - 470));
    return (
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1 }}
      >
        <View style={{ flexDirection: "row", minHeight: height }}>
          <View
            style={{
              width: half,
              backgroundColor: theme.brandDark,
              overflow: "hidden",
              paddingHorizontal: 56,
              paddingTop: 40,
              gap: 32,
              justifyContent: "space-between",
            }}
          >
            <Glow />
            <Logo />
            <View style={{ gap: 16, maxWidth: 640 }}>
              <Eyebrow text={t.welcomeEyebrow} />
              <Text
                accessibilityRole="header"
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
            <View style={{ flexDirection: "row", gap: 40 }}>
              <View style={{ height: visible, overflow: "hidden" }}>
                <Phone
                  source={screens[lang][0]!}
                  width={phone}
                  label={w.phoneAlt}
                  dark
                />
              </View>
              <View
                style={{ flex: 1, maxWidth: 300, justifyContent: "center" }}
              >
                <Albums lang={lang} />
              </View>
            </View>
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
        <HowItWorks lang={lang} wide />
      </ScrollView>
    );
  }
  const phone = Math.min(width * 0.62, 250);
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
            accessibilityRole="header"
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
          <Text style={{ color: theme.onDark, fontSize: 15, lineHeight: 22 }}>
            {t.welcomeIntro}
          </Text>
        </View>
        {/* The top of the album screen rises from the bottom edge. */}
        <View
          style={{
            height: phone * 0.95,
            overflow: "hidden",
            alignItems: "center",
            marginTop: 6,
          }}
        >
          <Phone
            source={screens[lang][0]!}
            width={phone}
            label={w.phoneAlt}
            dark
          />
        </View>
      </View>
      <View
        style={{
          marginTop: 20,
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
          margin: 12,
          marginTop: 20,
          padding: 22,
          borderRadius: 24,
          backgroundColor: theme.brandDark,
          maxWidth: 520,
          width: width - 24,
          alignSelf: "center",
        }}
      >
        <Albums lang={lang} compact />
      </View>
      <HowItWorks lang={lang} wide={false} />
    </ScrollView>
  );
}

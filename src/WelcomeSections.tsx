import { useState } from "react";
import { Text, View, useWindowDimensions, Pressable } from "react-native";
import { Access } from "./Access";
import type { Strings, Language } from "./copy";
import { LegalLinks, LegalDialog, FooterNotice } from "./Legal";
import type { LegalDoc } from "./legalCopy";
import type { Tab } from "./Navigation";
import { styles as s, welcome, radius, motion, theme } from "./styles";
import { type Glyph, Icon, Mark } from "./ui";
import {
  cream,
  pearl,
  glass,
  secondary,
  glassAction,
  heading2,
  heading3,
} from "./WelcomeStyles";
import { Float } from "./WelcomeMotion";

export function Headline({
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
export function FormPane({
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
  const [waiting, setWaiting] = useState(false);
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
        {!waiting && (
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
        )}
        <Access lang={lang} plain request={request} waiting={setWaiting} />
        <View style={{ gap: 6, marginTop: wide ? "auto" : undefined }}>
          <LegalLinks lang={lang} open={read} contact={contact} />
        </View>
        <LegalDialog doc={reading} lang={lang} close={() => read(null)} />
      </View>
    </Float>
  );
}

export function Features({ t, wide = false }: { t: Strings; wide?: boolean }) {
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
        {...heading2}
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
                {...heading3}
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

export function PrimaryCta({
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
export function About({ t, wide }: { t: Strings; wide: boolean }) {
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
        {...heading2}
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

export function Footer({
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
      <FooterNotice lang={lang} />
    </View>
  );
}

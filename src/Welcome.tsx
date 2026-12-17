import { useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
  type PressableStateCallbackType,
} from "react-native";
import { expo } from "../app.json";
import { Access } from "./AccountPanel";
import { SectionProgress, StickerFace } from "./AlbumView";
import { CollectorResult, TradeSummary } from "./TradeScreens";
import { tradeCopy } from "./tradeCopy";
import type { Language, Strings } from "./copy";
import { LegalDialog, LegalLinks, LegalPage } from "./Legal";
import type { LegalDoc } from "./legalCopy";
import type { Tab } from "./Navigation";
import { styles as s, theme } from "./styles";
import { Badge, Icon, Mark } from "./ui";

const palette = theme.welcome;
const focus = (state: PressableStateCallbackType) =>
  (state as { focused?: boolean }).focused
    ? {
        outlineWidth: 3,
        outlineStyle: "solid" as const,
        outlineColor: palette.brand,
        outlineOffset: 3,
      }
    : null;

// These numbers describe one example from both sides. Only presentation
// components are mounted, with no account, edit or proposal handlers.
const stickers = [
  ["041", 1],
  ["042", 2],
  ["043", 0],
  ["044", 0],
  ["045", 1],
  ["046", 2],
] as const;
const give = stickers.filter(([, n]) => n > 1).map(([code]) => code);
const receive = stickers.filter(([, n]) => !n).map(([code]) => code);
const result = {
  id: "example",
  alias: "PixelMint",
  avatar: null,
  area: null,
  band: null,
  give,
  receive,
  canGive: give.length,
  canReceive: receive.length,
  mutual: Math.min(give.length, receive.length),
  reputation: {
    verified: false,
    completed: 12,
    cancelled: 0,
    rating: 4.9,
    ratings: 8,
    newCollector: false,
  },
};
const line = (code: string) => ({ code, units: 1 });
const proposal = { give: give.map(line), receive: receive.map(line) };

function Preview({ lang, t }: { lang: Language; t: Strings }) {
  const trade = tradeCopy[lang];
  const owned = stickers.length - receive.length;
  return (
    <View
      style={[
        s.card,
        {
          borderColor: palette.line,
          padding: 18,
          gap: 16,
          shadowOpacity: 0.09,
          shadowRadius: 28,
          shadowOffset: { width: 0, height: 12 },
        },
      ]}
    >
      <View style={s.between}>
        <View style={s.row}>
          <Icon name="albums" color={palette.brand} />
          <Text style={s.section}>{t.welcomeAlbum}</Text>
        </View>
        <Text style={{ color: theme.muted, fontSize: 13 }}>
          {t.welcomeSample}
        </Text>
      </View>
      <View style={[s.row, { flexWrap: "nowrap" }]}>
        <SectionProgress
          owned={owned}
          total={stickers.length}
          color={palette.lime}
        />
        <Text style={s.strong}>
          {owned}/{stickers.length}
        </Text>
      </View>
      <View style={{ gap: 8 }}>
        {[stickers.slice(0, 3), stickers.slice(3)].map((row, i) => (
          <View key={i} style={{ flexDirection: "row", gap: 8 }}>
            {row.map(([code, n]) => (
              <View key={code} style={{ flex: 1 }}>
                <StickerFace code={code} n={n} lang={lang} preview />
              </View>
            ))}
          </View>
        ))}
      </View>
      <CollectorResult r={result} t={trade} />
      <View
        style={{
          backgroundColor: palette.surface,
          borderRadius: 12,
          padding: 14,
          gap: 5,
        }}
      >
        <View style={s.row}>
          <Icon name="trades" size={18} color={palette.brand} />
          <Text style={[s.strong, { color: palette.brand }]}>
            {trade.states.proposed}
          </Text>
        </View>
        <TradeSummary trade={proposal} t={trade} />
      </View>
    </View>
  );
}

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
  const wide = width >= 960;
  const [reading, read] = useState<LegalDoc | null>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const sectionY = useRef(0);
  const formY = useRef(0);
  function showForm() {
    if (typeof document !== "undefined") {
      const form = document.getElementById("welcome-access");
      form?.focus({ preventScroll: true });
      form?.scrollIntoView({ block: "start" });
    } else {
      scroll.current?.scrollTo({
        y: sectionY.current + formY.current,
        animated: false,
      });
    }
  }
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
  const frame = {
    width: "100%" as const,
    maxWidth: wide ? 1160 : 610,
    alignSelf: "center" as const,
    paddingHorizontal: wide ? 36 : 20,
  };
  const split = {
    flexDirection: wide ? ("row" as const) : ("column" as const),
    gap: wide ? 52 : 32,
  };
  const size = wide ? Math.min(58, width * 0.046) : Math.min(43, width * 0.093);
  return (
    <ScrollView
      ref={scroll}
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: "white" }}
    >
      <View style={[frame, s.between, { paddingVertical: 14, gap: 6 }]}>
        <View style={[s.row, { gap: 6 }]}>
          <Mark front={palette.brand} back={palette.lime} />
          <Text style={[s.logo, { fontSize: 24 }]}>{expo.name}</Text>
        </View>
        <View style={[s.row, { gap: 6 }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.otherLanguage}
            onPress={toggle}
            style={(state) => [
              s.button,
              { borderColor: "transparent", paddingHorizontal: 6 },
              focus(state),
            ]}
          >
            <Icon name="globe" size={17} />
            <Text style={s.strong}>{t.shortLanguage}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.accountHint}
            onPress={showForm}
            style={(state) => [
              s.button,
              {
                borderColor: palette.line,
                backgroundColor: state.pressed ? palette.soft : "white",
              },
              focus(state),
            ]}
          >
            <Text style={[s.strong, { color: palette.brand }]}>
              {t.account}
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={{ backgroundColor: palette.surface }}>
        <View
          style={[
            frame,
            split,
            {
              paddingVertical: wide ? 58 : 36,
              alignItems: wide ? "center" : "stretch",
            },
          ]}
        >
          <View style={[wide && { flex: 1.13 }, { gap: 22 }]}>
            <Text
              accessibilityRole="header"
              aria-level={1}
              style={{
                color: theme.ink,
                fontWeight: "700",
                fontSize: size,
                lineHeight: Math.round(size * 1.14),
                letterSpacing: -size * 0.035,
              }}
            >
              {t.welcomeHeadline}
              {"\n"}
              <Text style={{ color: palette.brand }}>{t.welcomeAccent}</Text>
            </Text>
            <Text
              style={{
                fontSize: wide ? 20 : 17,
                lineHeight: wide ? 30 : 26,
                color: theme.muted,
                maxWidth: 480,
              }}
            >
              {t.welcomeIntro}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={showForm}
              style={(state) => [
                s.button,
                {
                  alignSelf: wide ? "flex-start" : "stretch",
                  paddingHorizontal: 24,
                  minHeight: 54,
                  gap: 14,
                  borderWidth: 0,
                  backgroundColor: state.pressed ? theme.ink : palette.brand,
                },
                focus(state),
              ]}
            >
              <Text
                style={{
                  fontSize: 17,
                  fontWeight: "700",
                  color: "white",
                  flexShrink: 1,
                }}
              >
                {t.welcomeStart}
              </Text>
              <Icon name="arrow" color="white" />
            </Pressable>
          </View>
          <View style={wide ? { flex: 1 } : null}>
            <Preview lang={lang} t={t} />
          </View>
        </View>
      </View>

      <View style={[frame, split, { paddingVertical: wide ? 56 : 36 }]}>
        {(["albums", "trades", "owned"] as const).map((icon, i) => {
          const [title, description] = t.welcomeFeatures[i]!;
          return (
            <View key={icon} style={[wide && { flex: 1 }, { gap: 10 }]}>
              <Badge name={icon} color={palette.brand} bg={palette.soft} />
              <Text accessibilityRole="header" style={s.section}>
                {title}
              </Text>
              <Text style={[s.muted, { fontSize: 16, lineHeight: 24 }]}>
                {description}
              </Text>
            </View>
          );
        })}
      </View>

      <View
        onLayout={(e) => {
          sectionY.current = e.nativeEvent.layout.y;
        }}
        style={{ backgroundColor: palette.surface }}
      >
        <View style={[frame, split, { paddingVertical: wide ? 64 : 36 }]}>
          <View style={[wide && { flex: 1.13, paddingTop: 24 }, { gap: 28 }]}>
            <Text accessibilityRole="header" style={s.title}>
              {t.welcomeHow}
            </Text>
            {t.welcomeSteps.map(([title, description], i) => (
              <View key={i} style={{ flexDirection: "row", gap: 16 }}>
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    backgroundColor: palette.soft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={[s.strong, { color: palette.brand }]}>
                    {i + 1}
                  </Text>
                </View>
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={s.section}>{title}</Text>
                  <Text
                    style={[
                      s.muted,
                      { fontSize: 16, lineHeight: 24, maxWidth: 380 },
                    ]}
                  >
                    {description}
                  </Text>
                </View>
              </View>
            ))}
          </View>
          <View
            style={[wide && { flex: 1 }, { paddingTop: 8 }]}
            nativeID="welcome-access"
            tabIndex={-1}
            onLayout={(e) => {
              formY.current = e.nativeEvent.layout.y;
            }}
          >
            <View
              style={[
                s.card,
                { padding: wide ? 28 : 18, gap: 20, borderColor: palette.line },
              ]}
            >
              <View style={{ gap: 6 }}>
                <Text accessibilityRole="header" style={s.title}>
                  {t.welcomeTitle}
                </Text>
                <Text style={s.muted}>{t.welcomeAccount}</Text>
              </View>
              <Access lang={lang} plain />
              <LegalLinks lang={lang} open={read} accent={palette.brand} />
            </View>
          </View>
        </View>
      </View>
      <LegalDialog doc={reading} lang={lang} close={() => read(null)} />
    </ScrollView>
  );
}

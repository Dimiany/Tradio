import { ScrollView, Text, View, useWindowDimensions } from "react-native";
import { Access } from "./AccountPanel";
import type { Language, Strings } from "./copy";
import { LegalLinks, LegalPage } from "./Legal";
import type { Tab } from "./Navigation";
import { styles as s } from "./styles";
import { Badge, type Glyph } from "./ui";

/** Signed-out landing page: what Tradio does, then sign in or sign up. */
export function Welcome({
  lang,
  t,
  bar,
  tab,
  go,
}: {
  lang: Language;
  t: Strings;
  bar: React.ReactNode;
  tab: Tab;
  go: (tab: Tab) => void;
}) {
  const { width } = useWindowDimensions();
  const wide = width >= 780;
  const points: [Glyph, string][] = [
    ["albums", t.welcomeAlbums],
    ["trades", t.welcomeTrades],
    ["chat", t.welcomeChat],
  ];
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ flexGrow: 1 }}
    >
      {bar}
      <View style={s.body}>
        {tab === "terms" || tab === "privacy" ? (
          <LegalPage doc={tab} lang={lang} back={() => go("home")} />
        ) : (
          <View
            style={{
              gap: 18,
              flexDirection: wide ? "row" : "column",
              alignItems: wide ? "flex-start" : "stretch",
            }}
          >
            <View style={[s.card, wide && { flex: 1 }]}>
              <Text
                accessibilityRole="header"
                style={[s.title, !wide && { fontSize: 24 }]}
              >
                {t.welcomeTitle}
              </Text>
              <Text style={[s.muted, { fontSize: 16, lineHeight: 23 }]}>
                {t.welcomeIntro}
              </Text>
              {points.map(([icon, text]) => (
                <View key={icon} style={[s.row, { flexWrap: "nowrap" }]}>
                  <Badge name={icon} />
                  <Text style={[s.strong, { flex: 1 }]}>{text}</Text>
                </View>
              ))}
              <Text style={s.muted}>{t.welcomeAccount}</Text>
            </View>
            <View style={wide ? { flex: 1 } : undefined}>
              <Access lang={lang} />
            </View>
          </View>
        )}
        <View style={{ gap: 6, paddingTop: 8 }}>
          <Text style={[s.muted, { textAlign: "center", fontSize: 12 }]}>
            {t.unofficial}
          </Text>
          <LegalLinks lang={lang} open={go} />
        </View>
      </View>
    </ScrollView>
  );
}

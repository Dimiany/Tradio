import { Text, View } from "react-native";
import { legalCopy, type LegalDoc } from "./legalCopy";
import { Button } from "./ui";
import { styles as s, theme } from "./styles";
import type { Language } from "./copy";

/** Terms or privacy notice. Readable without signing in. */
export function LegalPage({
  doc,
  lang,
  back,
}: {
  doc: LegalDoc;
  lang: Language;
  back?: () => void;
}) {
  const t = legalCopy[lang];
  const page = t[doc];
  return (
    <View style={s.card}>
      {back && <Button link icon="left" label={t.back} action={back} />}
      <Text style={s.muted}>{page.updated}</Text>
      <View
        style={{
          backgroundColor: theme.warnSoft,
          padding: 12,
          borderRadius: 12,
        }}
      >
        <Text style={{ color: theme.warn, fontSize: 13, lineHeight: 19 }}>
          {t.draft}
        </Text>
      </View>
      {page.sections.map((section) => (
        <View key={section.title} style={{ gap: 6 }}>
          <Text accessibilityRole="header" style={s.section}>
            {section.title}
          </Text>
          {section.body.map((paragraph) => (
            <Text key={paragraph} style={[s.muted, { color: theme.ink }]}>
              {paragraph}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Footer and onboarding links to both documents. */
export function LegalLinks({
  lang,
  open,
}: {
  lang: Language;
  open: (doc: LegalDoc) => void;
}) {
  const t = legalCopy[lang];
  return (
    <View style={[s.row, { justifyContent: "center", flexWrap: "wrap" }]}>
      <Button link label={t.terms.title} action={() => open("terms")} />
      <Button link label={t.privacy.title} action={() => open("privacy")} />
    </View>
  );
}

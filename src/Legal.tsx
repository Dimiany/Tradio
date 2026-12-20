import { requestCopy } from "./requestCopy";
import { CookieOptions } from "./CookieOptions";
import { useEffect } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { legalCopy, type LegalDoc } from "./legalCopy";
import { BackButton, Button, Icon } from "./ui";
import { styles as s, theme } from "./styles";
import { copy, type Language } from "./copy";

/** The text of the terms or the privacy notice, without a frame. */
function LegalContent({ doc, lang }: { doc: LegalDoc; lang: Language }) {
  const t = legalCopy[lang];
  const page = t[doc];
  return (
    <View style={{ gap: 14 }}>
      <Text style={s.muted}>{page.updated}</Text>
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

/** Title with a close (X) button, shared by the page and the dialog. */
function LegalHeader({
  doc,
  lang,
  close,
}: {
  doc: LegalDoc;
  lang: Language;
  close?: () => void;
}) {
  const t = legalCopy[lang];
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <Text
        accessibilityRole="header"
        style={{ flex: 1, fontSize: 22, fontWeight: "800", color: theme.ink }}
      >
        {t[doc].title}
      </Text>
      {close && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.close}
          onPress={close}
          hitSlop={8}
          style={({ pressed }) => ({
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: pressed ? theme.line : "transparent",
          })}
        >
          <Icon name="close" color={theme.ink} size={22} />
        </Pressable>
      )}
    </View>
  );
}

/** Terms or privacy notice as a page (#terms, #privacy). Readable without signing in. */
export function LegalPage({
  doc,
  lang,
  back,
}: {
  doc: LegalDoc;
  lang: Language;
  back?: () => void;
}) {
  return (
    <View style={s.card}>
      {back && <BackButton lang={lang} action={back} />}
      <LegalHeader doc={doc} lang={lang} close={back} />
      <LegalContent doc={doc} lang={lang} />
      {back && <Button active label={legalCopy[lang].close} action={back} />}
    </View>
  );
}

/**
 * Terms or privacy notice over the current screen, so nothing typed is lost.
 * Closes with the X, the Close button, Escape (web) or the back gesture, and by
 * pressing outside the panel.
 */
export function LegalDialog({
  doc,
  lang,
  close,
}: {
  doc: LegalDoc | null;
  lang: Language;
  close: () => void;
}) {
  // react-native-web's Modal ignores Escape; close on it like a native dialog.
  useEffect(() => {
    if (!doc || Platform.OS !== "web" || typeof document === "undefined")
      return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [doc, close]);
  return (
    <Modal
      visible={!!doc}
      transparent
      animationType="fade"
      onRequestClose={close}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(3,8,18,0.7)",
          justifyContent: "center",
          padding: 16,
        }}
      >
        <Pressable
          accessible={false}
          onPress={close}
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
        />
        {doc && (
          <View
            accessibilityViewIsModal
            style={{
              maxWidth: 760,
              width: "100%",
              maxHeight: "90%",
              alignSelf: "center",
              backgroundColor: theme.solid,
              borderRadius: 18,
              overflow: "hidden",
            }}
          >
            <View
              style={{
                paddingHorizontal: 20,
                paddingVertical: 12,
                borderBottomWidth: 1,
                borderBottomColor: theme.line,
              }}
            >
              <BackButton lang={lang} action={close} />
              <LegalHeader doc={doc} lang={lang} close={close} />
            </View>
            <ScrollView contentContainerStyle={{ padding: 20 }}>
              <LegalContent doc={doc} lang={lang} />
            </ScrollView>
            <View
              style={{
                padding: 16,
                borderTopWidth: 1,
                borderTopColor: theme.line,
                alignItems: "flex-end",
              }}
            >
              <Button active label={legalCopy[lang].close} action={close} />
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

/** Footer and onboarding links to both documents. */
export function LegalLinks({
  lang,
  open,
  contact,
  signedIn,
}: {
  contact?: () => void;
  signedIn?: boolean;
  lang: Language;
  open: (doc: LegalDoc) => void;
}) {
  const t = legalCopy[lang];
  return (
    <View style={[s.row, { justifyContent: "center", flexWrap: "wrap" }]}>
      <Button link label={t.terms.title} action={() => open("terms")} />
      <Button link label={t.privacy.title} action={() => open("privacy")} />
      <CookieOptions lang={lang} />
      {contact && (
        <Button
          link
          label={
            signedIn ? requestCopy[lang].support : requestCopy[lang].contact
          }
          action={contact}
        />
      )}
    </View>
  );
}

/** The credit, copyright and non-affiliation lines shown under every page. */
export function FooterNotice({ lang }: { lang: Language }) {
  const t = copy[lang];
  return (
    <>
      {[t.footerCreated, t.footerRights, t.footerUnofficial].map((line) => (
        <Text
          key={line}
          style={{ color: theme.faint, fontSize: 12.5, textAlign: "center" }}
        >
          {line}
        </Text>
      ))}
    </>
  );
}

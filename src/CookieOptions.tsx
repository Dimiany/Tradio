import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Modal, ScrollView, Text, View } from "react-native";
import { googleClientId, googleSignIn } from "./accounts";
import { Button } from "./ui";
import { legalCopy } from "./legalCopy";
import { styles as s, theme } from "./styles";
import type { Language } from "./copy";

const enabled = Boolean(googleSignIn && googleClientId);
const key = "tradio.googleButton.v1";
type Choice = "necessary" | "all";
const preferences = createContext<{
  choice: Choice | null;
  save: (choice: Choice) => void;
}>({ choice: null, save: () => {} });

function readChoice(): Choice | null {
  if (!enabled) return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const { choice, expires } = JSON.parse(raw);
    if (
      typeof expires === "number" &&
      expires > Date.now() &&
      (choice === "necessary" || choice === "all")
    )
      return choice;
  } catch {
    // A blocked browser store must never enable optional scripts.
  }
  return null;
}

function clearGoogleState() {
  try {
    document.cookie = "g_state=; Max-Age=0; Path=/";
  } catch {
    // The browser may block all cookie access.
  }
}

export function CookieProvider({ children }: { children: ReactNode }) {
  const [choice, setChoice] = useState(readChoice);
  useEffect(() => {
    if (!enabled) return;
    function sync(event: StorageEvent) {
      if (event.key === key || event.key === null) setChoice(readChoice());
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => {
    if (enabled && choice !== "all") clearGoogleState();
  }, [choice]);

  function save(next: Choice) {
    const expiry = new Date();
    expiry.setMonth(expiry.getMonth() + 6);
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ choice: next, expires: expiry.getTime() }),
      );
    } catch {
      // Remember the choice in memory for this visit.
    }
    setChoice(next);
  }
  return (
    <preferences.Provider value={{ choice, save }}>
      {children}
    </preferences.Provider>
  );
}

export function useEmbeddedGoogle() {
  return useContext(preferences).choice === "all";
}

const copy = {
  el: {
    title: "Cookies και απόρρητο",
    description:
      "Χρησιμοποιούμε τον χώρο αποθήκευσης της συσκευής σου για τη σύνδεση, τη γλώσσα και τις επιλογές σου.",
    optional:
      "Αν συμφωνείς, θα φορτώσουμε το ενσωματωμένο κουμπί της Google. Η Google θα λάβει τη διεύθυνση IP σου και μπορεί να χρησιμοποιήσει cookies για να εμφανίσει τον λογαριασμό σου. Με τα απαραίτητα μόνο, μπορείς πάλι να συνδεθείς στη σελίδα της Google.",
    change: "Μπορείς να αλλάξεις την επιλογή σου από τις Ρυθμίσεις cookies.",
    settings: "Ρυθμίσεις cookies",
    necessary: "Μόνο απαραίτητα",
    all: "Αποδοχή όλων",
    current: "Τρέχουσα επιλογή",
  },
  en: {
    title: "Cookies and privacy",
    description:
      "We use storage on your device for sign-in, language and preferences.",
    optional:
      "If you agree, we’ll load Google’s embedded button. Google will receive your IP address and may use cookies to show your account. With necessary cookies only, you can still sign in on Google’s website.",
    change: "You can change your choice in Cookie settings.",
    settings: "Cookie settings",
    necessary: "Necessary only",
    all: "Accept all",
    current: "Current choice",
  },
};

export function CookieOptions({
  lang,
  initial = false,
}: {
  lang: Language;
  initial?: boolean;
}) {
  const { choice, save } = useContext(preferences);
  const [open, setOpen] = useState(false);
  const t = copy[lang];
  if (!enabled) return null;
  function select(value: Choice) {
    save(value);
    setOpen(false);
  }
  return (
    <>
      {!initial && (
        <Button link label={t.settings} action={() => setOpen(true)} />
      )}
      <Modal
        transparent
        visible={initial ? choice === null : open}
        onRequestClose={() => (initial ? select("necessary") : setOpen(false))}
      >
        <View
          style={{
            flex: 1,
            justifyContent: "flex-end",
            padding: 16,
            backgroundColor: "rgba(8,4,22,0.55)",
          }}
        >
          <View
            accessibilityViewIsModal
            style={{
              width: "100%",
              maxWidth: 640,
              alignSelf: "center",
              maxHeight: "95%",
              backgroundColor: theme.surface,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: theme.line,
              overflow: "hidden",
            }}
          >
            <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
              <Text accessibilityRole="header" style={s.section}>
                {t.title}
              </Text>
              <Text style={s.text}>{t.description}</Text>
              <Text style={s.text}>{t.optional}</Text>
              <Text style={s.muted}>{t.change}</Text>
              <Button
                link
                label={legalCopy[lang].privacy.title}
                action={() =>
                  window.open(
                    lang === "el" ? "/privacy/" : "/en/privacy/",
                    "_blank",
                    "noopener,noreferrer",
                  )
                }
              />
              {choice && (
                <Text style={s.strong}>
                  {t.current} · {t[choice]}
                </Text>
              )}
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                {(["necessary", "all"] as const).map((value) => (
                  <View key={value} style={{ flexGrow: 1, flexBasis: 190 }}>
                    <Button
                      wide
                      colors={theme.welcomeAction}
                      label={t[value]}
                      action={() => select(value)}
                    />
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import type { Album, CollectionMode, Stock } from "./domain";
import type { Language, Strings } from "./copy";
import { shareList } from "./shareList";
import { paper, styles as s, theme } from "./styles";
import { Button } from "./ui";

async function copyText(text: string) {
  const nav = globalThis.navigator as Navigator | undefined;
  if (nav?.clipboard?.writeText) {
    await nav.clipboard.writeText(text);
    return;
  }
  // Older browsers and insecure contexts: a temporary textarea copy.
  const doc = globalThis.document;
  if (!doc) throw Error("No clipboard");
  const area = doc.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  doc.body.appendChild(area);
  area.select();
  try {
    if (!doc.execCommand("copy")) throw Error("Copy failed");
  } finally {
    area.remove();
  }
}

/**
 * Share the missing/duplicates list: the system share sheet where the
 * browser offers one, clipboard everywhere else, with copied feedback.
 */
export function ShareListButton({
  album,
  stock,
  lang,
  t,
  tone = "navy",
  mode = "full",
  missingCodes = [],
}: {
  album: Album;
  stock: Stock;
  lang: Language;
  t: Strings;
  mode?: CollectionMode;
  missingCodes?: readonly string[];
  /** "paper" sits on the album sheet, "navy" on the frame. */
  tone?: "navy" | "paper";
}) {
  const [feedback, setFeedback] = useState<"copied" | "failed">();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  function announce(next: "copied" | "failed") {
    setFeedback(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setFeedback(undefined), 4000);
  }
  async function share() {
    const text = shareList(album, stock, lang, undefined, mode, missingCodes);
    const nav = globalThis.navigator as
      | (Navigator & {
          share?: (data: { title: string; text: string }) => Promise<void>;
        })
      | undefined;
    if (nav?.share) {
      try {
        await nav.share({ title: "Tradio", text });
        return;
      } catch (error) {
        // A dismissed share sheet is not a failure; anything else falls
        // back to the clipboard so the list is never lost.
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await copyText(text);
      announce("copied");
    } catch {
      announce("failed");
    }
  }
  return (
    <View style={[s.row, { gap: 8 }]}>
      <Button
        icon="share"
        label={
          mode === "full"
            ? t.shareList
            : lang === "el"
              ? "Κοινοποίηση απλής λίστας"
              : "Share simple list"
        }
        action={() => void share()}
        colors={
          tone === "paper"
            ? { bg: paper.bright, fg: paper.ink, border: paper.line }
            : undefined
        }
      />
      {!!feedback && (
        <Text
          accessibilityLiveRegion="polite"
          style={{
            color:
              feedback === "copied"
                ? tone === "paper"
                  ? paper.mintInk
                  : theme.limeInk
                : theme.danger,
            fontSize: 13.5,
            fontWeight: "700",
          }}
        >
          {feedback === "copied" ? t.copied : t.copyFailed}
        </Text>
      )}
    </View>
  );
}

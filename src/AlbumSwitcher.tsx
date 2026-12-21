import { useEffect, useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import { albumTitle, completionLabel, summarizeAlbum } from "./domain";
import type { Album, Library } from "./domain";
import type { Language, Strings } from "./copy";
import { CoverThumb, SlotStrip } from "./paper";
import { paper, radius, styles as s, theme } from "./styles";
import { Button, Icon } from "./ui";

/** Past this many followed albums the list gets a search box. */
const searchFrom = 6;

/**
 * A dropdown to jump between the albums a collector follows. It replaces the
 * "Change album" card on the Albums and Trades screens: one tap, no page
 * jump, current album marked, progress visible. Adding or removing albums
 * stays in the full list behind the "Manage albums" link.
 */
export function AlbumSwitcher({
  options,
  followed,
  library,
  album,
  lang,
  t,
  select,
  manage,
}: {
  options: readonly Album[];
  followed: string[];
  library: Library;
  album: Album;
  lang: Language;
  t: Strings;
  select: (album: Album) => void;
  /** Opens the full album list, where albums are added and removed. */
  manage: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const mine = options.filter((a) => followed.includes(a.id));
  const search = query.trim().toLocaleLowerCase(lang);
  const shown = mine.filter((a) =>
    albumTitle(a, lang).toLocaleLowerCase(lang).includes(search),
  );
  const close = () => {
    setOpen(false);
    setQuery("");
  };
  useEffect(() => {
    if (!open || Platform.OS !== "web") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  // With nothing else to switch to, the button goes straight to the full list.
  const alone = mine.length < 2;
  return (
    <View style={{ position: "relative", zIndex: open ? 30 : 1 }}>
      <Button
        label={t.choose}
        icon="albums"
        trailing={alone ? undefined : "down"}
        active={open}
        action={alone ? manage : () => (open ? close() : setOpen(true))}
      />
      {open && (
        <>
          {/* Taps outside the panel close it. */}
          <Pressable
            accessibilityElementsHidden
            importantForAccessibility="no"
            tabIndex={-1}
            onPress={close}
            style={
              {
                position: Platform.OS === "web" ? "fixed" : "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
              } as never
            }
          />
          <View
            accessibilityRole="menu"
            accessibilityLabel={t.choose}
            style={{
              position: "absolute",
              top: 54,
              right: 0,
              width: 340,
              maxWidth: "100%",
              minWidth: 280,
              gap: 8,
              padding: 10,
              backgroundColor: paper.sheet,
              borderRadius: radius.card,
              borderWidth: 1,
              borderColor: paper.line,
              shadowColor: "#000000",
              shadowOpacity: 0.35,
              shadowRadius: 18,
              shadowOffset: { width: 0, height: 8 },
              elevation: 8,
            }}
          >
            {mine.length >= searchFrom && (
              <TextInput
                style={s.field}
                accessibilityLabel={t.searchAlbums}
                placeholder={t.searchAlbums}
                placeholderTextColor={theme.muted}
                value={query}
                onChangeText={setQuery}
              />
            )}
            {shown.map((a) => {
              const title = albumTitle(a, lang);
              const current = a.id === album.id;
              const live = a.status !== "coming-soon";
              const stock = library[a.id] ?? {};
              const summary = summarizeAlbum(a, stock);
              return (
                <Pressable
                  key={a.id}
                  accessibilityRole="menuitem"
                  accessibilityLabel={title}
                  accessibilityState={{ selected: current, disabled: !live }}
                  disabled={!live}
                  onPress={() => {
                    close();
                    if (!current) select(a);
                  }}
                  style={({ pressed }) => [
                    {
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      minHeight: 56,
                      padding: 8,
                      borderRadius: radius.control,
                      borderWidth: 1,
                      borderColor: current ? paper.orangeBright : "transparent",
                      backgroundColor: current ? "#ffffff" : "transparent",
                      opacity: pressed ? 0.6 : live ? 1 : 0.7,
                    },
                  ]}
                >
                  <CoverThumb album={a} lang={lang} width={34} />
                  <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
                    <Text
                      style={{
                        color: paper.ink,
                        fontSize: 15,
                        fontWeight: "700",
                      }}
                    >
                      {title}
                    </Text>
                    {live ? (
                      <>
                        <SlotStrip
                          percent={
                            summary.base.total
                              ? (summary.base.owned * 100) / summary.base.total
                              : 0
                          }
                          slots={10}
                          style={{ flex: 0, maxWidth: 200 }}
                        />
                        <Text style={{ color: paper.muted, fontSize: 13 }}>
                          {`${completionLabel(a, stock, t.extraTag)} · ${summary.percent}%`}
                        </Text>
                      </>
                    ) : (
                      <Text style={{ color: paper.muted, fontSize: 13 }}>
                        {t.comingSoon}
                      </Text>
                    )}
                  </View>
                  {current && (
                    <View accessibilityLabel={t.active}>
                      <Icon name="check" color={paper.mintInk} size={20} />
                    </View>
                  )}
                </Pressable>
              );
            })}
            {shown.length === 0 && (
              <Text style={{ color: paper.muted, fontSize: 14, padding: 8 }}>
                {t.noAlbums}
              </Text>
            )}
            <View
              style={{
                borderTopWidth: 1,
                borderTopColor: paper.line,
                paddingTop: 8,
                alignItems: "flex-start",
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.manageAlbums}
                onPress={() => {
                  close();
                  manage();
                }}
                style={{ minHeight: 44, justifyContent: "center" }}
              >
                <Text
                  style={{
                    color: paper.ink,
                    fontSize: 15,
                    fontWeight: "800",
                    textDecorationLine: "underline",
                  }}
                >
                  {t.manageAlbums}
                </Text>
              </Pressable>
            </View>
          </View>
        </>
      )}
    </View>
  );
}

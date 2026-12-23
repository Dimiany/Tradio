import { useEffect, useRef, useState } from "react";
import { Platform, Text, View, useWindowDimensions } from "react-native";
import { extraVariant } from "./catalogue";
import { collectorAgentCopy } from "./collectorAgentCopy";
import type { Entry, Proposal } from "./collectorAgentParse";
import type { Language } from "./copy";
import { albumTitle, type Album } from "./domain";
import { Perforation, slotStyle } from "./paper";
import { extraRarity, paper, printShadow, radius, theme } from "./styles";
import { Button, Icon } from "./ui";

// A long list folds, so the buttons stay close to the first lines.
const folded = 6;
const quiet = { bg: paper.bright, fg: paper.ink, border: paper.dash };
const small = { color: paper.muted, fontSize: 13, lineHeight: 18 };

/**
 * A proposal drawn as an album sheet: one line per sticker with what the list
 * holds now and what it will hold. Nothing here writes; `confirm` does.
 */
export function CollectorAgentProposal({
  album,
  lang,
  proposal,
  current,
  found,
  note,
  working,
  confirm,
  cancel,
  openLists,
}: {
  album: Album;
  lang: Language;
  proposal: Proposal;
  /** Copies (or 1 for a listed missing sticker) the list holds now. */
  current: (code: string) => number;
  /** The album keeps a missing-only list, where a new sticker leaves it. */
  found: boolean;
  note?: string;
  working: boolean;
  /** Absent when the proposal cannot be saved; the sheet then says why. */
  confirm?: () => void;
  cancel: () => void;
  openLists?: () => void;
}) {
  const t = collectorAgentCopy[lang];
  const { width } = useWindowDimensions();
  const [all, setAll] = useState(false);
  const sheet = useRef<React.ComponentRef<typeof View>>(null);
  const { entries, invalid, kind } = proposal;
  const shown =
    all || entries.length <= folded + 1 ? entries : entries.slice(0, folded);
  const narrow = width < 360;
  const columns = width >= 780 && entries.length > 1 ? 2 : 1;

  // Bring the whole sheet, with its buttons, above the phone navigation.
  useEffect(() => {
    if (Platform.OS !== "web") return;
    (sheet.current as unknown as HTMLElement | null)?.scrollIntoView({
      block: "nearest",
    });
  }, []);

  return (
    <View ref={sheet} style={{ paddingBottom: 24, marginBottom: -18 }}>
      <View
        style={{
          backgroundColor: paper.sheet,
          borderRadius: radius.sheet,
          ...printShadow,
        }}
      >
        <View style={{ padding: 16, paddingBottom: 12, gap: 2 }}>
          <Text
            accessibilityLiveRegion="polite"
            style={{
              color: paper.ink,
              fontSize: 18,
              fontWeight: "800",
              letterSpacing: -0.3,
            }}
          >
            {t[kind]}
          </Text>
          <Text style={small}>
            {albumTitle(album, lang)}
            {entries.length > 0 && " · " + t.codes(entries.length)}
          </Text>
        </View>
        <Perforation
          count={width >= 780 ? 84 : 30}
          style={{ marginHorizontal: 12 }}
        />
        {entries.length > 0 && (
          <View
            role="list"
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              paddingHorizontal: narrow ? 12 : 16,
              paddingTop: 6,
              columnGap: 32,
            }}
          >
            {shown.map(({ code, printed, quantity }: Entry) => (
              <Line
                key={code}
                album={album}
                lang={lang}
                code={code}
                printed={printed}
                kind={kind}
                before={current(code)}
                after={
                  kind === "add" && !found ? current(code) + quantity : quantity
                }
                found={found}
                half={columns === 2}
                narrow={narrow}
              />
            ))}
          </View>
        )}
        {entries.length > folded + 1 && (
          <View
            style={{
              paddingHorizontal: 16,
              paddingTop: 10,
              alignItems: width >= 780 ? "flex-start" : "stretch",
            }}
          >
            <Button
              label={all ? t.showFewer : t.showAll(entries.length)}
              action={() => setAll(!all)}
              colors={quiet}
            />
          </View>
        )}
        {invalid.length > 0 && (
          <View
            style={{
              margin: 16,
              marginBottom: 0,
              padding: 12,
              gap: 8,
              borderRadius: radius.control,
              backgroundColor: paper.coralBg,
            }}
          >
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Icon name="info" color={paper.coralInk} size={18} />
              <Text
                style={{
                  flex: 1,
                  color: paper.coralInk,
                  fontSize: 14,
                  lineHeight: 19,
                  fontWeight: "700",
                }}
              >
                {t.invalid}
              </Text>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {invalid.map((code) => (
                <Text
                  key={code}
                  style={{
                    maxWidth: "100%",
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                    borderRadius: radius.slot,
                    borderWidth: 1,
                    borderColor: paper.coralInk,
                    backgroundColor: paper.bright,
                    color: paper.coralInk,
                    fontSize: 14,
                    fontWeight: "700",
                  }}
                >
                  {code}
                </Text>
              ))}
            </View>
          </View>
        )}
        <View style={{ padding: 16, paddingTop: 14, gap: 12 }}>
          {!!note && <Text style={small}>{note}</Text>}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {confirm && (
              <Button
                label={t.confirm}
                icon="check"
                action={confirm}
                colors={{ bg: theme.orange, fg: theme.onBrand }}
                disabled={working}
              />
            )}
            <Button
              label={t.cancel}
              action={cancel}
              colors={quiet}
              disabled={working}
            />
            {!confirm && !invalid.length && entries.length > 0 && openLists && (
              <Button
                label={t.openLists}
                action={openLists}
                colors={quiet}
                disabled={working}
              />
            )}
          </View>
        </View>
      </View>
    </View>
  );
}

function Line({
  album,
  lang,
  code,
  printed,
  kind,
  before,
  after,
  found,
  half,
  narrow,
}: {
  album: Album;
  lang: Language;
  code: string;
  printed: string;
  kind: Proposal["kind"];
  before: number;
  after: number;
  found: boolean;
  half: boolean;
  /** Tighter gaps leave room for the longest word of a name at 320 px. */
  narrow: boolean;
}) {
  const t = collectorAgentCopy[lang];
  const name = album.sticker(code)?.name;
  const variant = extraVariant(album, code);
  const tone = variant && extraRarity[variant.rarity];
  const spares = kind === "duplicates" || (kind === "add" && !found);
  const same = before === after;
  // A proposal sets the count, so say it when that takes copies away.
  const remark = !spares
    ? kind === "add"
      ? before
        ? t.found
        : t.notListed
      : same
        ? t.listed
        : t.added
    : same
      ? t.same
      : after < before
        ? t.lower
        : "";
  return (
    <View
      role="listitem"
      accessibilityLabel={[
        printed,
        name,
        spares && (kind === "add" ? t.copies : t.change)(before, after),
        remark,
      ]
        .filter(Boolean)
        .join(", ")}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: narrow ? 8 : 12,
        minHeight: 52,
        paddingVertical: 7,
        borderBottomWidth: 1,
        borderBottomColor: paper.line,
        // Two columns share the row minus their 32 px gap.
        width: half ? ("calc(50% - 16px)" as unknown as "50%") : "100%",
      }}
    >
      <View
        style={[
          slotStyle(spares ? "spare" : "missing"),
          {
            minWidth: narrow ? 56 : 62,
            paddingHorizontal: narrow ? 4 : 7,
            paddingVertical: 7,
          },
          tone && { backgroundColor: tone.soft, borderColor: tone.border },
        ]}
      >
        <Text
          style={{
            color: tone ? tone.ink : paper.ink,
            fontSize: 15,
            fontWeight: "800",
            textAlign: "center",
          }}
        >
          {printed}
        </Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        {!!name && (
          <Text
            style={{
              color: paper.ink,
              fontSize: 14,
              lineHeight: 19,
              fontWeight: "600",
            }}
          >
            {name}
          </Text>
        )}
        {spares && !!remark && (
          <Text style={[small, !same && { color: paper.coralInk }]}>
            {remark}
          </Text>
        )}
      </View>
      {spares ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: narrow ? 3 : 7,
          }}
        >
          <Text style={{ color: paper.muted, fontSize: 16, fontWeight: "600" }}>
            {before}
          </Text>
          <Icon name="arrow" color={paper.faint} size={15} />
          <Text
            style={{
              minWidth: narrow ? 14 : 20,
              textAlign: "right",
              color: same
                ? paper.muted
                : after < before
                  ? paper.coralInk
                  : paper.mintInk,
              fontSize: 21,
              fontWeight: "800",
            }}
          >
            {after}
          </Text>
        </View>
      ) : (
        <Text
          style={{
            color: same ? paper.muted : paper.mintInk,
            fontSize: 14,
            fontWeight: "700",
          }}
        >
          {remark}
        </Text>
      )}
    </View>
  );
}

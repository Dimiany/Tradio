import { quickTitle } from "./matchingCopy";
import { errorCode } from "./accounts";
import { blockCollector } from "./chat";
import { tradeCopy } from "./tradeCopy";
import { quickMatches } from "./quickMatches";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import {
  fetchMatches,
  type Band,
  type CollectorMatch,
  type MatchList,
} from "./matching";
import { displayCode, extraVariant, type Album } from "./domain";
import { copy, type Language } from "./copy";
import { extraRarity, styles as s, theme } from "./styles";
import { Button } from "./ui";

import { labels } from "./matchingCopy";

export function CollectorMatches({
  quick = false,
  owner,
  album,
  lang,
  open,
  profile,
  propose,
  message,
  follow,
}: {
  quick?: boolean;
  owner: string;
  album: Album;
  lang: Language;
  open?: () => void;
  profile: () => void;
  /** Deep links by match id, the same id collector cards and chat use. */
  propose?: (matchId: string) => void;
  message?: (matchId: string) => void;
  follow?: (matchId: string, alias: string) => React.ReactNode;
}) {
  const t = copy[lang];
  const m = labels[lang];
  const [list, setList] = useState<MatchList>();
  // Only what this collector sees. Everyone takes part in suggestions.
  const [band, setBand] = useState<Band>();
  const [details, setDetails] = useState<CollectorMatch>();
  const [blocking, setBlocking] = useState(false);
  const [busy, setBusy] = useState(true);
  const [notice, setNotice] = useState<"unavailable" | "blocked">();
  const [error, setError] = useState<"failed" | "limited">();

  async function load(within: Band | undefined) {
    setDetails(undefined);
    setBlocking(false);
    setList(await fetchMatches(owner, album, undefined, within));
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    setNotice(undefined);
    try {
      await action();
    } catch (problem) {
      setList(undefined);
      setDetails(undefined);
      setBlocking(false);
      setError(errorCode(problem) === "PT429" ? "limited" : "failed");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void run(() => load(band));
  }, [owner, album]);

  function filterBy(next?: Band) {
    setBand(next);
    void run(() => load(next));
  }

  function show(match: CollectorMatch) {
    setDetails(undefined);
    setBlocking(false);
    if (details?.id === match.id) return;
    void run(async () => {
      const fresh = await fetchMatches(owner, album, match.id);
      if (fresh.matches[0]) setDetails(fresh.matches[0]);
      else {
        await load(band);
        setNotice("unavailable");
      }
    });
  }

  function block(match: CollectorMatch) {
    void run(async () => {
      await blockCollector(owner, match.id);
      await load(band);
      setNotice("blocked");
    });
  }

  const where = ({ area, band }: CollectorMatch) =>
    [
      area && (tradeCopy[lang].areas[area] ?? area),
      band === null ? null : m.bands[band],
    ].filter(Boolean);
  const results = quick && list ? quickMatches(list.matches) : list?.matches;
  return (
    <View style={s.card}>
      <Text style={s.section}>{quick ? quickTitle[lang] : t.matches}</Text>
      {open ? (
        <>
          {!!list?.matches.length && (
            <Text accessibilityLiveRegion="polite" style={s.strong}>
              {m.matchCount(list.matches.length)}
            </Text>
          )}
          <Button link label={t.see} icon="trades" action={open} />
        </>
      ) : (
        <>
          {error && (
            <Text accessibilityRole="alert" style={s.text}>
              {m[error]}
            </Text>
          )}
          {notice && <Text accessibilityLiveRegion="polite">{m[notice]}</Text>}
          {busy && (
            <Text style={s.muted} accessibilityLiveRegion="polite">
              {m.loading}
            </Text>
          )}
          {list && (
            <>
              {!quick &&
                (list.hasArea ? (
                  <View
                    role="group"
                    aria-label={m.filter}
                    style={[s.row, { flexWrap: "wrap" }]}
                  >
                    {(
                      [
                        [undefined, m.all],
                        [2, m.within],
                        [0, m.near],
                      ] as const
                    ).map(([value, label]) => (
                      <Button
                        key={label}
                        label={label}
                        active={band === value}
                        icon={band === value ? "check" : undefined}
                        disabled={busy}
                        action={() => filterBy(value)}
                      />
                    ))}
                  </View>
                ) : (
                  <View style={[s.row, { flexWrap: "wrap" }]}>
                    <Text style={s.muted}>{m.addArea}</Text>
                    <Button label={t.profile} action={profile} />
                  </View>
                ))}
              {!busy && !results?.length && (
                <Text style={s.muted}>
                  {band === undefined ? t.noMatch : m.noneNear}
                </Text>
              )}
              {!busy &&
                results?.map((match) => {
                  const current = details?.id === match.id ? details : match;
                  const expanded = current === details;
                  const direction = !current.give.length
                    ? t.receive
                    : !current.receive.length
                      ? t.give
                      : t.pairs;
                  return (
                    <View key={match.id} style={{ gap: 6 }}>
                      <View style={[s.between, { flexWrap: "wrap" }]}>
                        <Text style={s.strong}>
                          {[
                            current.alias,
                            !quick && `${direction} ${current.pairs}`,
                            ...where(current),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </Text>
                        <Button
                          label={expanded ? t.hide : t.details}
                          hint={`${expanded ? t.hide : t.details} · ${current.alias}`}
                          action={() => show(match)}
                        />
                      </View>
                      {quick && !expanded ? (
                        <Text style={s.text}>
                          {t.receive} {current.pairs} · {t.give}{" "}
                          {current.give.length ? current.pairs : 0}
                        </Text>
                      ) : (
                        (["give", "receive"] as const).map((side) => {
                          const all = current[side];
                          if (!all.length) return null;
                          // Collapsed rows preview a few codes; the expanded
                          // row lists every code the match can swap.
                          const shown = expanded ? all : all.slice(0, 3);
                          return (
                            <Text key={side} style={s.muted}>
                              {t[side]}
                              {expanded ? ` (${all.length})` : ""}
                              {" · "}
                              {shown.map((code, index) => {
                                const variant = extraVariant(album, code);
                                return (
                                  <Text
                                    key={code}
                                    style={
                                      variant
                                        ? {
                                            color:
                                              variant.rarity === "superRare"
                                                ? extraRarity.superRare.accent
                                                : theme.orange,
                                            fontWeight: "800",
                                          }
                                        : undefined
                                    }
                                  >
                                    {index ? ", " : ""}
                                    {"#" + displayCode(album, code)}
                                  </Text>
                                );
                              })}
                              {!expanded && current.pairs > shown.length
                                ? " …"
                                : ""}
                            </Text>
                          );
                        })
                      )}
                      {expanded && (
                        <>
                          {blocking && (
                            <Text style={s.text}>{m.blockPrompt}</Text>
                          )}
                          <View style={[s.row, { flexWrap: "wrap" }]}>
                            {propose && (
                              <Button
                                active
                                label={m.propose}
                                hint={`${m.propose} · ${current.alias}`}
                                action={() => propose(current.id)}
                              />
                            )}
                            {follow?.(current.id, current.alias)}
                            {message && (
                              <Button
                                icon="chat"
                                label={m.message}
                                hint={`${m.message} · ${current.alias}`}
                                action={() => message(current.id)}
                              />
                            )}
                            <Button
                              label={m.block}
                              action={() =>
                                blocking ? block(current) : setBlocking(true)
                              }
                            />
                            {blocking && (
                              <Button
                                label={m.cancel}
                                action={() => setBlocking(false)}
                              />
                            )}
                          </View>
                        </>
                      )}
                    </View>
                  );
                })}
            </>
          )}
          <View style={{ alignSelf: "flex-start" }}>
            <Button
              disabled={busy}
              icon="refresh"
              label={m.refresh}
              action={() => void run(() => load(band))}
            />
          </View>
        </>
      )}
    </View>
  );
}

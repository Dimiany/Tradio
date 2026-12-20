import { quickMatches } from "./quickMatches";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import {
  blockMatch,
  fetchMatches,
  saveMatching,
  type CollectorMatch,
  type MatchList,
} from "./matching";
import { displayCode, extraVariant, type Album } from "./domain";
import { copy, type Language } from "./copy";
import { extraRarity, styles as s, theme } from "./styles";
import { Button } from "./ui";

const labels = {
  en: {
    intro:
      "Join matching for this album to share your alias, approximate distance and possible sticker swaps with eligible collectors.",
    profile: "Save an alias and a swap area in Profile to enable matching.",
    settings: "Matching for this album",
    bands: ["Same area", "Within 5 km", "Within 15 km", "Within 30 km"],
    distance: "Distances are approximate and based on swap areas.",
    local: "Match in my area",
    wider: "Match within 15 km",
    disable: "Turn off matching",
    confirm: "Confirm current stock",
    expired: "Confirm your stock to rejoin matching.",
    refresh: "Refresh matches",
    loading: "Loading matches…",
    failed: "Matching could not be updated. Try again.",
    limited: "Too many match requests. Try again in a minute.",
    unavailable: "This match is no longer available.",
    propose: "Propose a trade",
    message: "Message",
    matchCount: (n: number) =>
      n === 1 ? "1 collector matches you" : `${n} collectors match you`,
    block: "Block collector",
    blockPrompt: "Hide matches with this collector in every album?",
    blocked: "Collector blocked.",
    cancel: "Cancel",
  },
  el: {
    intro:
      "Ενεργοποιήστε τις ανταλλαγές για αυτό το άλμπουμ, ώστε άλλοι συλλέκτες να βλέπουν το ψευδώνυμό σας, την κατά προσέγγιση απόσταση και τις πιθανές ανταλλαγές.",
    profile: "Αποθηκεύστε ψευδώνυμο και περιοχή ανταλλαγών στο προφίλ σας.",
    settings: "Ανταλλαγές για αυτό το άλμπουμ",
    bands: ["Ίδια περιοχή", "Έως 5 χλμ.", "Έως 15 χλμ.", "Έως 30 χλμ."],
    distance:
      "Οι αποστάσεις είναι κατά προσέγγιση και βασίζονται στις περιοχές ανταλλαγών.",
    local: "Ανταλλαγές στην περιοχή μου",
    wider: "Ανταλλαγές έως 15 χλμ.",
    disable: "Απενεργοποίηση ανταλλαγών",
    confirm: "Επιβεβαίωση συλλογής",
    expired:
      "Επιβεβαιώστε τη συλλογή σας για να εμφανίζεστε ξανά στις προτάσεις.",
    refresh: "Ανανέωση προτάσεων",
    loading: "Φόρτωση προτάσεων…",
    failed: "Η ενημέρωση απέτυχε. Δοκιμάστε ξανά.",
    limited: "Πάρα πολλά αιτήματα. Δοκιμάστε ξανά σε ένα λεπτό.",
    unavailable: "Αυτή η πρόταση δεν είναι πλέον διαθέσιμη.",
    propose: "Πρόταση ανταλλαγής",
    message: "Μήνυμα",
    matchCount: (n: number) =>
      n === 1
        ? "1 συλλέκτης ταιριάζει μαζί σου"
        : `${n} συλλέκτες ταιριάζουν μαζί σου`,
    block: "Αποκλεισμός συλλέκτη",
    blockPrompt:
      "Να αποκρύπτονται οι προτάσεις με αυτόν τον συλλέκτη σε όλα τα άλμπουμ;",
    blocked: "Ο συλλέκτης αποκλείστηκε.",
    cancel: "Ακύρωση",
  },
};

export function CollectorMatches({
  quick = false,
  owner,
  album,
  lang,
  open,
  profile,
  propose,
  message,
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
}) {
  const t = copy[lang];
  const m = labels[lang];
  const [list, setList] = useState<MatchList>();
  const [details, setDetails] = useState<CollectorMatch>();
  const [blocking, setBlocking] = useState(false);
  const [busy, setBusy] = useState(true);
  const [notice, setNotice] = useState<"unavailable" | "blocked">();
  const [error, setError] = useState<"failed" | "limited">();

  async function load() {
    setDetails(undefined);
    setBlocking(false);
    setList(await fetchMatches(owner, album));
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
      setError(
        problem &&
          typeof problem === "object" &&
          "code" in problem &&
          problem.code === "PT429"
          ? "limited"
          : "failed",
      );
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void run(load);
  }, [owner, album]);

  function configure(band: MatchList["maxBand"]) {
    void run(async () => {
      setList(undefined);
      setDetails(undefined);
      await saveMatching(owner, album, band);
      await load();
    });
  }

  function show(match: CollectorMatch) {
    setDetails(undefined);
    setBlocking(false);
    if (details?.id === match.id) return;
    void run(async () => {
      const fresh = await fetchMatches(owner, album, match.id);
      if (fresh.matches[0]) setDetails(fresh.matches[0]);
      else {
        await load();
        setNotice("unavailable");
      }
    });
  }

  function block(match: CollectorMatch) {
    void run(async () => {
      const blocked = await blockMatch(owner, album, match.id);
      await load();
      setNotice(blocked ? "blocked" : "unavailable");
    });
  }

  const results = quick && list ? quickMatches(list.matches) : list?.matches;
  return (
    <View style={s.card}>
      <Text style={s.section}>
        {quick
          ? lang === "el"
            ? "Συλλέκτες με όσα σου λείπουν"
            : "Collectors with stickers you need"
          : t.matches}
      </Text>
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
              {quick &&
              list.canEnable &&
              list.fresh &&
              list.maxBand !== null ? null : list.canEnable ? (
                <>
                  <Text style={s.strong}>{m.settings}</Text>
                  {list.maxBand === null ? (
                    <Text style={s.muted}>{m.intro}</Text>
                  ) : (
                    <Text style={s.text}>{m.bands[list.maxBand]}</Text>
                  )}
                  {list.maxBand !== null && !list.fresh && (
                    <Text style={s.text}>{m.expired}</Text>
                  )}
                  <View style={[s.row, { flexWrap: "wrap" }]}>
                    {list.maxBand !== 0 && (
                      <Button
                        disabled={busy}
                        label={m.local}
                        action={() => configure(0)}
                      />
                    )}
                    {list.maxBand !== null && list.maxBand !== 2 && (
                      <Button
                        disabled={busy}
                        label={m.wider}
                        action={() => configure(2)}
                      />
                    )}
                    {list.maxBand !== null && (
                      <>
                        <Button
                          disabled={busy}
                          label={m.confirm}
                          action={() => configure(list.maxBand)}
                        />
                        <Button
                          disabled={busy}
                          label={m.disable}
                          action={() => configure(null)}
                        />
                      </>
                    )}
                  </View>
                </>
              ) : (
                <>
                  <Text style={s.muted}>{m.profile}</Text>
                  <Button disabled={busy} label={t.profile} action={profile} />
                  {list.maxBand !== null && (
                    <Button
                      disabled={busy}
                      label={m.disable}
                      action={() => configure(null)}
                    />
                  )}
                </>
              )}
              {list.canEnable && list.fresh && (!quick || !results?.length) && (
                <Text style={s.muted}>
                  {results?.length ? m.distance : t.noMatch}
                </Text>
              )}
              {!busy &&
                results?.map((match) => {
                  const current = details?.id === match.id ? details : match;
                  const expanded = current === details;
                  return (
                    <View key={match.id} style={{ gap: 6 }}>
                      <View style={[s.between, { flexWrap: "wrap" }]}>
                        <Text style={s.strong}>
                          {current.alias} ·{" "}
                          {!quick && (
                            <>
                              {t.pairs} {current.pairs} ·{" "}
                            </>
                          )}
                          {m.bands[current.band]}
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
              action={() => void run(load)}
            />
          </View>
        </>
      )}
    </View>
  );
}

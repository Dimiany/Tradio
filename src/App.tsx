import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { albums, change, summarize, type Album } from "./domain";
import { useInventory } from "./useInventory";
import { copy } from "./copy";
import { styles as s } from "./styles";
import { Navigation, useNavigation, type Tab } from "./Navigation";
import { AlbumGrid, type Filter } from "./AlbumGrid";
import { Matches, Pack, Profile } from "./Screens";
import { CollectorMatches } from "./CollectorMatches";
import { Overview, Selector } from "./Overview";
import { Badge, Button } from "./ui";
import { Access, AccountPanel } from "./AccountPanel";
import { accounts, useAccount, remoteProfile } from "./accounts";
import {
  readPreferences,
  savePreferences,
  deviceLanguage,
  type Preferences,
} from "./preferences";

type Activity = { album: Album; items: string[]; delta: 1 | -1 };
export default function App() {
  const owner = useAccount();
  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.root}>
        <Dashboard key={owner ?? "guest"} owner={owner} />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function Dashboard({ owner }: { owner?: string }) {
  const { width } = useWindowDimensions();
  const { tab, go } = useNavigation();
  const [prefs, setPrefs] = useState<Preferences>({
    alias: "",
    lang: deviceLanguage(),
    album: albums[0].id,
  });
  const { library, commit, retry, problem, busy, saving, undo, forget } =
    useInventory(owner);
  const [ready, setReady] = useState(false);
  const [prefsError, setPrefsError] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [choosing, choose] = useState(false);
  const [packets, setPackets] = useState<Partial<Record<Album["id"], string>>>(
    {},
  );
  const [activity, log] = useState<Activity[]>([]);
  const { lang } = prefs;
  const t = copy[lang];
  const album = albums.find((a) => a.id === prefs.album) ?? albums[0];
  function load() {
    Promise.all([
      readPreferences(owner),
      owner ? remoteProfile().catch(() => null) : null,
    ])
      .then(([preferences, profile]) => {
        setPrefs(
          profile ? { ...preferences, lang: profile.language } : preferences,
        );
      })
      .catch(() => setPrefsError(true))
      .finally(() => setReady(true));
  }
  useEffect(load, []);
  function update(next: Preferences) {
    setPrefs(next);
    const write = savePreferences(next, owner);
    write.then(
      () => setPrefsError(false),
      () => setPrefsError(true),
    );
    return write;
  }
  function toggle() {
    void update({ ...prefs, lang: lang === "el" ? "en" : "el" });
  }
  function navigate(next: Tab) {
    choose(false);
    setFilter("all");
    go(next);
  }
  const { bar, bottom } = Navigation({
    tab,
    go: navigate,
    t,
    toggle,
    compact: width < 960,
  });
  if (!library || !ready)
    return problem ? (
      <View style={s.card}>
        <Text>{owner ? t.offline : t.storage}</Text>
        <Button label={t.reload} action={retry} />
        {owner && (
          <Button
            label={lang === "el" ? "Αποσύνδεση" : "Sign out"}
            action={() => void accounts?.auth.signOut({ scope: "local" })}
          />
        )}
      </View>
    ) : (
      <ActivityIndicator />
    );
  const stock = library[album.id] ?? {};
  const { owned, spares } = summarize(stock);
  async function adjust(items: string[], delta: 1 | -1) {
    const next = change(album, stock, items, delta);
    if (!(await commit({ ...library, [album.id]: next }))) return false;
    log((previous) => [{ album, items, delta }, ...previous].slice(0, 5));
    return true;
  }
  function select(a: Album, f: Filter = "all") {
    if (a.id !== album.id) {
      forget();
      void update({ ...prefs, album: a.id });
    }
    setFilter(f);
    choose(false);
    go("albums");
  }
  const props = { library, album, t, lang, select };
  const heading = {
    home: t.overview,
    albums: t.album,
    scan: t.pack,
    trades: t.trades,
    profile: t.profile,
  };
  const compact = width < 780;
  const add = () => navigate("scan");
  return (
    <>
      {bar}
      {saving && (
        <Text accessibilityLiveRegion="polite" style={s.muted}>
          {t.pending}
        </Text>
      )}
      {problem && (
        <View style={s.card}>
          <Text accessibilityRole="alert">
            {problem === "local" ? t.unsaved : t[problem]}
          </Text>
          <Button label={t.reload} action={retry} />
        </View>
      )}
      <ScrollView
        key={tab + album.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.body}
      >
        <View style={s.between}>
          <Text
            accessibilityRole="header"
            style={[s.title, compact && { fontSize: 22 }]}
          >
            {heading[tab]}
          </Text>
          {(tab === "home" || tab === "albums") && (
            <Button icon="plus" active label={t.pack} action={add} />
          )}
        </View>
        {prefsError && (
          <View style={s.card}>
            <Text accessibilityRole="alert">{t.unsaved}</Text>
            <Button
              label={t.retry}
              action={() => {
                void update(prefs);
              }}
            />
          </View>
        )}
        {tab === "home" && (
          <>
            <Overview {...props} />
            <View
              style={{ gap: 18, flexDirection: compact ? "column" : "row" }}
            >
              <View style={compact ? undefined : { flex: 1 }}>
                <Selector {...props} />
              </View>
              <View style={compact ? undefined : { flex: 1 }}>
                {owner ? (
                  <CollectorMatches
                    owner={owner}
                    album={album}
                    lang={lang}
                    open={() => navigate("trades")}
                    profile={() => navigate("profile")}
                  />
                ) : (
                  <Matches
                    album={album}
                    stock={stock}
                    t={t}
                    open={() => navigate("trades")}
                  />
                )}
              </View>
            </View>
            <View style={s.card}>
              <View style={s.between}>
                <Text style={s.section}>{t.history}</Text>
                <Text style={s.muted}>{t.now}</Text>
              </View>
              {!activity.length && (
                <View style={s.row}>
                  <Badge name="history" />
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={s.strong}>
                      {Object.keys(library).length ? t.idle : t.start}
                    </Text>
                    <Text style={s.muted}>
                      {Object.keys(library).length ? t.idleTip : t.tip}
                    </Text>
                  </View>
                </View>
              )}
              {activity.map(({ album: a, items, delta }, i) => (
                <View key={i} style={s.row}>
                  <Badge name={delta === 1 ? "plus" : "missing"} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={s.strong}>
                      {delta === 1 ? t.saved : t.removed} · {items.length} ·{" "}
                      {a[lang]}
                    </Text>
                    <Text style={s.muted} numberOfLines={1}>
                      {items
                        .slice(0, 12)
                        .map((code) => "#" + code)
                        .join(", ")}
                      {items.length > 12 ? "…" : ""}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </>
        )}
        {tab !== "home" && tab !== "profile" && (
          <>
            <View style={s.between}>
              <View style={{ gap: 6, flexShrink: 1 }}>
                <Text style={s.section}>
                  {album[lang]} {album.season}
                </Text>
                <View style={s.row}>
                  <Text style={s.strong}>
                    {owned} / {album.codes.length}
                  </Text>
                  <Text style={s.muted}>
                    {spares} {t.extras}
                  </Text>
                </View>
              </View>
              <Button
                label={t.choose}
                icon="albums"
                action={() => choose(!choosing)}
              />
            </View>
            {choosing && (
              <Selector
                {...props}
                select={(a) => {
                  if (tab === "albums") select(a);
                  else {
                    forget();
                    void update({ ...prefs, album: a.id });
                    choose(false);
                  }
                }}
              />
            )}
          </>
        )}
        {tab === "albums" && (
          <AlbumGrid
            key={filter}
            album={album}
            stock={stock}
            t={t}
            initial={filter}
            busy={busy}
            adjust={adjust}
            undo={
              undo
                ? async () => {
                    if (await commit(undo, false)) log((prev) => prev.slice(1));
                  }
                : undefined
            }
          />
        )}
        {tab === "scan" && (
          <Pack
            busy={busy}
            t={t}
            album={album}
            stock={stock}
            pack={packets[album.id] ?? ""}
            setPack={(v) => setPackets({ ...packets, [album.id]: v })}
            add={async (items) => {
              if (!(await adjust(items, 1))) return;
              setPackets({ ...packets, [album.id]: "" });
              navigate("albums");
            }}
            close={() => navigate("albums")}
          />
        )}
        {tab === "trades" &&
          (owner ? (
            <CollectorMatches
              owner={owner}
              album={album}
              lang={lang}
              profile={() => navigate("profile")}
            />
          ) : (
            <Matches album={album} stock={stock} t={t} />
          ))}
        {tab === "profile" &&
          (owner ? (
            <AccountPanel
              owner={owner}
              lang={lang}
              setLanguage={(language) =>
                void update({ ...prefs, lang: language })
              }
              importStock={
                Object.values(library).some((stock) => summarize(stock).owned)
                  ? undefined
                  : async (book) => {
                      if (!(await commit(book, false)))
                        throw Error("Copy failed");
                    }
              }
            />
          ) : (
            <>
              <Access lang={lang} />
              <Profile
                alias={prefs.alias}
                t={
                  accounts
                    ? {
                        ...t,
                        alias:
                          lang === "el"
                            ? "Όνομα επισκέπτη"
                            : "Guest display name",
                      }
                    : t
                }
                toggle={toggle}
                save={(alias) => update({ ...prefs, alias })}
              />
            </>
          ))}
        <Text style={[s.muted, { textAlign: "center", fontSize: 13 }]}>
          {owner ? t.cloud : t.localOnly}
        </Text>
      </ScrollView>
      {bottom}
    </>
  );
}

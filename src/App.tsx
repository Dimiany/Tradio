import { syncLanguageAddress } from "./languageAddress";
import { homeAlbums } from "./catalogue";
import { syncFollows } from "./albumFollows";
import { activeAlbum, defaultFollowed } from "./followed";
import { requestCopy } from "./requestCopy";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AppState,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import "./pullToRefresh";
import "./viewportReset";
import {
  albumTitle,
  adjustCollection,
  type FirstAnswer,
  isFirstEntry,
  collectionMode,
  defaultAlbum,
  shelf,
  summarize,
  summarizeAlbum,
  completionLabel,
  type Album,
} from "./domain";
import { useInventory } from "./useInventory";
import { copy, type Strings } from "./copy";
import { styles as s, theme } from "./styles";
import { Navigation, useNavigation, type Tab } from "./Navigation";
import { AlbumView, type Filter } from "./AlbumView";
import { searchCopy } from "./searchCopy";
import { SearchScreen } from "./SearchScreen";
import { FillQuestion } from "./FillQuestion";
import { SimpleListScreen } from "./SimpleListScreen";
import { listLabel, simpleCopy } from "./simpleCopy";
import { CollectorMatches } from "./CollectorMatches";
import { CollectorAgent } from "./CollectorAgentPanel";
import { TradesScreen } from "./TradeScreens";
import { FooterNotice, LegalDialog, LegalLinks, LegalPage } from "./Legal";
import { legalCopy, type LegalDoc } from "./legalCopy";
import { Overview, Selector } from "./Overview";
import { AlbumSwitcher } from "./AlbumSwitcher";
import { BackButton, Badge, Button, Icon, LoadingMark } from "./ui";
import { Access, ResetPassword, ConfirmSignup } from "./Access";
import { Onboarding, type OnboardingDraft } from "./Onboarding";
import { ProfilePanel } from "./ProfilePanel";
import { SettingsPanel, Farewell } from "./SettingsPanel";
import { resetToken } from "./resetLink";
import { leaveAccount } from "./push";
import { useResumePush } from "./PushSwitch";
import { accountCopy } from "./accountCopy";
import { UserMenu } from "./UserMenu";
import { NotificationBell } from "./NotificationBell";
import { useNotifications } from "./notifications";
import { Support } from "./RequestScreens";
import { Welcome } from "./Welcome";
import { CookieOptions, CookieProvider } from "./CookieOptions";
import {
  ChatInbox,
  ChatThread,
  FollowButton,
  ThreadViewport,
  useChat,
} from "./ChatScreens";
import { followState } from "./chatParse";
import {
  accountEmail,
  useAccount,
  remoteProfile,
  type CloudProfile,
} from "./accounts";
import {
  readPreferences,
  savePreferences,
  watchPreferences,
  deviceLanguage,
  type Preferences,
} from "./preferences";

/**
 * Device-only guest collections exist for automated browser tests only.
 * Public builds show the welcome page until the visitor signs in.
 */
const guestMode = process.env.EXPO_PUBLIC_GUEST_MODE === "1";
// On in builds against production and staging, unless the variable says otherwise. The
// server decides who may use it: today only one pilot account per project.
const collectorAgentEnabled = process.env.EXPO_PUBLIC_COLLECTOR_AGENT
  ? process.env.EXPO_PUBLIC_COLLECTOR_AGENT === "1"
  : /zztwmvjrddrvnxcpnvba|bdbvleiixcpfplpuyepx/.test(
      process.env.EXPO_PUBLIC_SUPABASE_URL ?? "",
    );
export default function App() {
  const owner = useAccount();
  // Kept here because deleting an account ends the session and remounts Dashboard.
  const [farewell, setFarewell] = useState(false);
  return (
    <SafeAreaProvider>
      <SafeAreaView edges={["top", "left", "right"]} style={s.root}>
        <CookieProvider>
          <Dashboard
            key={owner ?? "guest"}
            owner={owner}
            farewell={farewell}
            setFarewell={setFarewell}
          />
        </CookieProvider>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function Dashboard({
  owner,
  farewell,
  setFarewell,
}: {
  owner?: string;
  farewell: boolean;
  setFarewell: (visible: boolean) => void;
}) {
  const { width } = useWindowDimensions();
  const { tab, param, go, back } = useNavigation();
  const content = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useLayoutEffect(() => {
    content.current?.scrollTo({ y: 0, animated: false });
  }, [tab, param]);
  const [draft, setDraft] = useState<OnboardingDraft>();
  const [cloud, setCloud] = useState<CloudProfile | null>(null);
  // Terms and privacy open over the current screen from the footer.
  const [reading, read] = useState<LegalDoc | null>(null);
  const [email, setEmail] = useState("");
  // The server answers these only to a member with a username and accepted
  // terms. Asking during sign-up left "could not load" on the first visit.
  const member = cloud?.alias && cloud.termsAccepted ? owner : undefined;
  const chat = useChat(member);
  const notes = useNotifications(member, chat.inbox);
  const [prefs, setPrefs] = useState<Preferences>({
    pages: {},
    alias: "",
    lang: deviceLanguage(),
    album: defaultAlbum.id,
  });
  const {
    library,
    modes,
    missing,
    commit,
    commitState,
    retry,
    problem,
    busy,
    blocked,
    saving,
    undo,
    forget,
  } = useInventory(owner);
  const [undone, setUndone] = useState(false);
  // The first entry in an album waits for an answer (see FirstAnswer).
  const [question, setQuestion] = useState<{
    album: Album["id"];
    items: string[];
    done: (ok: boolean) => void;
  }>();
  // The "Change saved" toast lives three seconds after a tile or pack change
  // (owner, 23 Dec 2026), then the snapshot is dropped so a stale undo can
  // never fire later.
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(forget, 3000);
    return () => clearTimeout(timer);
  }, [undo]);
  useEffect(() => {
    if (!undone) return;
    const timer = setTimeout(() => setUndone(false), 4000);
    return () => clearTimeout(timer);
  }, [undone]);
  const slowSaving = useDelayed(saving, 400);
  const [ready, setReady] = useState(false);
  const [prefsError, setPrefsError] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [choosing, choose] = useState(false);
  const simpleOpen = tab === "albums" && param === "entry";
  const [packets, setPackets] = useState<Partial<Record<Album["id"], string>>>(
    {},
  );
  const { lang } = prefs;
  useEffect(() => {
    if (ready) return syncLanguageAddress(lang);
  }, [ready, lang]);
  const t = copy[lang];
  const followed = prefs.followed ?? defaultFollowed(library ?? {}, !owner);
  const active = activeAlbum(followed, prefs.album);
  // Keep the linked album through search, card and proposal without changing the shelf.
  const linkedEdition = tab === "trades" ? param?.split(":")[2] : undefined;
  const linkedAlbum = shelf.find(
    (a) => a.id === linkedEdition && a.status !== "coming-soon",
  );
  const album = linkedAlbum ?? active ?? defaultAlbum;
  // Freeze legacy defaults after inventory loads without saving the URL-derived language.
  useEffect(() => {
    if (ready && library && !prefs.followed)
      setPrefs((current) =>
        current.followed
          ? current
          : { ...current, followed: defaultFollowed(library, !owner) },
      );
  }, [ready, library, prefs.followed, owner]);
  const [shelfError, setShelfError] = useState(false);
  const shelfVersion = useRef(0);
  const savingShelf = useRef(0);
  const writes = useRef(Promise.resolve());
  const retryShelf = useRef<(() => Promise<void>) | undefined>(undefined);

  async function refreshShelf() {
    if (savingShelf.current || retryShelf.current) return;
    const version = ++shelfVersion.current;
    try {
      const local = await readPreferences(owner);
      const ids = owner
        ? await syncFollows(owner, local.followed)
        : local.followed;
      if (version !== shelfVersion.current) return;
      if (ids) setPrefs((current) => ({ ...current, followed: ids }));
      setShelfError(false);
    } catch {
      if (version === shelfVersion.current) setShelfError(true);
    }
  }
  useEffect(() => {
    if (!ready) return;
    const stop = watchPreferences(owner, () => void refreshShelf());
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void refreshShelf();
    });
    return () => {
      stop?.();
      sub.remove();
      shelfVersion.current++;
    };
  }, [ready, owner]);

  function changeFollowed(ids: string[]) {
    const add = ids.filter((id) => !followed.includes(id));
    const remove = followed.filter((id) => !ids.includes(id));
    function save() {
      savingShelf.current++;
      const write = writes.current.then(persist);
      writes.current = write.catch(() => {});
      return write;
    }
    async function persist() {
      shelfVersion.current++;
      try {
        const remote = owner
          ? await syncFollows(owner, followed, { add, remove })
          : undefined;
        const merge = (stored: string[] | undefined) =>
          remote ?? [
            ...new Set([
              ...(stored ?? followed).filter((id) => !remove.includes(id)),
              ...add,
            ]),
          ];
        const result = await savePreferences(
          {
            ...prefs,
            album: (activeAlbum(ids, prefs.album) ?? defaultAlbum).id,
          },
          owner,
          merge,
        );
        if (!result) throw Error("Missing shelf");
        if (activeAlbum(result, prefs.album)?.id !== album.id) {
          forget();
          setFilter("all");
        }
        setPrefs((current) => ({
          ...current,
          followed: result,
          album: (activeAlbum(result, current.album) ?? defaultAlbum).id,
        }));
        setShelfError(false);
        retryShelf.current = undefined;
      } catch (error) {
        retryShelf.current = save;
        setShelfError(true);
        throw error;
      } finally {
        savingShelf.current--;
      }
    }
    return save();
  }
  const [albumName, setAlbumName] = useState("");
  const request = (name: string) => {
    setAlbumName(name);
    navigate("support", "album");
  };
  const requesting = tab === "support" && param === "album";

  function load() {
    Promise.all([
      readPreferences(owner).then(async (local) => {
        if (!owner) return local;
        try {
          return {
            ...local,
            followed: await syncFollows(owner, local.followed),
          };
        } catch {
          setShelfError(true);
          return local;
        }
      }),
      owner ? remoteProfile(owner).catch(() => null) : null,
    ])
      .then(([preferences, profile]) => {
        setCloud(profile);
        // Public links specify a language. Signed-in users keep their account preference.
        const lang =
          !owner && typeof document !== "undefined"
            ? deviceLanguage()
            : (profile?.language ?? preferences.lang);
        setPrefs({ ...preferences, lang });
      })
      .catch(() => setPrefsError(true))
      .finally(() => setReady(true));
  }
  useEffect(load, []);
  useEffect(() => {
    if (owner) void accountEmail().then(setEmail);
  }, [owner]);
  function update(next: Preferences) {
    setPrefs(next);
    const write = savePreferences(next, owner);
    write.then(
      () => setPrefsError(false),
      () => setPrefsError(true),
    );
    return write;
  }
  function setLanguage(language: typeof lang) {
    void update({ ...prefs, lang: language });
    // An explicit choice ends the first-visit redirect (public/lang-redirect.js).
    try {
      window.localStorage.setItem("tradio-language-seen", "1");
    } catch {
      // Storage can be unavailable; the choice still applies this session.
    }
    // Signed-in collectors keep their language on the server too.
    if (owner && cloud?.alias)
      remoteProfile(owner, {
        alias: cloud.alias,
        language,
        area: cloud.area,
      }).then(
        (next) => setCloud({ ...cloud, ...next }),
        () => {},
      );
  }
  function toggle() {
    setLanguage(lang === "el" ? "en" : "el");
  }
  function navigate(next: Tab, value?: string) {
    choose(false);
    setFilter("all");
    // The logo or the current tab again: back to the top of the screen.
    if (next === tab && value === param)
      content.current?.scrollTo({ y: 0, animated: true });
    go(next, value);
  }
  function returnToPrevious() {
    choose(false);
    setFilter("all");
    back();
  }
  // Signing in on #login or #signup returns to the page before it.
  useEffect(() => {
    if (owner && (tab === "login" || tab === "signup")) back();
  }, [owner, tab]);
  useResumePush(member, lang);
  const signOut = () => {
    if (owner) void leaveAccount(owner).catch(() => undefined);
  };
  const user =
    owner && cloud?.alias ? (
      <View style={[s.row, { gap: 10, flexWrap: "nowrap" }]}>
        <NotificationBell
          owner={owner}
          lang={lang}
          data={notes.data}
          markRead={() => void notes.markRead()}
          open={navigate}
        />
        <UserMenu
          lang={lang}
          t={{ ...t, signOut: accountCopy[lang].signOut }}
          alias={cloud.alias}
          avatar={cloud.avatar}
          email={email}
          go={navigate}
          signOut={signOut}
        />
      </View>
    ) : owner ? null : (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.accountHint}
        onPress={() => navigate("profile")}
        style={({ pressed }) => [
          s.pill,
          { backgroundColor: theme.brand, borderColor: theme.brand },
          pressed && { opacity: 0.7 },
        ]}
      >
        <Icon name="profile" size={16} color={theme.brandDark} />
        <Text style={{ color: theme.brandDark, fontWeight: "800" }}>
          {t.account}
        </Text>
      </Pressable>
    );
  const { bar, bottom, clearance } = Navigation({
    tab,
    go: navigate,
    t,
    toggle,
    compact: width < 960,
    user,
    unread: chat.inbox?.unread ?? 0,
    bare: !owner && !guestMode,
  });
  // The reset email link works signed in or out; success signs out.
  if (tab === "reset" || tab === "confirm")
    return (
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1 }}
      >
        {bar}
        <View style={[s.body, { maxWidth: 560 }]}>
          {tab === "confirm" ? (
            <ConfirmSignup
              key={param}
              lang={lang}
              token={resetToken(param)}
              signedIn={!!owner}
              go={go}
              switchAccount={() => {
                // Signing out remounts the app, which then reads the address.
                window.history.replaceState(null, "", "#login");
                signOut();
              }}
            />
          ) : (
            <ResetPassword
              lang={lang}
              token={resetToken(param)}
              signIn={() => go("login")}
            />
          )}
        </View>
      </ScrollView>
    );
  const account = tab === "login" || tab === "signup";
  if (!owner && (!guestMode || tab === "contact" || account))
    return ready ? (
      <>
        <Welcome
          lang={lang}
          t={t}
          bar={bar}
          tab={tab}
          back={returnToPrevious}
          go={
            tab === "contact" || tab === "terms" || tab === "privacy"
              ? returnToPrevious
              : navigate
          }
          toggle={toggle}
        />
        {tab !== "contact" && tab !== "terms" && tab !== "privacy" && (
          <CookieOptions initial lang={lang} />
        )}
        <Farewell
          lang={lang}
          visible={farewell}
          close={() => setFarewell(false)}
        />
      </>
    ) : (
      <LoadingMark lang={lang} />
    );
  if (!library || !ready)
    return problem ? (
      <View style={s.card}>
        <Text style={s.text}>{owner ? t.offline : t.storage}</Text>
        <Button label={t.reload} action={retry} />
        {owner && <Button label={accountCopy[lang].signOut} action={signOut} />}
      </View>
    ) : (
      <LoadingMark lang={lang} />
    );
  if (owner && cloud && (!cloud.alias || !cloud.termsAccepted))
    return (
      <ScrollView ref={content} keyboardShouldPersistTaps="handled">
        {bar}
        {requesting ? (
          <View style={s.body}>
            <BackButton lang={lang} action={returnToPrevious} />
            <Support
              lang={lang}
              owner={owner}
              albumOnly
              albumName={albumName}
            />
          </View>
        ) : tab === "terms" || tab === "privacy" ? (
          <View style={s.body}>
            <LegalPage doc={tab} lang={lang} back={returnToPrevious} />
          </View>
        ) : (
          <Onboarding
            draft={draft}
            setDraft={setDraft}
            followed={followed}
            saveAlbums={changeFollowed}
            request={request}
            owner={owner}
            lang={lang}
            profile={cloud}
            done={(profile) => {
              setDraft(undefined);
              setCloud(profile);
              // New members start on the home page, wherever sign-up began.
              go("home");
            }}
          />
        )}
      </ScrollView>
    );
  const stock = library[album.id] ?? {};
  const mode = collectionMode(modes, album.id);
  const missingCodes = missing[album.id] ?? [];
  const summary = summarizeAlbum(album, stock);
  // Applied to the latest collection when it is written, so quick repeated
  // taps queue and add up rather than being lost during a save.
  async function adjust(
    items: string[],
    delta: 1 | -1,
    answer?: FirstAnswer,
  ): Promise<boolean> {
    const target = album;
    let ask = false;
    const ok = await commitState((collection) => {
      ask = !answer && delta > 0 && isFirstEntry(target, collection);
      return adjustCollection(target, collection, items, delta, answer);
    });
    if (!ask) return ok;
    return new Promise((resolve) => {
      question?.done(false);
      setQuestion({ album: target.id, items, done: resolve });
    });
  }
  function answerQuestion(answer?: FirstAnswer) {
    const asked = question;
    setQuestion(undefined);
    if (!asked) return;
    if (!answer || asked.album !== album.id) asked.done(false);
    else void adjust(asked.items, 1, answer).then(asked.done);
  }
  async function saveSimple(
    nextMode: typeof mode,
    nextStock: typeof stock,
    nextMissing: readonly string[],
  ) {
    const nextModes = { ...modes };
    if (nextMode === "full") delete nextModes[album.id];
    else nextModes[album.id] = nextMode;
    return commitState({
      library: { ...library, [album.id]: nextStock },
      modes: nextModes,
      missing: { ...missing, [album.id]: [...nextMissing] },
    });
  }
  function undoChange() {
    if (undo)
      void commitState(undo, false).then((ok) => {
        if (ok) setUndone(true);
      });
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
  const switchAlbum = (a: Album) => {
    if (tab === "albums") select(a);
    else {
      forget();
      void update({ ...prefs, album: a.id });
      choose(false);
    }
  };
  const props = {
    library,
    modes,
    missing,
    openSimple: () => navigate("albums", "entry"),
    album,
    t,
    lang,
    select,
    followed,
    change: (ids: string[]) => {
      void changeFollowed(ids).catch(() => {});
    },
    request,
  };
  const heading = {
    home: t.overview,
    albums: t.albums,
    search: searchCopy[lang].heading,
    trades: t.trades,
    chat: t.chat,
    profile: owner ? t.myProfile : t.account,
    settings: t.settings,
    // Shown only for a moment: signed-in visitors leave these routes at once.
    login: t.account,
    signup: t.account,
    reset: accountCopy[lang].resetTitle,
    confirm: accountCopy[lang].checkInbox,
    support: requestCopy[lang].support,
    contact: owner ? requestCopy[lang].support : requestCopy[lang].contact,
    terms: legalCopy[lang].terms.title,
    privacy: legalCopy[lang].privacy.title,
  };
  const compact = width < 780;
  const phoneAlbum = compact && tab === "albums";
  const phoneSocial =
    compact &&
    (tab === "trades" ||
      tab === "chat" ||
      tab === "profile" ||
      tab === "settings");
  const follow = (partner: string, alias: string) =>
    owner &&
    chat.friends && (
      <FollowButton
        owner={owner}
        lang={lang}
        partner={partner}
        alias={alias}
        state={followState(chat.friends, partner)}
        changed={chat.refresh}
      />
    );
  const inThread = !!owner && tab === "chat" && !!param && param !== "requests";
  // One assistant for every screen, so moving around keeps the conversation.
  const assistant = collectorAgentEnabled && owner && (
    <CollectorAgent
      key="assistant"
      owner={owner}
      lang={lang}
      alias={cloud?.alias ?? undefined}
      album={active}
      albums={homeAlbums.filter(
        (a) => a.status !== "coming-soon" && followed.includes(a.id),
      )}
      chooseAlbum={(a) => {
        forget();
        void update({ ...prefs, album: a.id });
      }}
      collection={{ library, modes, missing }}
      // The conversation offers its own undo instead of the toast.
      commit={(edit) => commitState(edit, false)}
      navigate={navigate}
      place={tab + "/" + (param ?? "")}
      clearance={clearance}
      // The message field of a chat sits where the button would be.
      hidden={inThread || simpleOpen}
    />
  );
  const thread = inThread && owner && param && (
    <ThreadViewport>
      {bar}
      <ChatThread
        key={param}
        owner={owner}
        lang={lang}
        partner={param}
        inbox={chat.inbox}
        back={returnToPrevious}
        changed={chat.refresh}
      />
      {bottom}
    </ThreadViewport>
  );
  const adding = tab === "albums" && param === "add";
  const add = () => navigate("albums", mode === "full" ? "add" : "entry");
  const screen = (
    <>
      {bar}
      {problem && (
        <View style={s.card}>
          <Text accessibilityRole="alert" style={s.text}>
            {problem === "local" ? t.unsaved : t[problem]}
          </Text>
          <Button label={t.reload} disabled={saving} action={retry} />
        </View>
      )}
      <ScrollView
        ref={content}
        key={tab + album.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          s.body,
          (phoneAlbum || phoneSocial) && { gap: 10, paddingTop: 10 },
        ]}
      >
        {(adding ||
          tab === "profile" ||
          tab === "settings" ||
          tab === "support" ||
          tab === "contact" ||
          (owner &&
            ((tab === "albums" && !simpleOpen) ||
              tab === "search" ||
              tab === "chat" ||
              tab === "trades")) ||
          (tab === "trades" && param) ||
          (tab === "chat" && param && !owner)) && (
          <BackButton lang={lang} action={returnToPrevious} />
        )}
        {!simpleOpen && (
          <View
            style={[s.between, phoneAlbum && { flexWrap: "nowrap", gap: 6 }]}
          >
            <Text
              accessibilityRole="header"
              style={[
                s.title,
                compact && { fontSize: 22 },
                phoneAlbum && { fontSize: 18, flexShrink: 1 },
              ]}
            >
              {adding ? t.pack : heading[tab]}
            </Text>
            {active && !adding && (tab === "home" || tab === "albums") && (
              <View style={[s.row, { gap: 8 }]}>
                <Button active label={t.pack} action={add} />
              </View>
            )}
          </View>
        )}
        {(prefsError || shelfError) && (
          <View style={s.card}>
            <Text accessibilityRole="alert" style={s.text}>
              {t.unsaved}
            </Text>
            <Button
              label={t.retry}
              action={() => {
                if (prefsError) void update(prefs).catch(() => {});
                if (shelfError)
                  void (retryShelf.current?.() ?? refreshShelf()).catch(
                    () => {},
                  );
              }}
            />
          </View>
        )}
        {tab === "home" && (
          <>
            {active && (
              <Overview
                {...props}
                albums={homeAlbums.filter(
                  (a) => a.status !== "coming-soon" && followed.includes(a.id),
                )}
                swipe={(next) => {
                  forget();
                  setFilter("all");
                  void update({ ...prefs, album: next.id });
                }}
              />
            )}
            <View
              style={{ gap: 18, flexDirection: compact ? "column" : "row" }}
            >
              <View style={compact ? undefined : { flex: 1 }}>
                <Selector {...props} options={homeAlbums} />
              </View>
              {owner && active && (
                <View style={compact ? undefined : { flex: 1 }}>
                  <CollectorMatches
                    owner={owner}
                    album={album}
                    lang={lang}
                    open={() => navigate("trades")}
                    profile={() => navigate("profile")}
                    propose={(id) => navigate("trades", "proposal:" + id)}
                    message={(id) => navigate("chat", id)}
                    follow={follow}
                  />
                </View>
              )}
            </View>
          </>
        )}
        {!active && (tab === "albums" || tab === "search") && (
          <Selector {...props} />
        )}
        {((active && tab === "albums" && !adding && !simpleOpen) ||
          (tab === "trades" && owner && (!compact || !param))) && (
          <>
            <View
              style={[
                s.between,
                // Lifts the album dropdown above the sticker grid below it.
                { zIndex: 5 },
                (phoneAlbum || phoneSocial) && { flexWrap: "nowrap", gap: 6 },
              ]}
            >
              <View style={{ gap: 6, flexShrink: 1 }}>
                <Text style={phoneAlbum || phoneSocial ? s.strong : s.section}>
                  {albumTitle(album, lang)}
                </Text>
                <View style={[s.row, phoneAlbum && { gap: 4 }]}>
                  <Text style={s.strong}>
                    {mode === "full"
                      ? completionLabel(album, stock, t.extraTag)
                      : listLabel(mode, summary, missingCodes.length, lang)}
                  </Text>
                  {mode === "full" && (
                    <Text style={s.muted}>
                      {simpleCopy[lang].spareCopies(summary.spareCopies)}
                    </Text>
                  )}
                  {mode === "full" && summary.complete && (
                    <Text style={[s.muted, { color: theme.limeInk }]}>
                      {t.complete}
                    </Text>
                  )}
                </View>
              </View>
              {choosing ? (
                <Button label={t.hideAlbums} action={() => choose(false)} />
              ) : (
                <AlbumSwitcher
                  options={homeAlbums}
                  followed={followed}
                  library={library}
                  album={album}
                  lang={lang}
                  t={t}
                  select={switchAlbum}
                  manage={() => choose(true)}
                />
              )}
            </View>
            {choosing && <Selector {...props} select={switchAlbum} />}
          </>
        )}
        {active && tab === "albums" && simpleOpen && (
          <SimpleListScreen
            album={album}
            albums={shelf.filter((a) => followed.includes(a.id))}
            choose={(a) => {
              if (a.id === album.id) return;
              forget();
              void update({ ...prefs, album: a.id });
            }}
            stock={stock}
            mode={mode}
            missingCodes={missingCodes}
            lang={lang}
            t={t}
            busy={busy}
            save={saveSimple}
            undo={undo ? undoChange : undefined}
            undone={undone}
            close={back}
          />
        )}
        {active && tab === "albums" && !adding && !simpleOpen && (
          <>
            <AlbumView
              key={filter}
              album={album}
              stock={stock}
              t={t}
              lang={lang}
              initial={filter}
              page={prefs.pages[album.id] ?? 0}
              setPage={(page) =>
                void update({
                  ...prefs,
                  pages: { ...prefs.pages, [album.id]: page },
                })
              }
              busy={blocked}
              adjust={adjust}
              mode={mode}
              missingCodes={missingCodes}
              openSimple={props.openSimple}
              countRest={() => void saveSimple("full", stock, missingCodes)}
            />
          </>
        )}
        {active && (adding || tab === "search") && (
          <SearchScreen
            key={adding ? "add" : "search"}
            entry={adding}
            quickMatches={
              owner && (
                <CollectorMatches
                  key={owner + ":" + album.id}
                  quick
                  owner={owner}
                  album={album}
                  lang={lang}
                  profile={() => navigate("profile")}
                  propose={(id) => navigate("trades", "proposal:" + id)}
                  message={(id) => navigate("chat", id)}
                  follow={follow}
                />
              )
            }
            album={album}
            albums={shelf.filter((a) => followed.includes(a.id))}
            choose={(a) => {
              if (a.id === album.id) return;
              forget();
              void update({ ...prefs, album: a.id });
            }}
            stock={stock}
            lang={lang}
            busy={busy}
            query={packets[album.id] ?? ""}
            setQuery={(v) => setPackets({ ...packets, [album.id]: v })}
            adjust={adjust}
            owner={adding ? undefined : owner}
            mode={mode}
            missingCodes={missingCodes}
            openSimple={props.openSimple}
            findTrade={() => navigate("trades")}
          />
        )}
        {tab === "trades" &&
          (owner ? (
            <>
              <TradesScreen
                screen={param}
                open={(screen) =>
                  navigate(
                    "trades",
                    linkedAlbum && screen
                      ? screen + ":" + linkedAlbum.id
                      : screen,
                  )
                }
                owner={owner}
                lang={lang}
                album={album}
                stock={stock}
                mode={mode}
                missingCodes={missingCodes}
                hint={chat.inbox}
                changed={chat.refresh}
                message={(partner) => navigate("chat", partner)}
                follow={follow}
              />
              {!param && (
                <CollectorMatches
                  owner={owner}
                  album={album}
                  lang={lang}
                  profile={() => navigate("profile")}
                  propose={(id) => navigate("trades", "proposal:" + id)}
                  message={(id) => navigate("chat", id)}
                  follow={follow}
                />
              )}
            </>
          ) : (
            <SignInPrompt
              icon="trades"
              text={t.tradesGuest}
              t={t}
              go={() => navigate("profile")}
            />
          ))}
        {tab === "chat" &&
          (owner ? (
            <ChatInbox
              requests={param === "requests"}
              owner={owner}
              lang={lang}
              chat={chat}
              open={(partner) => navigate("chat", partner)}
              profile={(partner) => navigate("trades", "collector:" + partner)}
            />
          ) : (
            <SignInPrompt
              icon="chat"
              text={t.chatGuest}
              t={t}
              go={() => navigate("profile")}
            />
          ))}
        {tab === "profile" &&
          (owner && cloud ? (
            <ProfilePanel
              owner={owner}
              lang={lang}
              profile={cloud}
              saved={setCloud}
              importStock={
                !guestMode ||
                Object.values(library).some((stock) => summarize(stock).owned)
                  ? undefined
                  : async (book) => {
                      if (!(await commit(book, false)))
                        throw Error("Copy failed");
                    }
              }
            />
          ) : owner ? (
            <View style={s.card}>
              <Text style={s.muted}>{t.offline}</Text>
              <Button label={t.reload} action={load} />
            </View>
          ) : (
            <Access lang={lang} />
          ))}
        {(tab === "support" || tab === "contact") &&
          (owner ? (
            <Support
              lang={lang}
              owner={owner}
              albumOnly={requesting}
              albumName={requesting ? albumName : undefined}
            />
          ) : (
            <Access lang={lang} />
          ))}
        {tab === "settings" && (
          <SettingsPanel
            owner={owner}
            lang={lang}
            setLanguage={setLanguage}
            go={(next) => navigate(next)}
            deleted={() => {
              setFarewell(true);
              go("home");
            }}
          />
        )}
        {(tab === "terms" || tab === "privacy") && (
          <LegalPage doc={tab} lang={lang} back={returnToPrevious} />
        )}
        <View style={{ gap: 6, paddingTop: 8 }}>
          <LegalLinks
            lang={lang}
            open={read}
            contact={() => navigate(owner ? "support" : "contact")}
            signedIn={!!owner}
          />
          <FooterNotice lang={lang} />
          <LegalDialog doc={reading} lang={lang} close={() => read(null)} />
          {!owner && (
            <Text style={[s.muted, { textAlign: "center", fontSize: 12 }]}>
              {t.localOnly}
            </Text>
          )}
        </View>
      </ScrollView>
      {!simpleOpen && (undo || undone) && (
        <View
          style={{
            position: "absolute",
            left: 16,
            right: 16,
            bottom: 66 + clearance + (slowSaving ? 44 : 0),
            alignItems: "center",
          }}
        >
          <View
            accessibilityLiveRegion="polite"
            style={[
              s.row,
              {
                flexWrap: "nowrap",
                gap: 12,
                paddingHorizontal: 16,
                paddingVertical: 6,
                borderRadius: 12,
                backgroundColor: theme.surfaceStrong,
                borderWidth: 1,
                borderColor: theme.line,
              },
            ]}
          >
            <Text style={s.strong}>{undone ? t.undone : t.changeSaved}</Text>
            {undo && (
              <Button link label={t.undo} disabled={busy} action={undoChange} />
            )}
          </View>
        </View>
      )}
      {slowSaving && (
        // Floats above the tab bar so the page never shifts while saving.
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 66 + clearance,
            alignItems: "center",
          }}
        >
          <Text
            accessibilityLiveRegion="polite"
            style={{
              color: theme.muted,
              fontSize: 12,
              fontWeight: "600",
              paddingHorizontal: 12,
              paddingVertical: 5,
              borderRadius: 999,
              backgroundColor: "rgba(3,8,18,0.72)",
              borderWidth: 1,
              borderColor: theme.line,
              overflow: "hidden",
            }}
          >
            {t.pending}
          </Text>
        </View>
      )}
      {bottom}
    </>
  );
  return (
    <>
      {thread || screen}
      {assistant}
      <FillQuestion
        lang={lang}
        visible={question?.album === album.id}
        answer={answerQuestion}
        cancel={() => answerQuestion()}
      />
    </>
  );
}

/** True once `on` has stayed true for `ms`, so quick saves show nothing. */
function useDelayed(on: boolean, ms: number) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!on) return setLate(false);
    const timer = setTimeout(() => setLate(true), ms);
    return () => clearTimeout(timer);
  }, [on, ms]);
  return late;
}

function SignInPrompt({
  icon,
  text,
  t,
  go,
}: {
  icon: "chat" | "trades";
  text: string;
  t: Strings;
  go: () => void;
}) {
  return (
    <View style={[s.card, { alignItems: "center" }]}>
      <Icon name={icon} size={40} color={theme.brandLine} />
      <Text style={[s.muted, { textAlign: "center", maxWidth: 420 }]}>
        {text}
      </Text>
      <Button active label={t.account} hint={t.accountHint} action={go} />
    </View>
  );
}

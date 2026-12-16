import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { expo } from "../app.json";
import { albums, change, summarize, type Album, type Library } from "./domain";
import { readLibrary, saveLibrary } from "./storage";
import { copy } from "./copy";
import { Artwork } from "./Artwork";
import { styles as s, blue, ink } from "./styles";

function Button({
  label,
  action,
  active,
  disabled,
  hint,
}: {
  label: string;
  action: () => void;
  active?: boolean;
  disabled?: boolean;
  hint?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hint ?? label}
      accessibilityState={{ disabled, selected: active }}
      disabled={disabled}
      onPress={action}
      style={({ pressed }) => [
        s.button,
        active && s.primary,
        (pressed || disabled) && { opacity: 0.5 },
      ]}
    >
      <Text style={[s.strong, active && s.white]}>{label}</Text>
    </Pressable>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.root}>
        <Dashboard />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function Dashboard() {
  const { width } = useWindowDimensions();
  const narrow = width < 670;
  const [lang, setLang] = useState<"el" | "en">(() =>
    Intl.DateTimeFormat().resolvedOptions().locale.startsWith("el")
      ? "el"
      : "en",
  );
  const t = copy[lang];
  const [album, setAlbum] = useState<Album>(albums[0]);
  const [library, setLibrary] = useState<Library>();
  const [error, setError] = useState(false);
  const [panel, setPanel] = useState<"choose" | "pack" | null>(null);
  const [pack, setPack] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<
    "all" | "owned" | "duplicates" | "missing"
  >("all");
  const [page, setPage] = useState(0);
  const [undo, setUndo] = useState<Library>();
  const load = () => {
    setError(false);
    readLibrary()
      .then(setLibrary)
      .catch(() => setError(true));
  };
  useEffect(load, []);
  function persist(next: Library) {
    setLibrary(next);
    saveLibrary(next).then(
      () => setError(false),
      () => setError(true),
    );
  }
  if (!library)
    return error ? (
      <View style={s.card}>
        <Text>{t.storage}</Text>
        <Button label={t.reload} action={load} />
      </View>
    ) : (
      <ActivityIndicator />
    );
  const stock = library[album.id] ?? {};
  const { owned, spares } = summarize(stock);
  const percent = Math.floor((owned * 100) / album.codes.length);
  const codes = album.codes.filter((code) => {
    const n = stock[code] ?? 0;
    return (
      code.includes(query.trim().toUpperCase()) &&
      (filter === "all" ||
        (filter === "owned" ? n > 0 : filter === "missing" ? !n : n > 1))
    );
  });
  const perPage = 30;
  const last = Math.max(0, Math.ceil(codes.length / perPage) - 1);
  const current = Math.min(page, last);
  const input = pack
    .toUpperCase()
    .split(/[\s,;]+/)
    .filter(Boolean);
  const invalid = input.filter(
    (code) => !(album.codes as readonly string[]).includes(code),
  );
  function adjust(items: string[], delta: 1 | -1) {
    const next = change(album, stock, items, delta);
    setUndo(library);
    persist({ ...library, [album.id]: next });
  }
  const pager = (
    <View style={s.row}>
      <Button
        label="←"
        hint={t.back}
        disabled={!current}
        action={() => setPage(current - 1)}
      />
      <Text style={s.strong}>
        {current + 1} / {last + 1}
      </Text>
      <Button
        label="→"
        hint={t.next}
        disabled={current === last}
        action={() => setPage(current + 1)}
      />
    </View>
  );
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={s.body}
    >
      <View style={s.between}>
        <View style={{ flex: 1 }}>
          <Text style={s.logo}>
            {expo.name}
            <Text style={{ color: "#ff6a36" }}>.</Text>
          </Text>
          <Text style={s.muted}>{t.tagline}</Text>
        </View>
        <Button
          label={lang === "el" ? "English" : "Ελληνικά"}
          action={() => setLang(lang === "el" ? "en" : "el")}
        />
      </View>
      <View style={s.hero}>
        <View style={{ flex: 1, gap: 12 }}>
          <Text style={[s.strong, { color: "#c6ff98" }]}>{t.demo}</Text>
          <Text
            accessibilityRole="header"
            style={[s.title, s.white, { fontSize: narrow ? 24 : 38 }]}
          >
            {album[lang]} {album.season}
          </Text>
          <View style={s.between}>
            <Text style={[s.strong, s.white]}>
              {owned} / {album.codes.length}
            </Text>
            <Text style={[s.strong, s.white]}>{percent}%</Text>
          </View>
          <View style={s.track}>
            <View
              style={{
                height: 9,
                width: `${percent}%`,
                backgroundColor: "#bbff87",
              }}
            />
          </View>
          <Text style={s.white}>
            {album.codes.length - owned} {t.missing.toLowerCase()} · {spares}{" "}
            {t.extras}
          </Text>
        </View>
        {width >= 360 && <Artwork width={narrow ? width * 0.25 : 260} />}
      </View>
      <View style={s.between}>
        <Text style={s.title}>{t.album}</Text>
        <View style={s.row}>
          <Button
            label={t.choose}
            action={() => setPanel(panel === "choose" ? null : "choose")}
          />
          <Button
            active
            label={"+  " + t.pack}
            action={() => setPanel(panel === "pack" ? null : "pack")}
          />
        </View>
      </View>
      {panel === "choose" && (
        <View style={s.row}>
          {albums.map((a) => (
            <Button
              key={a.id}
              active={a === album}
              label={a[lang] + " " + a.season}
              action={() => {
                setAlbum(a);
                setPanel(null);
                setPack("");
                setUndo(undefined);
                setQuery("");
                setFilter("all");
                setPage(0);
              }}
            />
          ))}
        </View>
      )}
      {panel === "pack" && (
        <View style={s.card}>
          <TextInput
            autoFocus
            accessibilityLabel={t.codes}
            style={s.field}
            placeholder={t.enter}
            placeholderTextColor="#636b83"
            value={pack}
            onChangeText={setPack}
            maxLength={400}
          />
          {!!invalid.length && (
            <Text accessibilityRole="alert">
              {t.error} · {invalid.join(", ")}
            </Text>
          )}
          <View style={s.row}>
            <Button
              active
              label={t.save + " (" + input.length + ")"}
              disabled={!input.length || !!invalid.length}
              action={() => {
                adjust(input, 1);
                setPanel(null);
                setPack("");
                setFilter("all");
                setQuery("");
                setPage(0);
              }}
            />
            <Button label={t.close} action={() => setPanel(null)} />
          </View>
        </View>
      )}
      {error && (
        <View style={s.card}>
          <Text accessibilityRole="alert">{t.storage}</Text>
          <Button label={t.retry} action={() => persist(library)} />
        </View>
      )}
      <View style={s.between}>
        <View style={s.row}>
          {(["all", "owned", "missing", "duplicates"] as const).map((f) => (
            <Button
              key={f}
              label={t[f]}
              active={filter === f}
              action={() => {
                setFilter(f);
                setPage(0);
              }}
            />
          ))}
        </View>
        <TextInput
          accessibilityLabel={t.search}
          placeholder={t.search}
          placeholderTextColor="#636b83"
          style={[s.field, { minWidth: 155 }]}
          value={query}
          onChangeText={(v) => {
            setQuery(v);
            setPage(0);
          }}
        />
      </View>
      <View style={s.between}>
        {pager}
        {undo && (
          <Button
            label={"↶  " + t.undo}
            action={() => {
              persist(undo);
              setUndo(undefined);
            }}
          />
        )}
      </View>
      {!codes.length && <Text style={s.muted}>{t.empty}</Text>}
      <View style={s.row}>
        {codes.slice(current * perPage, (current + 1) * perPage).map((code) => {
          const n = stock[code] ?? 0;
          return (
            <View
              key={code}
              style={[
                s.tile,
                {
                  width:
                    (Math.min(width - 32, 1080) + 10) /
                      Math.max(
                        1,
                        Math.floor((Math.min(width - 32, 1080) + 10) / 159),
                      ) -
                    10,
                },
                n > 0 && {
                  backgroundColor: n > 1 ? "#e1f7cc" : "#e7eeff",
                  borderColor: n > 1 ? "#a1cf7b" : "#a9bfff",
                },
              ]}
            >
              <Text style={[s.number, { color: n ? blue : ink }]}>#{code}</Text>
              <Text accessibilityLiveRegion="polite" style={s.muted}>
                {n ? n + " " + t.copies : t.missing}
              </Text>
              <View style={s.row}>
                <Button
                  label="−"
                  hint={t.remove + " " + code}
                  disabled={!n}
                  action={() => adjust([code], -1)}
                />
                <Button
                  label="+"
                  hint={t.add + " " + code}
                  active
                  action={() => adjust([code], 1)}
                />
              </View>
            </View>
          );
        })}
      </View>
      {last > 0 && pager}
    </ScrollView>
  );
}

import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { styles as s, blue, theme } from "./styles";
import { Button, Badge } from "./ui";
import { packPreview, suggestions } from "./preview";
import type { Album, Stock } from "./domain";
import type { Strings } from "./copy";

type Context = { album: Album; stock: Stock; t: Strings };
export function Pack({
  busy,
  album,
  stock,
  t,
  pack,
  setPack,
  add,
  close,
}: {
  pack: string;
  busy: boolean;
  setPack: (value: string) => void;
  add: (input: string[]) => void;
  close: () => void;
} & Context) {
  const { input, invalid, fresh, duplicates } = packPreview(album, stock, pack);
  return (
    <View style={s.card}>
      <View style={s.row}>
        <Badge name="scan" />
        <Text style={s.section}>{t.manual}</Text>
      </View>
      <Text style={s.muted}>{t.camera}</Text>
      <Text style={s.strong}>{t.codes}</Text>
      <TextInput
        multiline
        editable={!busy}
        accessibilityLabel={t.codes}
        style={[s.field, { minHeight: 108, textAlignVertical: "top" }]}
        value={pack}
        onChangeText={setPack}
        maxLength={5000}
        autoCapitalize="characters"
        autoCorrect={false}
        placeholder={t.enter}
        placeholderTextColor={theme.muted}
      />
      <Text style={s.muted}>{t.help}</Text>
      {invalid.length ? (
        <Text accessibilityRole="alert" style={{ color: theme.danger }}>
          {t.error} · {invalid.join(", ")}
        </Text>
      ) : (
        input.length > 0 && (
          <View style={s.row}>
            <Text style={s.strong}>
              {t.newCodes} · {fresh}
            </Text>
            <Text style={s.strong}>
              {t.duplicates} · {duplicates}
            </Text>
          </View>
        )
      )}
      <View style={s.row}>
        <Button
          active
          label={t.save + " (" + input.length + ")"}
          disabled={busy || !input.length || !!invalid.length}
          action={() => add(input)}
        />
        <Button label={t.close} action={close} />
      </View>
    </View>
  );
}
export function Matches({
  stock,
  album,
  t,
  open,
}: { open?: () => void } & Context) {
  const [expanded, expand] = useState("");
  const matches = suggestions(album, stock);
  const spare = Object.values(stock).some((n) => n > 1);
  return (
    <View style={[s.card, { flexGrow: 1, flexBasis: "auto", flexShrink: 1 }]}>
      <View style={s.between}>
        <Text style={s.section}>{t.matches}</Text>
        <Text style={[s.strong, { color: blue, fontSize: 13 }]}>
          {t.example}
        </Text>
      </View>
      {!open && <Text style={s.muted}>{t.sampleNote}</Text>}
      {!matches.length && (
        <View style={s.row}>
          <Badge name="trades" bg={theme.warnSoft} color={theme.warn} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={s.strong}>{spare ? t.noMatch : t.noSpare}</Text>
            {!spare && <Text style={s.muted}>{t.need}</Text>}
          </View>
        </View>
      )}
      {matches.slice(0, open ? 2 : 3).map((m) => (
        <View key={m.name} style={{ gap: 12 }}>
          <View style={s.between}>
            <View style={s.row}>
              <Text
                style={[
                  s.strong,
                  {
                    color: blue,
                    backgroundColor: theme.brandSoft,
                    padding: 12,
                    borderRadius: 12,
                  },
                ]}
              >
                {m.name}
              </Text>
              <Text style={s.strong}>
                {t.pairs} · {m.pairs}
              </Text>
            </View>
            {!open && (
              <Button
                label={expanded === m.name ? t.hide : t.details}
                action={() => expand(expanded === m.name ? "" : m.name)}
              />
            )}
          </View>
          {expanded === m.name && (
            <>
              <Text style={s.muted}>
                {t.give} ·{" "}
                {m.give
                  .slice(0, m.pairs)
                  .map((n) => "#" + n)
                  .join(", ")}
              </Text>
              <Text style={s.muted}>
                {t.receive} ·{" "}
                {m.receive
                  .slice(0, m.pairs)
                  .map((n) => "#" + n)
                  .join(", ")}
              </Text>
            </>
          )}
        </View>
      ))}
      {open && <Button link label={t.see} icon="trades" action={open} />}
    </View>
  );
}
export function Profile({
  alias,
  t,
  save,
  toggle,
}: {
  alias: string;
  t: Strings;
  save: (alias: string) => Promise<void>;
  toggle: () => void;
}) {
  const [value, setValue] = useState(alias);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <View style={s.card}>
      <View style={s.row}>
        <Badge name="profile" />
        <Text style={s.section}>{alias || t.guest}</Text>
      </View>
      <Text style={s.strong}>{t.alias}</Text>
      <TextInput
        accessibilityLabel={t.alias}
        style={s.field}
        maxLength={30}
        value={value}
        editable={!busy}
        placeholder={t.guest}
        onChangeText={(v) => {
          setSaved(false);
          setValue(v);
        }}
      />
      <View style={s.row}>
        <Button
          active
          disabled={busy}
          label={t.apply}
          action={async () => {
            setBusy(true);
            try {
              await save(value.trim());
              setSaved(true);
            } catch {
              setSaved(false);
            } finally {
              setBusy(false);
            }
          }}
        />
        {saved && (
          <Text accessibilityLiveRegion="polite" style={s.muted}>
            {t.updated}
          </Text>
        )}
      </View>
      <View style={s.between}>
        <Text style={s.strong}>{t.language}</Text>
        <Button label={t.otherLanguage} icon="globe" action={toggle} />
      </View>
      <Text style={s.muted}>{t.disclaimer}</Text>
    </View>
  );
}

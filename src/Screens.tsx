import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { styles as s, blue, theme } from "./styles";
import { Button, Badge } from "./ui";
import { packPreview } from "./preview";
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
  const { input, invalid, fresh, duplicates, entries } = packPreview(
    album,
    stock,
    pack,
  );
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
      {invalid.length > 0 && (
        <Text accessibilityRole="alert" style={{ color: theme.danger }}>
          {t.error} · {invalid.join(", ")}
        </Text>
      )}
      {input.length > 0 && (
        <>
          <View style={s.row}>
            <Text style={s.strong}>
              {t.newCodes} · {fresh}
            </Text>
            <Text style={s.strong}>
              {t.duplicates} · {duplicates}
            </Text>
          </View>
          <View style={{ gap: 4 }}>
            <Text style={s.strong}>{t.preview}</Text>
            {entries.map((entry) => (
              <Text key={entry.code} style={s.muted}>
                <Text style={s.strong}>{entry.code}</Text>
                {entry.name ? ` · ${entry.name}` : ""}
                {entry.team && entry.team !== entry.name
                  ? ` · ${entry.team}`
                  : ""}
                {entry.count > 1 ? ` ×${entry.count}` : ""}
                {entry.fresh ? ` · ${t.newCodes}` : ` · ${t.duplicates}`}
              </Text>
            ))}
          </View>
        </>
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

import { useState } from "react";
import { Text, TextInput, View, useWindowDimensions } from "react-native";
import type { Album, Stock } from "./domain";
import type { Strings } from "./copy";
import { styles as s, blue, ink } from "./styles";
import { Button } from "./ui";
export type Filter = "all" | "owned" | "duplicates" | "missing";
export function AlbumGrid({
  album,
  stock,
  t,
  initial,
  adjust,
  undo,
  busy,
}: {
  album: Album;
  stock: Stock;
  t: Strings;
  initial: Filter;
  adjust: (items: string[], delta: 1 | -1) => void;
  undo?: (() => void) | undefined;
  busy: boolean;
}) {
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>(initial);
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
    <>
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
          <Button disabled={busy} label={"↶  " + t.undo} action={undo} />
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
                    (Math.min(width - 36, 1104) + 10) /
                      Math.max(
                        1,
                        Math.floor((Math.min(width - 36, 1104) + 10) / 147),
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
                {n ? n + " " + (n === 1 ? t.copy : t.copies) : t.missing}
              </Text>
              <View style={s.row}>
                <Button
                  label="−"
                  hint={t.remove + " " + code}
                  disabled={busy || !n}
                  action={() => adjust([code], -1)}
                />
                <Button
                  label="+"
                  disabled={busy}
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
    </>
  );
}

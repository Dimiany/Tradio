import { Text, View } from "react-native";
import { accountCopy } from "./accountCopy";
import { areaName, countries, countryOf, type Area } from "./areas";
import type { Language } from "./copy";
import { Select } from "./Select";
import { styles as s } from "./styles";

/** Country, then an optional city. "Prefer not to say" means no area. */
export function AreaPicker({
  value,
  onChange,
  lang,
  disabled,
}: {
  value: Area;
  onChange: (area: Area) => void;
  lang: Language;
  disabled?: boolean;
}) {
  const t = accountCopy[lang];
  const country = countries.find((c) => c.code === countryOf(value));
  return (
    <View style={{ gap: 12 }}>
      <View style={s.input}>
        <Text style={[s.strong, { fontSize: 14 }]}>{t.country}</Text>
        <Select
          label={t.country}
          value={country?.code ?? ""}
          disabled={disabled}
          onChange={(code) => onChange(code || null)}
          // Greece first and set apart by a line, then the rest A to Z.
          options={[
            { value: "", label: t.preferNot },
            ...countries
              .map((c) => ({
                value: c.code,
                label: c.name[lang],
                divider: c.code === "gr",
              }))
              .sort((a, b) =>
                a.value === "gr" || b.value === "other"
                  ? -1
                  : b.value === "gr" || a.value === "other"
                    ? 1
                    : a.label.localeCompare(b.label, lang),
              ),
          ]}
        />
      </View>
      {!!country?.cities.length && (
        <View style={s.input}>
          <Text style={[s.strong, { fontSize: 14 }]}>{t.city}</Text>
          <Select
            label={t.city}
            value={value !== country.code ? (value ?? "") : ""}
            disabled={disabled}
            onChange={(city) => onChange(city || country.code)}
            options={[
              { value: "", label: t.anyCity },
              ...country.cities
                .map((c) => ({ value: c, label: areaName(c, lang) }))
                .sort((a, b) => a.label.localeCompare(b.label, lang)),
            ]}
          />
        </View>
      )}
    </View>
  );
}

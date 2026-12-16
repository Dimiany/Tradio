import AsyncStorage from "@react-native-async-storage/async-storage";
import { Text, View } from "react-native";
import { accountCopy } from "./accountCopy";
import { areaName, countries, countryOf, isArea, type Area } from "./areas";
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
          options={[
            { value: "", label: t.preferNot },
            ...countries.map((c) => ({ value: c.code, label: c.name[lang] })),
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
              ...country.cities.map((c) => ({
                value: c,
                label: areaName(c, lang),
              })),
            ]}
          />
        </View>
      )}
    </View>
  );
}

// The area chosen at sign-up waits on this device until the first sign-in,
// when the account exists and onboarding saves it with the profile.
const pendingKey = "signup-area";
export async function keepPendingArea(area: Area) {
  if (area) await AsyncStorage.setItem(pendingKey, area);
  else await AsyncStorage.removeItem(pendingKey);
}
export async function readPendingArea(): Promise<Area> {
  const value = await AsyncStorage.getItem(pendingKey);
  return isArea(value) ? value : null;
}
export const clearPendingArea = () => AsyncStorage.removeItem(pendingKey);

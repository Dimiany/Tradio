// Swap areas a collector may choose: a country, or a city from a fixed list.
// Codes must match private.areas (migrations 000100 and 001300). Only cities
// have proximity bands; a country alone is never matched by distance.
import type { Language } from "./copy";

type Name = Record<Language, string>;
export const countries: { code: string; name: Name; cities: string[] }[] = [
  {
    code: "gr",
    name: { en: "Greece", el: "Ελλάδα" },
    cities: [
      "athens",
      "piraeus",
      "thessaloniki",
      "patras",
      "heraklion",
      "larissa",
      "volos",
      "ioannina",
      "chania",
      "rhodes",
      "kalamata",
      "kavala",
    ],
  },
  {
    code: "cy",
    name: { en: "Cyprus", el: "Κύπρος" },
    cities: ["nicosia", "limassol", "larnaca", "paphos"],
  },
  {
    code: "other",
    name: { en: "Another country", el: "Άλλη χώρα" },
    cities: [],
  },
];
const cityNames: Record<string, Name> = {
  athens: { en: "Athens", el: "Αθήνα" },
  piraeus: { en: "Piraeus", el: "Πειραιάς" },
  thessaloniki: { en: "Thessaloniki", el: "Θεσσαλονίκη" },
  patras: { en: "Patras", el: "Πάτρα" },
  heraklion: { en: "Heraklion", el: "Ηράκλειο" },
  larissa: { en: "Larissa", el: "Λάρισα" },
  volos: { en: "Volos", el: "Βόλος" },
  ioannina: { en: "Ioannina", el: "Ιωάννινα" },
  chania: { en: "Chania", el: "Χανιά" },
  rhodes: { en: "Rhodes", el: "Ρόδος" },
  kalamata: { en: "Kalamata", el: "Καλαμάτα" },
  kavala: { en: "Kavala", el: "Καβάλα" },
  nicosia: { en: "Nicosia", el: "Λευκωσία" },
  limassol: { en: "Limassol", el: "Λεμεσός" },
  larnaca: { en: "Larnaca", el: "Λάρνακα" },
  paphos: { en: "Paphos", el: "Πάφος" },
};

export type Area = string | null;
export const areaCodes: readonly string[] = countries.flatMap((c) => [
  c.code,
  ...c.cities,
]);
export const isArea = (value: unknown): value is string =>
  typeof value === "string" && areaCodes.includes(value);

/** The country an area belongs to, or null for no area. */
export function countryOf(area: Area): string | null {
  if (!area) return null;
  return (
    countries.find((c) => c.code === area || c.cities.includes(area))?.code ??
    null
  );
}

export function areaName(area: string, lang: Language): string {
  return (
    cityNames[area]?.[lang] ??
    countries.find((c) => c.code === area)?.name[lang] ??
    area
  );
}

/** Every area code with its display name, for lookups by code. */
export const areaNames = (lang: Language): Record<string, string> =>
  Object.fromEntries(areaCodes.map((code) => [code, areaName(code, lang)]));

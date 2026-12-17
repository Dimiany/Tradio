// Swap areas a collector may choose: a country, or a city from a fixed list.
// Codes must match private.areas (migrations 000100, 001300 and
// 20261217550000). Only cities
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
      "katerini",
      "veria",
      "edessa",
      "giannitsa",
      "kilkis",
      "serres",
      "polygyros",
      "drama",
      "xanthi",
      "komotini",
      "alexandroupoli",
      "orestiada",
      "kozani",
      "ptolemaida",
      "florina",
      "kastoria",
      "grevena",
      "arta",
      "preveza",
      "igoumenitsa",
      "trikala",
      "karditsa",
      "lamia",
      "chalkida",
      "livadeia",
      "thebes",
      "amfissa",
      "karpenisi",
      "agrinio",
      "missolonghi",
      "pyrgos",
      "tripoli",
      "sparti",
      "nafplio",
      "argos",
      "corinth",
      "corfu",
      "zakynthos",
      "kefalonia",
      "lefkada",
      "mytilene",
      "chios",
      "samos",
      "lemnos",
      "syros",
      "naxos",
      "paros",
      "santorini",
      "mykonos",
      "andros",
      "tinos",
      "milos",
      "kos",
      "kalymnos",
      "karpathos",
      "rethymno",
      "agios_nikolaos",
      "ierapetra",
    ],
  },
  {
    code: "cy",
    name: { en: "Cyprus", el: "Κύπρος" },
    cities: ["nicosia", "limassol", "larnaca", "paphos", "paralimni"],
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
  katerini: { en: "Katerini", el: "Κατερίνη" },
  veria: { en: "Veria", el: "Βέροια" },
  edessa: { en: "Edessa", el: "Έδεσσα" },
  giannitsa: { en: "Giannitsa", el: "Γιαννιτσά" },
  kilkis: { en: "Kilkis", el: "Κιλκίς" },
  serres: { en: "Serres", el: "Σέρρες" },
  polygyros: { en: "Polygyros", el: "Πολύγυρος" },
  drama: { en: "Drama", el: "Δράμα" },
  xanthi: { en: "Xanthi", el: "Ξάνθη" },
  komotini: { en: "Komotini", el: "Κομοτηνή" },
  alexandroupoli: { en: "Alexandroupoli", el: "Αλεξανδρούπολη" },
  orestiada: { en: "Orestiada", el: "Ορεστιάδα" },
  kozani: { en: "Kozani", el: "Κοζάνη" },
  ptolemaida: { en: "Ptolemaida", el: "Πτολεμαΐδα" },
  florina: { en: "Florina", el: "Φλώρινα" },
  kastoria: { en: "Kastoria", el: "Καστοριά" },
  grevena: { en: "Grevena", el: "Γρεβενά" },
  arta: { en: "Arta", el: "Άρτα" },
  preveza: { en: "Preveza", el: "Πρέβεζα" },
  igoumenitsa: { en: "Igoumenitsa", el: "Ηγουμενίτσα" },
  trikala: { en: "Trikala", el: "Τρίκαλα" },
  karditsa: { en: "Karditsa", el: "Καρδίτσα" },
  lamia: { en: "Lamia", el: "Λαμία" },
  chalkida: { en: "Chalkida", el: "Χαλκίδα" },
  livadeia: { en: "Livadeia", el: "Λιβαδειά" },
  thebes: { en: "Thebes", el: "Θήβα" },
  amfissa: { en: "Amfissa", el: "Άμφισσα" },
  karpenisi: { en: "Karpenisi", el: "Καρπενήσι" },
  agrinio: { en: "Agrinio", el: "Αγρίνιο" },
  missolonghi: { en: "Missolonghi", el: "Μεσολόγγι" },
  pyrgos: { en: "Pyrgos", el: "Πύργος" },
  tripoli: { en: "Tripoli", el: "Τρίπολη" },
  sparti: { en: "Sparti", el: "Σπάρτη" },
  nafplio: { en: "Nafplio", el: "Ναύπλιο" },
  argos: { en: "Argos", el: "Άργος" },
  corinth: { en: "Corinth", el: "Κόρινθος" },
  corfu: { en: "Corfu", el: "Κέρκυρα" },
  zakynthos: { en: "Zakynthos", el: "Ζάκυνθος" },
  kefalonia: { en: "Kefalonia", el: "Κεφαλονιά" },
  lefkada: { en: "Lefkada", el: "Λευκάδα" },
  mytilene: { en: "Mytilene", el: "Μυτιλήνη" },
  chios: { en: "Chios", el: "Χίος" },
  samos: { en: "Samos", el: "Σάμος" },
  lemnos: { en: "Lemnos", el: "Λήμνος" },
  syros: { en: "Syros", el: "Σύρος" },
  naxos: { en: "Naxos", el: "Νάξος" },
  paros: { en: "Paros", el: "Πάρος" },
  santorini: { en: "Santorini", el: "Σαντορίνη" },
  mykonos: { en: "Mykonos", el: "Μύκονος" },
  andros: { en: "Andros", el: "Άνδρος" },
  tinos: { en: "Tinos", el: "Τήνος" },
  milos: { en: "Milos", el: "Μήλος" },
  kos: { en: "Kos", el: "Κως" },
  kalymnos: { en: "Kalymnos", el: "Κάλυμνος" },
  karpathos: { en: "Karpathos", el: "Κάρπαθος" },
  rethymno: { en: "Rethymno", el: "Ρέθυμνο" },
  agios_nikolaos: { en: "Agios Nikolaos", el: "Άγιος Νικόλαος" },
  ierapetra: { en: "Ierapetra", el: "Ιεράπετρα" },
  paralimni: { en: "Paralimni", el: "Παραλίμνι" },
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

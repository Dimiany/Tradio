import type { Language } from "./copy";

const en = {
  field: "Search stickers",
  placeholder: "Number, name or team",
  clear: "Clear search",
  album: "Album",
  filters: "Show",
  all: "All",
  missing: "Missing",
  duplicates: "Duplicates",
  results: (n: number) => (n === 1 ? "1 sticker" : `${n} stickers`),
  more: (n: number) => `Show ${n} more`,
  none: "No stickers match this search.",
  noneMissing: "Nothing missing here.",
  noneDuplicates: "No duplicates here.",
  start: "Type a number, a player or a team. Greeklish works too.",
  packTitle: "Opened a pack?",
  packTip:
    "Type or paste all the codes at once, e.g. 12 45 MEX 3 ARG 17x2, and add them with one tap.",
  state: { missing: "Missing", owned: "Have it", duplicate: "Duplicate" },
  copies: (n: number) => `×${n}`,
  add: (code: string) => `Add one ${code}`,
  remove: (code: string) => `Remove one ${code}`,
  quantity: (code: string, n: number) =>
    n === 1 ? `${code}: 1 copy` : `${code}: ${n} copies`,
  someoneHas: "A collector has it as a duplicate",
  packHeading: "Codes from a pack",
  stickers: (n: number) => (n === 1 ? "1 sticker" : `${n} stickers`),
  fresh: (n: number) => `${n} new`,
  extra: (n: number) => (n === 1 ? "1 duplicate" : `${n} duplicates`),
  invalid: "Not in this album",
  addAll: (n: number) =>
    n === 1
      ? "Add 1 sticker to the collection"
      : `Add ${n} stickers to the collection`,
  newTag: "New",
  dupTag: "Duplicate",
  added: (n: number) => (n === 1 ? "1 sticker added" : `${n} stickers added`),
};
type SearchStrings = typeof en;

const el: SearchStrings = {
  field: "Αναζήτηση αυτοκόλλητων",
  placeholder: "Αριθμός, όνομα ή ομάδα",
  clear: "Καθαρισμός αναζήτησης",
  album: "Άλμπουμ",
  filters: "Εμφάνιση",
  all: "Όλα",
  missing: "Λείπουν",
  duplicates: "Διπλά",
  results: (n) => (n === 1 ? "1 αυτοκόλλητο" : `${n} αυτοκόλλητα`),
  more: (n) => `Δείξε ${n} ακόμα`,
  none: "Κανένα αυτοκόλλητο δεν ταιριάζει.",
  noneMissing: "Δεν λείπει κανένα εδώ.",
  noneDuplicates: "Κανένα διπλό εδώ.",
  start: "Γράψε αριθμό, παίκτη ή ομάδα. Δουλεύουν και τα greeklish.",
  packTitle: "Άνοιξες πακετάκι;",
  packTip:
    "Γράψε ή επικόλλησε όλους τους κωδικούς μαζί, π.χ. 12 45 MEX 3 ARG 17x2, και πρόσθεσέ τους με ένα πάτημα.",
  state: { missing: "Λείπει", owned: "Το έχω", duplicate: "Διπλό" },
  copies: (n) => `×${n}`,
  add: (code) => `Πρόσθεσε ένα ${code}`,
  remove: (code) => `Αφαίρεσε ένα ${code}`,
  quantity: (code, n) =>
    n === 1 ? `${code}: 1 αντίτυπο` : `${code}: ${n} αντίτυπα`,
  someoneHas: "Κάποιος συλλέκτης το έχει διπλό",
  packHeading: "Κωδικοί από πακετάκι",
  stickers: (n) => (n === 1 ? "1 αυτοκόλλητο" : `${n} αυτοκόλλητα`),
  fresh: (n) => (n === 1 ? "1 νέο" : `${n} νέα`),
  extra: (n) => (n === 1 ? "1 διπλό" : `${n} διπλά`),
  invalid: "Δεν υπάρχουν στο άλμπουμ",
  addAll: (n) =>
    n === 1 ? "Πρόσθεσε 1 στη συλλογή" : `Πρόσθεσε ${n} στη συλλογή`,
  newTag: "Νέο",
  dupTag: "Διπλό",
  added: (n) =>
    n === 1 ? "Προστέθηκε 1 αυτοκόλλητο" : `Προστέθηκαν ${n} αυτοκόλλητα`,
};

export const searchCopy: Record<Language, SearchStrings> = { en, el };

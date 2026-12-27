import type { Language } from "./copy";

const en = {
  resume: "Continue album",
  shortEntry: "Duplicates / missing",
  progress: (owned: number, total: number) => owned + " of " + total,
  title: "Enter duplicates and missing stickers",
  add: "Add",
  filter: "Find a code or player",
  pages: "Saved codes",
  empty: "No saved codes",
  noResults: "No matches",
  confirm: (code: string) => `Remove ${code}?`,
  limit: "Up to 99 spares per code",
  saved: "Saved",
  cancel: "Cancel",
  entry: "Enter duplicates or missing stickers",
  duplicates: "Duplicates",
  missing: "Missing",
  album: "Album",
  pasteDuplicates: "Duplicate codes",
  pasteMissing: "Needed codes",
  invalid: "Not recognised",
  currentDuplicates: (codes: number, copies: number) =>
    `${codes === 1 ? "1 duplicate code" : codes + " duplicate codes"} · ${copies === 1 ? "1 spare copy" : copies + " spare copies"}`,
  currentMissing: (codes: number) =>
    codes === 1 ? "1 needed code" : `${codes} needed codes`,
  remove: "Remove",
  spareCopies: (n: number) => (n === 1 ? "1 spare" : `${n} spares`),
  needed: "Needed",
  unknown: "Not listed",
};
type SimpleStrings = typeof en;
const el: SimpleStrings = {
  resume: "Συνέχισε το άλμπουμ",
  shortEntry: "Διπλά / ελλείψεις",
  progress: (owned: number, total: number) => owned + " από " + total,
  title: "Καταχώριση διπλών και ελλείψεων",
  add: "Προσθήκη",
  filter: "Αναζήτηση κωδικού ή παίκτη",
  pages: "Αποθηκευμένοι κωδικοί",
  empty: "Δεν υπάρχουν καταχωρίσεις",
  noResults: "Κανένα αποτέλεσμα",
  confirm: (code) => `Αφαίρεση του ${code};`,
  limit: "Έως 99 διπλά ανά κωδικό",
  saved: "Αποθηκεύτηκε",
  cancel: "Ακύρωση",
  entry: "Καταχώριση διπλών ή ελλείψεων",
  duplicates: "Διπλά",
  missing: "Ελλείψεις",
  album: "Άλμπουμ",
  pasteDuplicates: "Κωδικοί διπλών",
  pasteMissing: "Κωδικοί που λείπουν",
  invalid: "Δεν αναγνωρίστηκαν",
  currentDuplicates: (codes, copies) =>
    `${codes === 1 ? "1 κωδικός διπλών" : codes + " κωδικοί διπλών"} · ${copies === 1 ? "1 διπλό αντίτυπο" : copies + " διπλά αντίτυπα"}`,
  currentMissing: (codes) =>
    codes === 1 ? "1 κωδικός που λείπει" : `${codes} κωδικοί που λείπουν`,
  remove: "Αφαίρεση",
  spareCopies: (n) => (n === 1 ? "1 διπλό" : `${n} διπλά`),
  needed: "Λείπει",
  unknown: "Εκτός λίστας",
};
export const simpleCopy: Record<Language, SimpleStrings> = { en, el };

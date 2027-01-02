import type { Language } from "./copy";
import type { AlbumSummary } from "./domain";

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
  askFirst: "Your first sticker in this album",
  askTitle: "Are you missing every sticker you do not enter?",
  askText:
    "If so, the rest show as missing and we look for collectors who have them. If not, only what you enter counts.",
  askRest: "Yes, I am missing the rest",
  askOnly: "No, only what I enter",
  askLater: "You can change this later in your album.",
  partial: "Stickers you have not entered do not count as missing.",
  countRest: "Count them",
  recorded: (n: number) =>
    n === 1 ? "1 sticker entered" : `${n} stickers entered`,
  foundIt: "Found it",
  foundCode: (code: string) => `Found ${code}`,
  haveSpares: (codes: string) =>
    `You have duplicates of ${codes}, so they cannot be missing.`,
  fromAlbum: "These are the stickers your album does not have yet.",
  extras: (n: number) => ` + ${n} Extra`,
  onlyThese: (n: number) =>
    n === 1
      ? "Is this the only sticker you are missing?"
      : `Are these ${n} all the stickers you are missing?`,
  onlyText: (n: number) =>
    n === 1
      ? "If so, we will mark 1 more sticker as stuck in your album."
      : `If so, we will mark the other ${n} stickers as stuck in your album.`,
  haveRest: "Yes, I have all the others",
  missingMore: "No, I am missing more",
  addMore: "If not, keep adding the ones you are missing.",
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
  askFirst: "Η πρώτη σου καταχώριση σε αυτό το άλμπουμ",
  askTitle: "Σου λείπουν όλα όσα δεν καταχωρίζεις;",
  askText:
    "Αν ναι, τα υπόλοιπα μπαίνουν στις ελλείψεις σου και ψάχνουμε ποιος τα έχει. Αν όχι, μετράνε μόνο όσα γράφεις.",
  askRest: "Ναι, τα υπόλοιπα μου λείπουν",
  askOnly: "Όχι, μόνο όσα γράφω",
  askLater: "Μπορείς να το αλλάξεις αργότερα από το άλμπουμ.",
  partial: "Όσα δεν έχεις καταχωρίσει δεν μετράνε ως ελλείψεις.",
  countRest: "Να μετράνε",
  recorded: (n) =>
    n === 1 ? "1 αυτοκόλλητο καταχωρισμένο" : `${n} αυτοκόλλητα καταχωρισμένα`,
  foundIt: "Το βρήκα",
  foundCode: (code) => `Βρήκα το ${code}`,
  haveSpares: (codes) => `Έχεις διπλά από: ${codes}. Δεν γίνεται να λείπουν.`,
  fromAlbum: "Είναι όσα δεν έχεις βάλει ακόμα στο άλμπουμ.",
  extras: (n) => ` + ${n} Extra`,
  onlyThese: (n) =>
    n === 1 ? "Σου λείπει μόνο αυτό;" : `Σου λείπουν μόνο αυτά τα ${n};`,
  onlyText: (n) =>
    n === 1
      ? "Αν ναι, θα σημειώσουμε ακόμα 1 αυτοκόλλητο ως κολλημένο στο άλμπουμ."
      : `Αν ναι, θα σημειώσουμε τα υπόλοιπα ${n} αυτοκόλλητα ως κολλημένα στο άλμπουμ.`,
  haveRest: "Ναι, έχω όλα τα υπόλοιπα",
  missingMore: "Όχι, μου λείπουν κι άλλα",
  addMore: "Αν όχι, συνέχισε να προσθέτεις όσα σου λείπουν.",
};
export const simpleCopy: Record<Language, SimpleStrings> = { en, el };

/** What a collection that is not tracked as a full album says about itself. */
export function listLabel(
  mode: "duplicates" | "missing",
  summary: AlbumSummary,
  missing: number,
  lang: Language,
) {
  const c = simpleCopy[lang];
  if (mode === "missing" && missing) return c.currentMissing(missing);
  if (summary.duplicateCodes)
    return c.currentDuplicates(summary.duplicateCodes, summary.spareCopies);
  return summary.owned
    ? c.recorded(summary.owned)
    : mode === "missing"
      ? c.currentMissing(missing)
      : c.currentDuplicates(0, 0);
}

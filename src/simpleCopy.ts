import type { Language } from "./copy";

const en = {
  title: "Simple list",
  intro:
    "No need to fill the whole album. List only your duplicates, or only the stickers you still need.",
  entry: "Enter duplicates or missing stickers",
  duplicates: "Duplicates",
  missing: "I only need these",
  full: "Full album",
  duplicatesHelp:
    "Only these spares are offered. Everything else stays unknown: Tradio will not say you own it or need it.",
  missingHelp:
    "Only these are treated as needed. Everything else stays unknown: Tradio will not say you own it or have duplicates.",
  fullHelp:
    "Merge into a full album. Duplicates become owned plus spares; a missing-only list makes everything else owned once.",
  album: "Album",
  pasteDuplicates: "Duplicate codes",
  pasteMissing: "Needed codes",
  placeholderDuplicates: "12, 45 x2, S250, SR250",
  placeholderMissing: "12, 45, S250, SR250",
  hint: "Paste codes, ranges or a shared list. Quantities work for duplicates: 45 x2 means two spare copies.",
  invalid: "Not recognised",
  save: "Save simple list",
  saved: "Simple list saved",
  merge: "Merge into full album",
  mergeConfirm:
    "This makes an assumption about every unlisted sticker. Your listed duplicates and needed codes are kept.",
  confirmMerge: "Yes, merge",
  cancel: "Cancel",
  currentDuplicates: (codes: number, copies: number) =>
    `${codes} duplicate codes · ${copies} spare copies`,
  currentMissing: (codes: number) => `${codes} needed codes`,
  noCompletion: "No completion percentage in simple mode",
  remove: "Remove",
  spareCopies: (n: number) => (n === 1 ? "1 spare" : `${n} spares`),
  needed: "Needed",
  unknown: "Not listed",
  edit: "Edit simple list",
  switchFull: "Use full album",
};
type SimpleStrings = typeof en;
const el: SimpleStrings = {
  title: "Απλή λίστα",
  intro:
    "Δεν χρειάζεται να συμπληρώσεις όλο το άλμπουμ. Καταχώρησε μόνο τα διπλά σου ή μόνο όσα σου λείπουν.",
  entry: "Καταχώρηση διπλών ή ελλείψεων",
  duplicates: "Διπλά",
  missing: "Μου λείπουν μόνο αυτά",
  full: "Πλήρες άλμπουμ",
  duplicatesHelp:
    "Προσφέρονται μόνο αυτά τα διπλά. Όλα τα υπόλοιπα μένουν άγνωστα: το Tradio δεν θα πει ότι τα έχεις ή ότι σου λείπουν.",
  missingHelp:
    "Μόνο αυτά θεωρούνται ότι σου λείπουν. Όλα τα υπόλοιπα μένουν άγνωστα: το Tradio δεν θα πει ότι τα έχεις ή ότι έχεις διπλά.",
  fullHelp:
    "Συγχώνευση σε πλήρες άλμπουμ. Τα διπλά γίνονται κολλημένα συν διπλά αντίτυπα· στη λίστα ελλείψεων όλα τα υπόλοιπα θεωρούνται κολλημένα μία φορά.",
  album: "Άλμπουμ",
  pasteDuplicates: "Κωδικοί διπλών",
  pasteMissing: "Κωδικοί που λείπουν",
  placeholderDuplicates: "12, 45 x2, S250, SR250",
  placeholderMissing: "12, 45, S250, SR250",
  hint: "Επικόλλησε κωδικούς, εύρη ή κοινόχρηστη λίστα. Στα διπλά δουλεύουν ποσότητες: 45 x2 σημαίνει δύο διπλά αντίτυπα.",
  invalid: "Δεν αναγνωρίστηκαν",
  save: "Αποθήκευση απλής λίστας",
  saved: "Η απλή λίστα αποθηκεύτηκε",
  merge: "Συγχώνευση σε πλήρες άλμπουμ",
  mergeConfirm:
    "Αυτό κάνει μια υπόθεση για κάθε αυτοκόλλητο εκτός λίστας. Τα διπλά και οι ελλείψεις που έχεις καταχωρήσει διατηρούνται.",
  confirmMerge: "Ναι, συγχώνευση",
  cancel: "Ακύρωση",
  currentDuplicates: (codes, copies) =>
    `${codes} κωδικοί διπλών · ${copies} διπλά αντίτυπα`,
  currentMissing: (codes) => `${codes} κωδικοί που λείπουν`,
  noCompletion: "Χωρίς ποσοστό ολοκλήρωσης στην απλή λειτουργία",
  remove: "Αφαίρεση",
  spareCopies: (n) => (n === 1 ? "1 διπλό" : `${n} διπλά`),
  needed: "Λείπει",
  unknown: "Εκτός λίστας",
  edit: "Επεξεργασία απλής λίστας",
  switchFull: "Πλήρες άλμπουμ",
};
export const simpleCopy: Record<Language, SimpleStrings> = { en, el };

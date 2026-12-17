import type { Language } from "./copy";

const en = {
  search: "Find or add",
  clear: "Clear",
  clearSearch: "Clear search",
  bulk: "Use Add a pack for lists and ranges.",
  empty: {
    all: "No stickers",
    owned: "No collected stickers",
    missing: "No missing stickers",
    duplicates: "No duplicates",
  },
  noMatch: (category: string, query: string) =>
    query ? `${category} match "${query}"` : category,
  have: "Stuck in the album!",
  missing: "Missing",
  spare: (n: number) => (n === 1 ? "+1 spare" : `+${n} spares`),
  copies: (n: number) => (n === 1 ? "1 copy" : `${n} copies`),
  addOne: "Add one",
  removeOne: (code: string) => `Remove one ${code}`,
  sections: "Sections",
  previous: "Previous section",
  next: "Next section",
  position: (n: number, total: number) => `Section ${n} of ${total}`,
  results: (n: number) => (n === 1 ? "1 sticker found" : `${n} stickers found`),
  badge: "Team badge",
  team: "Team photo",
  coach: "Coach",
  legend: "Legend",
  soon: "Coming soon · checklist when the album is released",
  tip: "Tap a sticker to add it. Tap again when you get a spare.",
};
type AlbumStrings = typeof en;
const el: AlbumStrings = {
  search: "Βρες ή πρόσθεσε",
  clear: "Καθαρισμός",
  clearSearch: "Καθαρισμός αναζήτησης",
  bulk: "Για λίστες και εύρη αριθμών επίλεξε «Νέο πακετάκι».",
  empty: {
    all: "Δεν βρέθηκαν αυτοκόλλητα",
    owned: "Δεν βρέθηκαν συλλεγμένα αυτοκόλλητα",
    missing: "Δεν βρέθηκαν αυτοκόλλητα που λείπουν",
    duplicates: "Δεν βρέθηκαν διπλά",
  },
  noMatch: (category, query) =>
    query ? `${category} για "${query}"` : category,
  have: "Κολλημένο στο άλμπουμ!",
  missing: "Λείπει",
  spare: (n) => (n === 1 ? "+1 διπλό" : `+${n} διπλά`),
  copies: (n) => (n === 1 ? "1 αντίτυπο" : `${n} αντίτυπα`),
  addOne: "Προσθήκη ενός",
  removeOne: (code) => `Αφαίρεση ενός ${code}`,
  sections: "Ενότητες",
  previous: "Προηγούμενη ενότητα",
  next: "Επόμενη ενότητα",
  position: (n, total) => `Ενότητα ${n} από ${total}`,
  results: (n) =>
    n === 1 ? "Βρέθηκε 1 αυτοκόλλητο" : `Βρέθηκαν ${n} αυτοκόλλητα`,
  badge: "Σήμα ομάδας",
  team: "Φωτογραφία ομάδας",
  coach: "Προπονητής",
  legend: "Θρύλος",
  soon: "Έρχεται σύντομα · ο κατάλογος μόλις κυκλοφορήσει το άλμπουμ",
  tip: "Πάτα ένα αυτοκόλλητο για να το προσθέσεις. Ξαναπάτα όταν έχεις διπλό.",
};
export const albumCopy: Record<Language, AlbumStrings> = { en, el };

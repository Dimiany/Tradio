import type { Language } from "./copy";

const en = {
  search: "Find or add",
  found: "Tap the ones you found to add them to your album.",
  clear: "Clear",
  clearSearch: "Clear search",
  bulk: "Use Add stickers for lists and ranges.",
  empty: {
    all: "No stickers",
    missing: "No missing stickers",
    duplicates: "No duplicates",
  },
  noMatch: (category: string, query: string) =>
    query ? `${category} match "${query}"` : category,
  have: "Stuck in the album!",
  missing: "Missing",
  spare: (n: number) => (n === 1 ? "1 spare" : `${n} spares`),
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
  extraTitle: "Extra Stickers · 40 variants",
  extraInfo:
    "Each Toon Star (233-252) has a Rare (S233-S252) and a Super-Rare (SR233-SR252) variant. They are not needed to complete the 468, but you may stick one in place of the regular sticker. On average, Rare 1 in 50 packets, Super-Rare 1 in 150.",
  rare: "Rare",
  superRare: "Super-Rare",
  odds: (n: number) => `1 in ${n} packets`,
};
type AlbumStrings = typeof en;
const el: AlbumStrings = {
  search: "Βρες ή πρόσθεσε",
  found: "Πάτησε όσα βρήκες για να μπουν στο άλμπουμ.",
  clear: "Καθαρισμός",
  clearSearch: "Καθαρισμός αναζήτησης",
  bulk: "Για λίστες και εύρη αριθμών επίλεξε «Καταχώριση».",
  empty: {
    all: "Δεν βρέθηκαν αυτοκόλλητα",
    missing: "Δεν βρέθηκαν αυτοκόλλητα που λείπουν",
    duplicates: "Δεν βρέθηκαν διπλά",
  },
  noMatch: (category, query) =>
    query ? `${category} για "${query}"` : category,
  have: "Κολλημένο στο άλμπουμ!",
  missing: "Λείπει",
  spare: (n) => (n === 1 ? "1 διπλό" : `${n} διπλά`),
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
  extraTitle: "Extra αυτοκόλλητα · 40 παραλλαγές",
  extraInfo:
    "Κάθε Toon Star (233-252) έχει παραλλαγή Rare (S233-S252) και Super-Rare (SR233-SR252). Δεν χρειάζονται για να ολοκληρωθούν τα 468, αλλά μπορείς να κολλήσεις μία στη θέση του κανονικού. Κατά μέσο όρο, 1 Rare στα 50 πακετάκια και 1 Super-Rare στα 150.",
  rare: "Rare",
  superRare: "Super-Rare",
  odds: (n) => `1 στα ${n} πακετάκια`,
};
export const albumCopy: Record<Language, AlbumStrings> = { en, el };

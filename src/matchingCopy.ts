export const labels = {
  en: {
    filter: "Area",
    all: "All",
    country: "Same country",
    near: "Same city",
    noneNear: "No matches here. Choose “All” to include every collector.",
    addArea: "Add a swap area to your profile to see distances.",
    bands: ["Same area", "Within 5 km", "Within 15 km", "Within 30 km"],
    distance: "Distances are approximate.",
    swap: (n: number) => `You can swap ${n}`,
    give: (n: number) => `You can give ${n}`,
    upTo: "up to",
    receive: (n: number) => `You can get ${n}`,
    refresh: "Refresh matches",
    loading: "Loading matches…",
    failed: "Suggestions could not be loaded. Try again.",
    limited: "Too many match requests. Try again in a minute.",
    unavailable: "This match is no longer available.",
    propose: "Propose a trade",
    message: "Message",
    matchCount: (n: number) =>
      n === 1 ? "1 collector matches you" : `${n} collectors match you`,
    block: "Block collector",
    blockPrompt: "Hide matches with this collector in every album?",
    blocked: "Collector blocked.",
    cancel: "Cancel",
  },
  el: {
    filter: "Περιοχή",
    all: "Όλοι",
    country: "Ίδια χώρα",
    near: "Ίδια πόλη",
    noneNear:
      "Δεν βρέθηκε ταίριασμα εδώ. Επίλεξε «Όλοι» για να δεις όλους τους συλλέκτες.",
    addArea: "Βάλε περιοχή στο προφίλ σου για να βλέπεις αποστάσεις.",
    bands: ["Ίδια περιοχή", "Έως 5 χλμ.", "Έως 15 χλμ.", "Έως 30 χλμ."],
    distance: "Οι αποστάσεις είναι κατά προσέγγιση.",
    swap: (n: number) => `Μπορείτε να ανταλλάξετε ${n}`,
    give: (n: number) => `Μπορείς να δώσεις ${n}`,
    upTo: "έως",
    receive: (n: number) => `Μπορείς να πάρεις ${n}`,
    refresh: "Ανανέωση προτάσεων",
    loading: "Φόρτωση προτάσεων…",
    failed: "Οι προτάσεις δεν φορτώθηκαν. Δοκίμασε ξανά.",
    limited: "Πάρα πολλά αιτήματα. Δοκίμασε ξανά σε ένα λεπτό.",
    unavailable: "Αυτή η πρόταση δεν είναι πλέον διαθέσιμη.",
    propose: "Πρόταση ανταλλαγής",
    message: "Μήνυμα",
    matchCount: (n: number) =>
      n === 1
        ? "1 συλλέκτης ταιριάζει μαζί σου"
        : `${n} συλλέκτες ταιριάζουν μαζί σου`,
    block: "Αποκλεισμός συλλέκτη",
    blockPrompt:
      "Να αποκρύπτονται οι προτάσεις με αυτόν τον συλλέκτη σε όλα τα άλμπουμ;",
    blocked: "Ο συλλέκτης αποκλείστηκε.",
    cancel: "Ακύρωση",
  },
};
export const quickTitle = {
  el: "Συλλέκτες με όσα σου λείπουν",
  en: "Collectors with stickers you need",
};

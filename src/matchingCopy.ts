export const labels = {
  en: {
    filter: "Distance",
    all: "All",
    within: "Within 15 km",
    near: "Same area",
    noneNear:
      "No matches at this distance. Choose “All” to include collectors in other areas.",
    addArea: "Add a swap area to your profile to see distances.",
    bands: ["Same area", "Within 5 km", "Within 15 km", "Within 30 km"],
    distance: "Distances are approximate.",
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
    filter: "Απόσταση",
    all: "Όλοι",
    within: "Έως 15 χλμ.",
    near: "Ίδια περιοχή",
    noneNear:
      "Δεν βρέθηκε ταίριασμα σε αυτή την απόσταση. Επίλεξε «Όλοι» για να δεις και άλλες περιοχές.",
    addArea: "Βάλε περιοχή στο προφίλ σου για να βλέπεις αποστάσεις.",
    bands: ["Ίδια περιοχή", "Έως 5 χλμ.", "Έως 15 χλμ.", "Έως 30 χλμ."],
    distance: "Οι αποστάσεις είναι κατά προσέγγιση.",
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

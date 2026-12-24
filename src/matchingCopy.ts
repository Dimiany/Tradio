export const labels = {
  en: {
    intro:
      "Join matching for this album to share your alias, approximate distance and possible sticker swaps with eligible collectors.",
    profile: "Save an alias and a swap area in Profile to enable matching.",
    settings: "Matching for this album",
    bands: ["Same area", "Within 5 km", "Within 15 km", "Within 30 km"],
    distance: "Distances are approximate and based on swap areas.",
    local: "Match in my area",
    wider: "Match within 15 km",
    disable: "Turn off matching",
    confirm: "Confirm current stock",
    expired: "Confirm your stock to rejoin matching.",
    refresh: "Refresh matches",
    loading: "Loading matches…",
    failed: "Matching could not be updated. Try again.",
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
    intro:
      "Ενεργοποίησε τις ανταλλαγές για αυτό το άλμπουμ, ώστε άλλοι συλλέκτες να βλέπουν το όνομα χρήστη σου, την απόσταση κατά προσέγγιση και τις πιθανές ανταλλαγές.",
    profile: "Συμπλήρωσε όνομα χρήστη και περιοχή ανταλλαγών στο προφίλ σου.",
    settings: "Ανταλλαγές για αυτό το άλμπουμ",
    bands: ["Ίδια περιοχή", "Έως 5 χλμ.", "Έως 15 χλμ.", "Έως 30 χλμ."],
    distance:
      "Οι αποστάσεις είναι κατά προσέγγιση και βασίζονται στις περιοχές ανταλλαγών.",
    local: "Ανταλλαγές στην περιοχή μου",
    wider: "Ανταλλαγές έως 15 χλμ.",
    disable: "Απενεργοποίηση ανταλλαγών",
    confirm: "Επιβεβαίωση συλλογής",
    expired:
      "Επιβεβαίωσε τη συλλογή σου για να εμφανίζεσαι ξανά στις προτάσεις.",
    refresh: "Ανανέωση προτάσεων",
    loading: "Φόρτωση προτάσεων…",
    failed: "Η ενημέρωση απέτυχε. Δοκίμασε ξανά.",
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

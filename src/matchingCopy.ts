export const labels = {
  en: {
    intro:
      "Turn on matching to be paired with other collectors. They will see your username, approximate distance and possible swaps.",
    profile:
      "Add a username and a swap area to your profile to turn on matching.",
    settings: "Matching for this album",
    bands: ["Same area", "Within 5 km", "Within 15 km", "Within 30 km"],
    distance: "Distances are approximate.",
    local: "Match in my area",
    wider: "Match within 15 km",
    disable: "Turn off matching",
    confirm: "My collection is up to date",
    expired:
      "Confirm that your collection is up to date to appear in matches again.",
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
      "Ενεργοποίησέ τες για να ταιριάζεις με άλλους συλλέκτες. Θα βλέπουν το όνομα χρήστη σου, την απόσταση κατά προσέγγιση και τις πιθανές ανταλλαγές.",
    profile: "Συμπλήρωσε όνομα χρήστη και περιοχή ανταλλαγών στο προφίλ σου.",
    settings: "Ανταλλαγές για αυτό το άλμπουμ",
    bands: ["Ίδια περιοχή", "Έως 5 χλμ.", "Έως 15 χλμ.", "Έως 30 χλμ."],
    distance: "Οι αποστάσεις είναι κατά προσέγγιση.",
    local: "Ανταλλαγές στην περιοχή μου",
    wider: "Ανταλλαγές έως 15 χλμ.",
    disable: "Απενεργοποίηση ανταλλαγών",
    confirm: "Η συλλογή μου είναι ενημερωμένη",
    expired:
      "Επιβεβαίωσε ότι η συλλογή σου είναι ενημερωμένη για να εμφανίζεσαι ξανά στις προτάσεις.",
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

export const collectorAgentCopy = {
  en: {
    title: "AI Collector Assistant",
    tagline: "Your collection, one message away",
    open: "Open AI Collector Assistant",
    minimize: "Minimise and keep the conversation",
    close: "Close and end the conversation",
    reset: "New conversation",
    nudges: [
      "How can I help you?",
      "Got new stickers? Tell me the numbers.",
      "Looking for a sticker? Ask me who has it.",
    ],
    dismiss: "Hide message",
    whichAlbum: "Which album can I help you with?",
    message: "Message",
    hint: "Ask or tell me something…",
    welcome: (alias?: string) =>
      `Hi${alias ? `, ${alias}` : ""}! Tell me which stickers you got or gave away, ask about a player or a number, or find someone to swap with.`,
    noAlbum: "Follow an album first and I can help you with it.",
    chooseAlbum: "Choose an album",
    ask: {
      missing: "What am I missing?",
      spares: "My spares",
      collectors: "Who can I swap with?",
      trades: "My open trades",
      progress: "How far am I?",
      otherAlbum: "Another album",
      whoHas: "Who has it?",
      whoHasThose: "Who has them?",
      gotIt: "I got it",
      gotThose: "I got them",
      gotAnother: "I got another one",
      gaveIt: "I gave one away",
      allOf: (name: string) => `All of “${name}”`,
      undo: "Undo",
      retry: "Try again",
    },
    you: "You",
    bot: "Assistant",
    thinking: "Thinking…",
    send: "Send",
    add: "Add to collection",
    remove: "Remove from collection",
    copies: (from: number, to: number) => `from ${from} to ${to} copies`,
    found: "Found",
    notListed: "Not on your list",
    startAdd: "Say “yes” or press Confirm to save.",
    replaced: "OK, I changed nothing.",
    declined: "Not saved",
    skip: "Continue without them",
    which: (name: string) => `Which “${name}” do you mean?`,
    tooMany: (name: string, n: number) =>
      `“${name}” fits ${n} stickers. Tell me the numbers and I will prepare it:`,
    lookup: {
      missing: "Missing",
      have: "You have it",
      spares: (n: number) => (n === 1 ? "1 spare" : `${n} spares`),
      unlisted: "Not on your list",
    },
    looked: {
      missing: "You are missing it.",
      have: "You have it, without a spare.",
      spares: (n: number) =>
        n === 1
          ? "You have it, with 1 spare."
          : `You have it, with ${n} spares.`,
      unlisted: "It is not on your list for this album.",
      many: (have: number, missing: number) =>
        `You have ${have} of these and miss ${missing}.`,
      listed: "Here is what your list says:",
    },
    more: (n: number) => `and ${n} more`,
    unknown: (codes: string) => `I did not find in this album: ${codes}`,
    unnamed:
      "This album's checklist does not name every player yet, so tell me the number on the sticker.",
    list: {
      missing: (n: number, team: string) =>
        n
          ? `You are missing ${n === 1 ? "1 sticker" : `${n} stickers`}${team ? ` for “${team}”` : ""}:`
          : `You are missing nothing${team ? ` for “${team}”` : ""}. Well done!`,
      spares: (n: number, team: string) =>
        n
          ? `You have spares of ${n === 1 ? "1 sticker" : `${n} stickers`}${team ? ` for “${team}”` : ""}:`
          : `You have no spares${team ? ` for “${team}”` : ""} yet.`,
      onlySpares:
        "This album is a duplicates-only list, so I cannot tell what is missing.",
      onlyMissing:
        "This album is a missing-only list, so I cannot tell which spares you have.",
    },
    bulk: {
      complete: (n: number, team: string) =>
        `I will mark ${n === 1 ? "the 1 sticker" : `all ${n} stickers`} you are missing${team ? ` for “${team}”` : ""} as yours. Shall I save it?`,
      clear: (n: number, team: string) =>
        `I will remove every copy of ${n === 1 ? "1 sticker" : `${n} stickers`}${team ? ` for “${team}”` : ""} from your collection. Are you sure?`,
      clear_spares: (n: number, team: string) =>
        `I will remove all your spares${team ? ` for “${team}”` : ""}, from ${n === 1 ? "1 sticker" : `${n} stickers`}. Shall I save it?`,
      empty: (team: string) =>
        `You have no stickers here${team ? ` for “${team}”` : ""} to remove.`,
    },
    help: "Here is what you can ask me:\n• “I got 12, 45 and 60-70” or “I gave away 33”\n• “Fill in the whole album” or “I have all except 45”\n• “I got all of Olympiacos”, “I gave away all my spares”, “empty the album”\n• “Undo that”\n• “What am I missing?”, “who has 45?”, “who can I swap with?”\n• “Take me to settings” or “switch album”\nI save nothing until you confirm.",
    nothingToUndo: "I have saved no change in this conversation to undo.",
    openAlbum: "Open the album",
    progress: (have: number, total: number, percent: number) =>
      `You have ${have} of ${total} stickers (${percent}%).`,
    totals: (missing: number, spares: number) =>
      `${missing} missing · ${spares} spare copies`,
    listMissing: (n: number) =>
      n === 1
        ? "Your list has 1 missing sticker."
        : `Your list has ${n} missing stickers.`,
    listSpares: (n: number) =>
      n === 1
        ? "Your list has 1 spare copy."
        : `Your list has ${n} spare copies.`,
    collectors: (n: number) =>
      n === 1 ? "I found 1 collector:" : `I found ${n} collectors:`,
    holders: (n: number, codes: string) =>
      n === 1 ? `1 collector has ${codes}:` : `${n} collectors have ${codes}:`,
    noHolders: (codes: string) =>
      `None of the closest matches has a spare of ${codes} right now.`,
    notNeeded: (codes: string) =>
      `You are not missing ${codes}, so I am not looking for it.`,
    get: "You get",
    give: "You give",
    propose: "Propose a trade",
    write: "Message",
    noCollectors: "I found no collector to swap with in this album right now.",
    needsArea:
      "Set your swap area in Profile and I can find collectors nearby.",
    needsMatching:
      "Matching for this album is off or needs a fresh confirmation. Turn it on in Trades and ask me again.",
    openProfile: "Open Profile",
    openTrades: "Open Trades",
    trades: (n: number) =>
      n === 1 ? "You have 1 open trade:" : `You have ${n} open trades:`,
    noTrades: "You have no open trades.",
    yourTurn: "Waiting for you",
    view: "View",
    deleted: "Deleted collector",
    opened: (screen: string) => `Here you are: ${screen}.`,
    screens: {
      home: "Home",
      albums: "Albums",
      search: "Search",
      trades: "Trades",
      chat: "Chat",
      profile: "Profile",
      settings: "Settings",
      support: "Support",
    },
    switched: (album: string) => `We are now on ${album}.`,
    duplicates: "Set spare copies",
    missing: "Add to missing list",
    codes: (n: number) => (n === 1 ? "1 sticker" : `${n} stickers`),
    change: (from: number, to: number) => `from ${from} to ${to} spares`,
    same: "No change",
    lower: "Fewer than you have listed",
    added: "New",
    listed: "Already listed",
    showAll: (n: number) => `Show all ${n}`,
    showSections: (n: number) => `Show all ${n} sections`,
    showFewer: "Show fewer",
    startDuplicates: "Confirm to start a duplicates-only list for this album.",
    startMissing: "Confirm to start a missing-only list for this album.",
    invalid: "Check these codes or quantities",
    empty: "I found none of these stickers in the album.",
    notEnough: "You do not have that many copies in your collection.",
    wrongMode:
      "This album keeps a different kind of list. Change it to save this.",
    openLists: "Manage list mode",
    confirm: "Confirm",
    cancel: "Cancel",
    saved: "Saved!",
    savedProgress: (have: number, total: number) =>
      `Saved! You now have ${have} of ${total}.`,
    undone: "Done, I put it back as it was.",
    cannotUndo: "The album has changed since, so I left it as it is.",
    quota:
      "I have reached my free limit for now. The buttons below still work.",
    unavailable:
      "I could not answer that just now. Try again, or use the buttons below.",
    unclear:
      "I did not get that. Try “I got 12 and 45”, “fill in the whole album”, “I gave away all my spares” or “what am I missing from Olympiacos?”.",
    failed: "It was not saved. Check your album before trying again.",
    loadFailed: "I could not load that. Try again in a moment.",
  },
  el: {
    title: "AI Collector Assistant",
    tagline: "Η συλλογή σου με ένα μήνυμα",
    open: "Άνοιγμα AI Collector Assistant",
    minimize: "Ελαχιστοποίηση, η συνομιλία μένει",
    close: "Κλείσιμο και τέλος συνομιλίας",
    reset: "Νέα συνομιλία",
    nudges: [
      "Πώς μπορώ να σε βοηθήσω;",
      "Πήρες νέα αυτοκόλλητα; Πες μου τους αριθμούς.",
      "Ψάχνεις κάποιο αυτοκόλλητο; Ρώτα με ποιος το έχει.",
    ],
    dismiss: "Απόκρυψη μηνύματος",
    whichAlbum: "Με ποιο άλμπουμ να σε βοηθήσω;",
    message: "Μήνυμα",
    hint: "Ρώτα ή πες μου κάτι…",
    welcome: (alias?: string) =>
      `Γεια σου${alias ? `, ${alias}` : ""}! Πες μου ποια αυτοκόλλητα πήρες ή έδωσες, ρώτα με για έναν παίκτη ή έναν αριθμό, ή ψάξε με ποιον μπορείς να ανταλλάξεις.`,
    noAlbum: "Ακολούθησε πρώτα ένα άλμπουμ και θα σε βοηθήσω με αυτό.",
    chooseAlbum: "Επιλογή άλμπουμ",
    ask: {
      missing: "Τι μου λείπει;",
      spares: "Τα διπλά μου",
      collectors: "Με ποιον ανταλλάσσω;",
      trades: "Οι ανταλλαγές μου",
      progress: "Πού βρίσκομαι;",
      otherAlbum: "Άλλο άλμπουμ",
      whoHas: "Ποιος το έχει;",
      whoHasThose: "Ποιος τα έχει;",
      gotIt: "Το πήρα",
      gotThose: "Τα πήρα",
      gotAnother: "Πήρα άλλο ένα",
      gaveIt: "Έδωσα ένα",
      allOf: (name: string) => `Όλα για «${name}»`,
      undo: "Αναίρεση",
      retry: "Δοκίμασε ξανά",
    },
    you: "Εσύ",
    bot: "Βοηθός",
    thinking: "Σκέφτομαι…",
    send: "Αποστολή",
    add: "Προσθήκη στη συλλογή",
    remove: "Αφαίρεση από τη συλλογή",
    copies: (from: number, to: number) => `από ${from} σε ${to} αντίτυπα`,
    found: "Βρέθηκε",
    notListed: "Δεν ήταν στη λίστα",
    startAdd: "Γράψε «ναι» ή πάτα Επιβεβαίωση για αποθήκευση.",
    replaced: "Εντάξει, δεν άλλαξα τίποτα.",
    declined: "Δεν αποθηκεύτηκε",
    skip: "Συνέχεια χωρίς αυτά",
    which: (name: string) => `Ποιο «${name}» εννοείς;`,
    tooMany: (name: string, n: number) =>
      `Το «${name}» ταιριάζει σε ${n} αυτοκόλλητα. Πες μου τους αριθμούς και το ετοιμάζω:`,
    lookup: {
      missing: "Σου λείπει",
      have: "Το έχεις",
      spares: (n: number) => `${n} ${n === 1 ? "διπλό" : "διπλά"}`,
      unlisted: "Εκτός λίστας",
    },
    looked: {
      missing: "Σου λείπει.",
      have: "Το έχεις, χωρίς διπλό.",
      spares: (n: number) =>
        `Το έχεις, και μάλιστα ${n} ${n === 1 ? "διπλό" : "διπλά"}.`,
      unlisted: "Δεν είναι στη λίστα σου για αυτό το άλμπουμ.",
      many: (have: number, missing: number) =>
        `Από αυτά έχεις ${have} και σου λείπουν ${missing}.`,
      listed: "Αυτά λέει η λίστα σου:",
    },
    more: (n: number) => `και ${n} ακόμα`,
    unknown: (codes: string) => `Δεν βρήκα σε αυτό το άλμπουμ: ${codes}`,
    unnamed:
      "Η λίστα αυτού του άλμπουμ δεν έχει ακόμα τα ονόματα όλων των παικτών, οπότε πες μου τον αριθμό του αυτοκόλλητου.",
    list: {
      missing: (n: number, team: string) =>
        n
          ? `Σου ${n === 1 ? "λείπει 1 αυτοκόλλητο" : `λείπουν ${n} αυτοκόλλητα`}${team ? ` για «${team}»` : ""}:`
          : `Δεν σου λείπει τίποτα${team ? ` για «${team}»` : ""}. Μπράβο!`,
      spares: (n: number, team: string) =>
        n
          ? `Έχεις διπλά σε ${n === 1 ? "1 αυτοκόλλητο" : `${n} αυτοκόλλητα`}${team ? ` για «${team}»` : ""}:`
          : `Δεν έχεις ακόμα διπλά${team ? ` για «${team}»` : ""}.`,
      onlySpares:
        "Σε αυτό το άλμπουμ κρατάς λίστα μόνο με διπλά, οπότε δεν ξέρω τι σου λείπει.",
      onlyMissing:
        "Σε αυτό το άλμπουμ κρατάς λίστα μόνο με όσα λείπουν, οπότε δεν ξέρω τα διπλά σου.",
    },
    bulk: {
      complete: (n: number, team: string) =>
        `Θα σημειώσω ότι έχεις ${n === 1 ? "και το 1 αυτοκόλλητο που σου λείπει" : `και τα ${n} αυτοκόλλητα που σου λείπουν`}${team ? ` για «${team}»` : ""}. Να το αποθηκεύσω;`,
      clear: (n: number, team: string) =>
        `Θα αφαιρέσω από τη συλλογή σου όλα τα αντίτυπα από ${n === 1 ? "1 αυτοκόλλητο" : `${n} αυτοκόλλητα`}${team ? ` για «${team}»` : ""}. Σίγουρα;`,
      clear_spares: (n: number, team: string) =>
        `Θα αφαιρέσω όλα τα διπλά σου${team ? ` για «${team}»` : ""}, από ${n === 1 ? "1 αυτοκόλλητο" : `${n} αυτοκόλλητα`}. Να το αποθηκεύσω;`,
      empty: (team: string) =>
        `Δεν έχεις εδώ αυτοκόλλητα${team ? ` για «${team}»` : ""} για να αφαιρέσω.`,
    },
    help: "Μπορείς να μου πεις:\n• «Πήρα τα 12, 45 και 60-70» ή «έδωσα το 33»\n• «Συμπλήρωσε όλο το άλμπουμ» ή «τα έχω όλα εκτός από το 45»\n• «Πήρα όλο τον Ολυμπιακό», «έδωσα όλα τα διπλά μου», «άδειασε το άλμπουμ»\n• «Αναίρεσέ το»\n• «Τι μου λείπει;», «ποιος έχει το 45;», «με ποιον ανταλλάσσω;»\n• «Πήγαινέ με στις ρυθμίσεις» ή «άλλαξε άλμπουμ»\nΔεν αποθηκεύω τίποτα χωρίς την επιβεβαίωσή σου.",
    nothingToUndo:
      "Δεν έχω αποθηκεύσει κάποια αλλαγή σε αυτή τη συνομιλία για να την αναιρέσω.",
    openAlbum: "Άνοιγμα άλμπουμ",
    progress: (have: number, total: number, percent: number) =>
      `Έχεις ${have} από τα ${total} αυτοκόλλητα (${percent}%).`,
    totals: (missing: number, spares: number) =>
      `${missing} λείπουν · ${spares} διπλά`,
    listMissing: (n: number) =>
      n === 1
        ? "Η λίστα σου έχει 1 αυτοκόλλητο που λείπει."
        : `Η λίστα σου έχει ${n} αυτοκόλλητα που λείπουν.`,
    listSpares: (n: number) =>
      `Η λίστα σου έχει ${n} ${n === 1 ? "διπλό" : "διπλά"}.`,
    collectors: (n: number) =>
      n === 1 ? "Βρήκα 1 συλλέκτη:" : `Βρήκα ${n} συλλέκτες:`,
    holders: (n: number, codes: string) =>
      n === 1 ? `1 συλλέκτης έχει ${codes}:` : `${n} συλλέκτες έχουν ${codes}:`,
    noHolders: (codes: string) =>
      `Κανείς από όσους ταιριάζουν καλύτερα μαζί σου δεν έχει τώρα διπλό το ${codes}.`,
    notNeeded: (codes: string) =>
      `Δεν σου λείπει το ${codes}, οπότε δεν το ψάχνω.`,
    get: "Παίρνεις",
    give: "Δίνεις",
    propose: "Πρόταση ανταλλαγής",
    write: "Μήνυμα",
    noCollectors:
      "Δεν βρήκα συλλέκτη για ανταλλαγή σε αυτό το άλμπουμ αυτή τη στιγμή.",
    needsArea:
      "Βάλε την περιοχή ανταλλαγών σου στο προφίλ και θα σου βρίσκω συλλέκτες.",
    needsMatching:
      "Οι ανταλλαγές για αυτό το άλμπουμ είναι κλειστές ή θέλουν νέα επιβεβαίωση. Ενεργοποίησέ τες στις Ανταλλαγές και ρώτα με ξανά.",
    openProfile: "Άνοιγμα προφίλ",
    openTrades: "Άνοιγμα ανταλλαγών",
    trades: (n: number) =>
      n === 1
        ? "Έχεις 1 ανοιχτή ανταλλαγή:"
        : `Έχεις ${n} ανοιχτές ανταλλαγές:`,
    noTrades: "Δεν έχεις ανοιχτές ανταλλαγές.",
    yourTurn: "Περιμένει εσένα",
    view: "Προβολή",
    deleted: "Διαγραμμένος συλλέκτης",
    opened: (screen: string) => `Ορίστε: ${screen}.`,
    screens: {
      home: "Αρχική",
      albums: "Άλμπουμ",
      search: "Αναζήτηση",
      trades: "Ανταλλαγές",
      chat: "Συνομιλίες",
      profile: "Προφίλ",
      settings: "Ρυθμίσεις",
      support: "Υποστήριξη",
    },
    switched: (album: string) => `Τώρα μιλάμε για το ${album}.`,
    duplicates: "Ορισμός διπλών αντιτύπων",
    missing: "Προσθήκη στα αυτοκόλλητα που λείπουν",
    codes: (n: number) => (n === 1 ? "1 αυτοκόλλητο" : `${n} αυτοκόλλητα`),
    change: (from: number, to: number) => `από ${from} σε ${to} διπλά`,
    same: "Χωρίς αλλαγή",
    lower: "Λιγότερα από όσα έχεις δηλώσει",
    added: "Νέο",
    listed: "Ήδη στη λίστα",
    showAll: (n: number) => `Εμφάνιση και των ${n}`,
    showSections: (n: number) => `Εμφάνιση και των ${n} ενοτήτων`,
    showFewer: "Λιγότερα",
    startDuplicates:
      "Επιβεβαίωσε για να ξεκινήσεις λίστα μόνο με διπλά για αυτό το άλμπουμ.",
    startMissing:
      "Επιβεβαίωσε για να ξεκινήσεις λίστα μόνο με όσα λείπουν για αυτό το άλμπουμ.",
    invalid: "Έλεγξε αυτούς τους κωδικούς ή τις ποσότητες",
    empty: "Δεν βρήκα κανένα από αυτά τα αυτοκόλλητα στο άλμπουμ.",
    notEnough: "Δεν έχεις τόσα αντίτυπα στη συλλογή σου.",
    wrongMode:
      "Αυτό το άλμπουμ κρατά άλλο είδος λίστας. Άλλαξέ το για να αποθηκευτεί.",
    openLists: "Διαχείριση τύπου λίστας",
    confirm: "Επιβεβαίωση",
    cancel: "Ακύρωση",
    saved: "Αποθηκεύτηκε!",
    savedProgress: (have: number, total: number) =>
      `Αποθηκεύτηκε! Έχεις πλέον ${have} από ${total}.`,
    undone: "Έγινε, το έφερα όπως ήταν.",
    cannotUndo: "Το άλμπουμ άλλαξε στο μεταξύ, οπότε το άφησα όπως είναι.",
    quota:
      "Έφτασα το δωρεάν όριό μου για την ώρα. Τα κουμπιά από κάτω δουλεύουν κανονικά.",
    unavailable:
      "Δεν μπόρεσα να απαντήσω τώρα. Δοκίμασε ξανά ή πάτα ένα από τα κουμπιά.",
    unclear:
      "Δεν το κατάλαβα. Δοκίμασε «πήρα το 12 και το 45», «συμπλήρωσε όλο το άλμπουμ», «έδωσα όλα τα διπλά μου» ή «τι μου λείπει από τον Ολυμπιακό;».",
    failed: "Δεν αποθηκεύτηκε. Έλεγξε το άλμπουμ πριν δοκιμάσεις ξανά.",
    loadFailed: "Δεν μπόρεσα να το φορτώσω. Δοκίμασε ξανά σε λίγο.",
  },
};

// Terms of use and privacy notice. DRAFT for legal review: the bracketed values must
// be filled in and the text reviewed before external testers are invited. Describe
// only processing the code actually performs; update this file with every change.
import type { Language } from "./copy";

export type LegalDoc = "terms" | "privacy";
type Section = { title: string; body: string[] };
type Page = { title: string; updated: string; sections: Section[] };

const controller = "Dimitrios Anyfantis";
const contact = "info@tradio.gr";

const en: Record<LegalDoc, Page> & {
  draft: string;
  back: string;
  close: string;
} = {
  draft:
    "Draft for legal review. Bracketed details are placeholders and the text may change before launch.",
  back: "Back",
  close: "Close",
  terms: {
    title: "Terms of use",
    updated: "Version 1 · 17 December 2026",
    sections: [
      {
        title: "About Tradio",
        body: [
          `Tradio is operated by ${controller}. Contact: ${contact}.`,
          "Tradio is an unofficial fan app for sticker collectors. It is not affiliated with, endorsed or sponsored by any league, club or sticker publisher. Album checklists are compiled from public sources and may contain errors. Team and competition names identify the albums only.",
        ],
      },
      {
        title: "Who can use it",
        body: [
          "Keep one account per person and keep your password private.",
          "Choose a username that does not insult anyone or pretend to be another person or organization. Offensive and reserved names are rejected.",
        ],
      },
      {
        title: "Trading",
        body: [
          "Trades are agreements between collectors. Tradio does not take part in them, does not handle money and does not check stickers. Do not use Tradio to sell stickers.",
          "Meet in busy public places and bring only the stickers in the trade.",
          "A proposal expires after 24 hours. When it is accepted, the stickers in it are reserved for that trade. An accepted trade can be cancelled only if both collectors ask.",
          "Confirm a trade only after you have received your stickers. When both collectors confirm, the collections update. An accepted trade completes automatically after ten days unless a report is open.",
          "You may rate a completed trade within 30 days. Ratings must be honest. When a trade completes automatically, each collector's rating of the other is set to five stars. You can replace it with your own within 30 days.",
        ],
      },
      {
        title: "Behaviour",
        body: [
          "Do not harass, threaten, scam or spam other collectors, and do not share other people's personal details.",
          "You can block a collector and report a trade or a message at any time. Moderators may hide messages, cancel or complete disputed trades and suspend accounts that break these terms.",
        ],
      },
      {
        title: "Service and liability",
        body: [
          "Tradio is a pilot service and may change, pause or lose availability. We are not responsible for what happens during meetings between collectors, as far as the law allows. Your statutory consumer rights are not affected.",
        ],
      },
      {
        title: "Ending and changes",
        body: [
          "You can delete your account at any time in Settings. We may suspend an account that breaks these terms.",
          "When these terms change, the app asks you to accept the new version before you continue trading.",
          "Greek law applies. You can contact us at the address above.",
        ],
      },
    ],
  },
  privacy: {
    title: "Privacy notice",
    updated: "Version 1 · 17 December 2026",
    sections: [
      {
        title: "Who is responsible",
        body: [
          `The controller is ${controller}. Contact for privacy questions: ${contact}.`,
        ],
      },
      {
        title: "Without an account",
        body: [
          "Without an account you can browse public pages. Your language choice stays on this device. If you send a contact request, we store your email, subject and message so we can respond.",
        ],
      },
      {
        title: "What we keep for an account",
        body: [
          "Account: email address, password (stored hashed by our authentication provider), the date you created the account and the date you confirmed your email.",
          "If you sign in with Google: Google tells our authentication provider your email address, your Google account ID, your name and a link to your profile picture. We use the email and the ID to sign you in. Your Google name and picture are not shown in Tradio. Google learns that you signed in to Tradio. You can remove Tradio's access in your Google account settings.",
          "Profile: username, chosen avatar, language, accepted terms version and, only if you choose one, a broad swap area (a country, or a city from a fixed list) with a record of when you gave or withdrew consent. We never collect GPS location.",
          "Collection: how many copies of each sticker you have, and your matching settings per album.",
          "Trades: proposals, reservations, confirmations, cancellations, ratings and reports.",
          "Chat: messages, friend requests, blocks and message reports. A report keeps a copy of the reported text for moderators.",
          "Notifications: which trade or friend event concerns you, the other collector, the trade, when it happened and whether you have read it.",
          "Requests: for contact and support messages, we store your email if signed out or your account ID if signed in, the request type, subject, message, any attachment, status, decision and submission and handling dates. For album requests we also store the album name and sticker count. The site owner can review requests and attachments to respond and investigate problems.",
          "Security: timestamps of recent requests to enforce rate limits, and request IDs that prevent duplicate actions.",
          "Activity: the dates (not times) on which you changed your collection, acted on a trade or sent a message. The app sends nothing extra for this: the server notes the date when it saves your action.",
        ],
      },
      {
        title: "Why we use it",
        body: [
          "To provide your account, collection sync, search, trades and chat (performance of our agreement with you).",
          "To show your area and approximate distance for matching, only with your consent. You can remove the area at any time in Profile.",
          "To keep collectors safe and prevent abuse through rate limits, blocks, reports and moderation (our legitimate interest).",
          "To count how many collectors use Tradio each day, week and month, and how many sign up, trade and chat, so we can run and improve the service (our legitimate interest). These counts are daily totals that do not identify anyone. We do not build individual activity profiles or use them for advertising.",
        ],
      },
      {
        title: "Who can see it",
        body: [
          "Other signed-in collectors can see your username, avatar, area if you saved one, an approximate distance band, your spare and missing stickers for an album, your rating summary and whether your email is verified. They never see your email address.",
          "Your trade partners see the trade details. Collectors you trade with or are friends with can chat with you. Moderators see reports and the content reported.",
          "Anyone, also without an account, can see for each sticker how many collectors have it as a spare and how many spares there are in total. A sticker appears only when at least three collectors have it. These totals show no usernames or areas.",
          "Service providers that process data for us: Supabase (database, sign-in and live updates; data stored in Frankfurt, Germany), Cloudflare (website hosting) and Resend (account emails, EU region). [Transfer safeguards to be confirmed in the legal review.]",
        ],
      },
      {
        title: "How long we keep it",
        body: [
          "Chat messages are deleted after 90 days unless the two collectors have an open trade or report. Trade command IDs are deleted after seven days. Notifications are deleted after 90 days.",
          "Activity dates are deleted after 30 days, and at once when you delete your account. The daily totals made from them contain no personal data and are kept.",
          "When you delete your account, we erase your email, username, avatar, area, collection, friends, blocks and conversations. Completed trades, ratings and reports stay so the other collector keeps their history. They show you as “Deleted collector”.",
        ],
      },
      {
        title: "On your device",
        body: [
          "The app stores your sign-in session and preferences in the browser's local storage or the phone's app storage, so you stay signed in until you sign out. We use no advertising or analytics trackers.",
        ],
      },
      {
        title: "Your rights",
        body: [
          "You can access, correct, export and delete your data, object to processing based on legitimate interest and withdraw consent at any time. Delete your account in Settings, or write to us for the rest.",
          "You may complain to the Hellenic Data Protection Authority (www.dpa.gr).",
        ],
      },
    ],
  },
};

const el: typeof en = {
  draft:
    "Προσχέδιο προς νομικό έλεγχο. Τα στοιχεία σε αγκύλες είναι προσωρινά και το κείμενο μπορεί να αλλάξει πριν από την κυκλοφορία.",
  back: "Πίσω",
  close: "Κλείσιμο",
  terms: {
    title: "Όροι χρήσης",
    updated: "Έκδοση 1 · 17 Δεκεμβρίου 2026",
    sections: [
      {
        title: "Σχετικά με το Tradio",
        body: [
          `Το Tradio το λειτουργεί ${controller}. Επικοινωνία: ${contact}.`,
          "Το Tradio είναι ανεπίσημη εφαρμογή για συλλέκτες αυτοκόλλητων. Δεν σχετίζεται με καμία λίγκα, ομάδα ή εκδότη αυτοκόλλητων και δεν έχει την έγκρισή τους. Οι κατάλογοι των άλμπουμ προέρχονται από δημόσιες πηγές και μπορεί να περιέχουν λάθη. Τα ονόματα ομάδων και διοργανώσεων χρησιμοποιούνται μόνο για να προσδιορίσουν τα άλμπουμ.",
        ],
      },
      {
        title: "Ποιος μπορεί να τη χρησιμοποιεί",
        body: [
          "Ένας λογαριασμός ανά άτομο. Κράτα τον κωδικό σου μυστικό.",
          "Διάλεξε όνομα χρήστη που δεν προσβάλλει κανέναν και δεν παριστάνει άλλο πρόσωπο ή οργανισμό. Τα προσβλητικά και τα δεσμευμένα ονόματα απορρίπτονται.",
        ],
      },
      {
        title: "Ανταλλαγές",
        body: [
          "Οι ανταλλαγές είναι συμφωνίες μεταξύ συλλεκτών. Το Tradio δεν συμμετέχει, δεν διαχειρίζεται χρήματα και δεν ελέγχει τα αυτοκόλλητα. Μη χρησιμοποιείς το Tradio για πωλήσεις.",
          "Συναντηθείτε σε πολυσύχναστους δημόσιους χώρους και φέρε μόνο τα αυτοκόλλητα της ανταλλαγής.",
          "Μια πρόταση λήγει σε 24 ώρες. Όταν γίνει δεκτή, τα αυτοκόλλητα δεσμεύονται για την ανταλλαγή. Μια αποδεκτή ανταλλαγή ακυρώνεται μόνο αν το ζητήσουν και οι δύο.",
          "Επιβεβαίωσε την ανταλλαγή μόνο αφού πάρεις τα αυτοκόλλητά σου. Όταν επιβεβαιώσετε και οι δύο, οι συλλογές ενημερώνονται. Μια αποδεκτή ανταλλαγή ολοκληρώνεται αυτόματα μετά από δέκα ημέρες, εκτός αν υπάρχει ανοιχτή αναφορά.",
          "Μπορείς να βαθμολογήσεις μια ολοκληρωμένη ανταλλαγή μέσα σε 30 ημέρες. Οι βαθμολογίες πρέπει να είναι ειλικρινείς. Όταν μια ανταλλαγή ολοκληρώνεται αυτόματα, η βαθμολογία κάθε συλλέκτη για τον άλλο ορίζεται στα πέντε αστέρια. Μπορείς να την αντικαταστήσεις με τη δική σου μέσα σε 30 ημέρες.",
        ],
      },
      {
        title: "Συμπεριφορά",
        body: [
          "Μην παρενοχλείς, απειλείς, εξαπατάς ή στέλνεις ανεπιθύμητα μηνύματα σε άλλους συλλέκτες και μη δημοσιοποιείς προσωπικά στοιχεία άλλων.",
          "Μπορείς να αποκλείσεις έναν συλλέκτη και να αναφέρεις μια ανταλλαγή ή ένα μήνυμα οποτεδήποτε. Οι συντονιστές μπορούν να αποκρύψουν μηνύματα, να ακυρώσουν ή να ολοκληρώσουν αμφισβητούμενες ανταλλαγές και να αναστείλουν λογαριασμούς που παραβιάζουν τους όρους.",
        ],
      },
      {
        title: "Υπηρεσία και ευθύνη",
        body: [
          "Το Tradio είναι πιλοτική υπηρεσία και μπορεί να αλλάξει, να διακοπεί ή να μην είναι διαθέσιμο. Δεν ευθυνόμαστε για ό,τι συμβαίνει στις συναντήσεις μεταξύ συλλεκτών, στον βαθμό που επιτρέπει ο νόμος. Τα δικαιώματά σου ως καταναλωτή δεν επηρεάζονται.",
        ],
      },
      {
        title: "Λήξη και αλλαγές",
        body: [
          "Μπορείς να διαγράψεις τον λογαριασμό σου οποτεδήποτε από τις Ρυθμίσεις. Μπορούμε να αναστείλουμε λογαριασμό που παραβιάζει τους όρους.",
          "Όταν αλλάζουν οι όροι, η εφαρμογή σού ζητά να αποδεχτείς τη νέα έκδοση πριν συνεχίσεις τις ανταλλαγές.",
          "Ισχύει το ελληνικό δίκαιο. Μπορείς να επικοινωνήσεις μαζί μας στη διεύθυνση παραπάνω.",
        ],
      },
    ],
  },
  privacy: {
    title: "Πολιτική απορρήτου",
    updated: "Έκδοση 1 · 17 Δεκεμβρίου 2026",
    sections: [
      {
        title: "Υπεύθυνος επεξεργασίας",
        body: [
          `Υπεύθυνος επεξεργασίας είναι ${controller}. Επικοινωνία για θέματα απορρήτου: ${contact}.`,
        ],
      },
      {
        title: "Χωρίς λογαριασμό",
        body: [
          "Χωρίς λογαριασμό μπορείς να δεις τις δημόσιες σελίδες. Η επιλογή γλώσσας μένει στη συσκευή σου. Αν στείλεις αίτημα επικοινωνίας, αποθηκεύουμε το email, το θέμα και το μήνυμά σου για να απαντήσουμε.",
        ],
      },
      {
        title: "Τι κρατάμε για έναν λογαριασμό",
        body: [
          "Λογαριασμός: διεύθυνση email, κωδικός (αποθηκεύεται κρυπτογραφημένος από τον πάροχο σύνδεσης), η ημερομηνία δημιουργίας του λογαριασμού και η ημερομηνία επιβεβαίωσης του email.",
          "Αν συνδεθείς με Google: η Google στέλνει στον πάροχο σύνδεσης τη διεύθυνση email, το αναγνωριστικό του λογαριασμού Google, το όνομά σου και έναν σύνδεσμο προς τη φωτογραφία προφίλ. Χρησιμοποιούμε το email και το αναγνωριστικό για να σε συνδέσουμε. Το όνομα και η φωτογραφία Google δεν εμφανίζονται στο Tradio. Η Google μαθαίνει ότι συνδέθηκες στο Tradio. Μπορείς να αφαιρέσεις την πρόσβαση του Tradio από τις ρυθμίσεις του λογαριασμού σου Google.",
          "Προφίλ: όνομα χρήστη, avatar, γλώσσα, έκδοση όρων που αποδέχτηκες και, μόνο αν το επιλέξεις, μια ευρεία περιοχή ανταλλαγών (χώρα ή πόλη από σταθερή λίστα) μαζί με το πότε έδωσες ή ανακάλεσες τη συγκατάθεσή σου. Δεν συλλέγουμε ποτέ τοποθεσία GPS.",
          "Συλλογή: πόσα τεμάχια έχεις από κάθε αυτοκόλλητο και τις ρυθμίσεις προτάσεων ανά άλμπουμ.",
          "Ανταλλαγές: προτάσεις, δεσμεύσεις, επιβεβαιώσεις, ακυρώσεις, βαθμολογίες και αναφορές.",
          "Chat: μηνύματα, αιτήματα φιλίας, αποκλεισμοί και αναφορές μηνυμάτων. Μια αναφορά κρατά αντίγραφο του κειμένου για τους συντονιστές.",
          "Ειδοποιήσεις: ποιο συμβάν ανταλλαγής ή φιλίας σε αφορά, ο άλλος συλλέκτης, η ανταλλαγή, πότε έγινε και αν το έχεις διαβάσει.",
          "Αιτήματα: για μηνύματα επικοινωνίας και υποστήριξης αποθηκεύουμε το email σου αν δεν έχεις συνδεθεί ή το αναγνωριστικό του λογαριασμού σου αν έχεις συνδεθεί, τον τύπο αιτήματος, το θέμα, το μήνυμα, τυχόν συνημμένο, την κατάσταση, την απόφαση και τις ημερομηνίες υποβολής και διαχείρισης. Για προσθήκη άλμπουμ κρατάμε και το όνομα του άλμπουμ και τον αριθμό αυτοκόλλητων. Ο διαχειριστής του Tradio μπορεί να εξετάζει αιτήματα και συνημμένα για να απαντά και να διερευνά προβλήματα.",
          "Ασφάλεια: χρόνοι πρόσφατων αιτημάτων για τα όρια χρήσης και αναγνωριστικά αιτημάτων που αποτρέπουν διπλές ενέργειες.",
          "Δραστηριότητα: οι ημερομηνίες (όχι οι ώρες) στις οποίες άλλαξες τη συλλογή σου, έκανες κάτι σε μια ανταλλαγή ή έστειλες μήνυμα. Η εφαρμογή δεν στέλνει τίποτα επιπλέον γι' αυτό: ο server σημειώνει την ημερομηνία όταν αποθηκεύει την ενέργειά σου.",
        ],
      },
      {
        title: "Γιατί τα χρησιμοποιούμε",
        body: [
          "Για τον λογαριασμό, τον συγχρονισμό της συλλογής, την αναζήτηση, τις ανταλλαγές και το chat (εκτέλεση της συμφωνίας μας μαζί σου).",
          "Για να εμφανίζουμε την περιοχή και την κατά προσέγγιση απόσταση στις προτάσεις, μόνο με τη συγκατάθεσή σου. Μπορείς να αφαιρέσεις την περιοχή οποτεδήποτε από το Προφίλ.",
          "Για την ασφάλεια των συλλεκτών και την αποτροπή καταχρήσεων, με όρια χρήσης, αποκλεισμούς, αναφορές και συντονισμό (έννομο συμφέρον).",
          "Για να μετράμε πόσοι συλλέκτες χρησιμοποιούν το Tradio κάθε ημέρα, εβδομάδα και μήνα, και πόσοι εγγράφονται, ανταλλάσσουν και συνομιλούν, ώστε να λειτουργούμε και να βελτιώνουμε την υπηρεσία (έννομο συμφέρον). Οι μετρήσεις αυτές είναι ημερήσια σύνολα που δεν ταυτοποιούν κανέναν. Δεν φτιάχνουμε ατομικά προφίλ δραστηριότητας ούτε τα χρησιμοποιούμε για διαφήμιση.",
        ],
      },
      {
        title: "Ποιος τα βλέπει",
        body: [
          "Οι άλλοι συνδεδεμένοι συλλέκτες βλέπουν το όνομα χρήστη, το avatar, την περιοχή αν την έχεις αποθηκεύσει, μια κατά προσέγγιση απόσταση, τα διπλά και τα αυτοκόλλητα που σου λείπουν σε ένα άλμπουμ, τη βαθμολογία σου και αν το email σου είναι επιβεβαιωμένο. Δεν βλέπουν ποτέ τη διεύθυνση email σου.",
          "Όσοι ανταλλάσσουν μαζί σου βλέπουν τα στοιχεία της ανταλλαγής. Όσοι έχουν ανταλλαγή ή φιλία μαζί σου μπορούν να σου στείλουν μήνυμα. Οι συντονιστές βλέπουν τις αναφορές και το περιεχόμενο που αναφέρθηκε.",
          "Οποιοσδήποτε, και χωρίς λογαριασμό, βλέπει για κάθε αυτοκόλλητο πόσοι συλλέκτες το έχουν διπλό και πόσα διπλά υπάρχουν συνολικά. Ένα αυτοκόλλητο εμφανίζεται μόνο όταν το έχουν τουλάχιστον τρεις συλλέκτες. Τα σύνολα αυτά δεν δείχνουν ονόματα χρηστών ή περιοχές.",
          "Πάροχοι που επεξεργάζονται δεδομένα για λογαριασμό μας: Supabase (βάση δεδομένων, σύνδεση και άμεσες ενημερώσεις· τα δεδομένα αποθηκεύονται στη Φρανκφούρτη της Γερμανίας), Cloudflare (φιλοξενία ιστότοπου) και Resend (email λογαριασμού, περιοχή ΕΕ). [Οι εγγυήσεις διαβίβασης θα επιβεβαιωθούν στον νομικό έλεγχο.]",
        ],
      },
      {
        title: "Πόσο τα κρατάμε",
        body: [
          "Τα μηνύματα διαγράφονται μετά από 90 ημέρες, εκτός αν οι δύο συλλέκτες έχουν ανοιχτή ανταλλαγή ή αναφορά. Τα αναγνωριστικά εντολών ανταλλαγής διαγράφονται μετά από επτά ημέρες. Οι ειδοποιήσεις διαγράφονται μετά από 90 ημέρες.",
          "Οι ημερομηνίες δραστηριότητας διαγράφονται μετά από 30 ημέρες, και αμέσως όταν διαγράφεις τον λογαριασμό σου. Τα ημερήσια σύνολα που προκύπτουν από αυτές δεν περιέχουν προσωπικά δεδομένα και διατηρούνται.",
          "Όταν διαγράφεις τον λογαριασμό σου, σβήνουμε το email, το όνομα χρήστη, το avatar, την περιοχή, τη συλλογή, τους φίλους, τους αποκλεισμούς και τις συνομιλίες σου. Οι ολοκληρωμένες ανταλλαγές, οι βαθμολογίες και οι αναφορές μένουν, ώστε ο άλλος συλλέκτης να κρατά το ιστορικό του. Εμφανίζεσαι ως «Διαγραμμένος συλλέκτης».",
        ],
      },
      {
        title: "Στη συσκευή σου",
        body: [
          "Η εφαρμογή αποθηκεύει τη σύνδεση και τις ρυθμίσεις σου στον τοπικό χώρο του browser ή της εφαρμογής στο κινητό, ώστε να μένεις συνδεδεμένος/η μέχρι να αποσυνδεθείς. Δεν χρησιμοποιούμε διαφημιστικά εργαλεία ή εργαλεία ανάλυσης επισκεψιμότητας.",
        ],
      },
      {
        title: "Τα δικαιώματά σου",
        body: [
          "Μπορείς να ζητήσεις πρόσβαση, διόρθωση, εξαγωγή και διαγραφή των δεδομένων σου, να αντιταχθείς σε επεξεργασία που βασίζεται σε έννομο συμφέρον και να ανακαλέσεις τη συγκατάθεσή σου οποτεδήποτε. Διέγραψε τον λογαριασμό σου από τις Ρυθμίσεις ή γράψε μας για τα υπόλοιπα.",
          "Μπορείς να υποβάλεις καταγγελία στην Αρχή Προστασίας Δεδομένων Προσωπικού Χαρακτήρα (www.dpa.gr).",
        ],
      },
    ],
  },
};

export const legalCopy: Record<Language, typeof en> = { en, el };

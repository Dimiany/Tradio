import type { Language } from "./copy";

export type LegalDoc = "terms" | "privacy";
type Section = { title: string; body: string[] };
type Page = { title: string; updated: string; sections: Section[] };

const controller = "Dimitrios Anyfantis";
const contact = "info@tradio.gr";

export const legalCopy: Record<
  Language,
  Record<LegalDoc, Page> & { back: string; close: string }
> = {
  el: {
    back: "Πίσω",
    close: "Κλείσιμο",
    terms: {
      title: "Όροι χρήσης",
      updated: "Έκδοση 1 · 20 Δεκεμβρίου 2026",
      sections: [
        {
          title: "Η υπηρεσία",
          body: [
            `Το Tradio είναι μια δωρεάν υπηρεσία για την οργάνωση συλλογών και την ανταλλαγή αυτοκόλλητων. Τη διαχειρίζεται ο ${controller}. Για θέματα που αφορούν την υπηρεσία, μπορείς να γράψεις στο ${contact}.`,
            "Το Tradio λειτουργεί ανεξάρτητα από εκδότες, ομάδες και διοργανωτές. Οι ονομασίες τους χρησιμοποιούνται για την αναγνώριση των άλμπουμ. Οι κατάλογοι ενδέχεται να περιέχουν λάθη.",
          ],
        },
        {
          title: "Λογαριασμός και συμπεριφορά",
          body: [
            "Ένας λογαριασμός ανά άτομο. Κάθε μέλος είναι υπεύθυνο για την ασφάλεια των κωδικών του. Απαγορεύονται η πλαστοπροσωπία, τα προσβλητικά ονόματα, οι απειλές, η παρενόχληση, η εξαπάτηση, τα ανεπιθύμητα μηνύματα και η δημοσίευση προσωπικών στοιχείων τρίτων.",
          ],
        },
        {
          title: "Ανταλλαγές",
          body: [
            "Οι ανταλλαγές συμφωνούνται απευθείας μεταξύ συλλεκτών. Οι πωλήσεις απαγορεύονται. Το Tradio δεν διαχειρίζεται χρήματα και δεν ελέγχει την κατάσταση των αυτοκόλλητων. Οι συλλέκτες αναλαμβάνουν τη συνάντηση και την παράδοση. Για την ασφάλειά τους συνιστούμε πολυσύχναστους δημόσιους χώρους.",
            "Η πρόταση ισχύει για 24 ώρες. Με την αποδοχή της δεσμεύονται τα συμφωνημένα αντίτυπα. Για ακύρωση μετά την αποδοχή απαιτείται αίτημα και από τους δύο συλλέκτες.",
            "Κάθε συλλέκτης επιβεβαιώνει την παραλαβή αφού πάρει τα αυτοκόλλητά του. Με τις δύο επιβεβαιώσεις η ανταλλαγή ολοκληρώνεται και οι συλλογές ενημερώνονται. Διαφορετικά, η ανταλλαγή ολοκληρώνεται αυτόματα δέκα ημέρες μετά την αποδοχή. Όσο υπάρχει ανοιχτή αναφορά, η αυτόματη ολοκλήρωση αναστέλλεται.",
          ],
        },
        {
          title: "Αξιολογήσεις και αναφορές",
          body: [
            "Οι αξιολογήσεις πρέπει να είναι ειλικρινείς. Στην αυτόματη ολοκλήρωση το σύστημα αποδίδει πέντε αστέρια σε κάθε πλευρά. Κάθε συλλέκτης έχει 30 ημέρες από την ολοκλήρωση για να καταχωρίσει τη δική του αξιολόγηση ή να αντικαταστήσει την αυτόματη.",
            "Κάθε μέλος μπορεί οποτεδήποτε να αποκλείσει άλλον συλλέκτη ή να αναφέρει μήνυμα ή ανταλλαγή. Οι συντονιστές εξετάζουν τις αναφορές και μπορούν να αποκρύψουν μηνύματα, να ακυρώσουν ή να ολοκληρώσουν μια επίμαχη ανταλλαγή και να αναστείλουν λογαριασμούς για παραβίαση των όρων.",
          ],
        },
        {
          title: "Διαγραφή και αλλαγές στην υπηρεσία",
          body: [
            "Η διαγραφή λογαριασμού γίνεται από τις Ρυθμίσεις αφού κλείσουν τυχόν εκκρεμείς ανταλλαγές και αναφορές. Η υπηρεσία λειτουργεί πιλοτικά και ενδέχεται να αλλάξει ή να διακοπεί. Για τη συνέχιση των ανταλλαγών μετά από αλλαγή των όρων απαιτείται αποδοχή της νέας έκδοσης.",
            "Εφαρμόζεται το ελληνικό δίκαιο. Η ευθύνη του Tradio για τις συναντήσεις των συλλεκτών περιορίζεται στον βαθμό που επιτρέπει ο νόμος. Τα νόμιμα δικαιώματα των καταναλωτών διατηρούνται.",
          ],
        },
      ],
    },
    privacy: {
      title: "Πολιτική απορρήτου",
      updated: "20 Δεκεμβρίου 2026",
      sections: [
        {
          title: "Ποιος διαχειρίζεται τα δεδομένα σου",
          body: [
            `Υπεύθυνος επεξεργασίας για το Tradio είναι ο ${controller}. Για κάθε ερώτηση ή αίτημα σχετικά με τα δεδομένα σου, μπορείς να επικοινωνήσεις στο ${contact}.`,
          ],
        },
        {
          title: "Λογαριασμός και συλλογή",
          body: [
            "Για να παρέχουμε τις υπηρεσίες που συμφωνήσαμε μαζί σου, κρατάμε το email σου, τις ημερομηνίες εγγραφής και επιβεβαίωσης, το όνομα χρήστη, την εικόνα προφίλ, τη γλώσσα και την έκδοση των όρων που αποδέχτηκες. Για αυτόματη σύνδεση μετά την εγγραφή, το πρόγραμμα περιήγησης κρατά το αναγνωριστικό του νέου λογαριασμού και την ώρα του τελευταίου email επιβεβαίωσης. Χρησιμοποιούνται μόνο για 24 ώρες από το email αυτό και διαγράφονται με την επιβεβαίωση στην ίδια συσκευή ή με εκκαθάριση των δεδομένων του ιστοτόπου. Ο πάροχος της υπηρεσίας σύνδεσης και της βάσης δεδομένων αποθηκεύει τον κωδικό σε μορφή κατακερματισμού.",
            "Με τη σύνδεση μέσω Google, η Google ενημερώνεται για τη σύνδεση και στέλνει στον πάροχο της υπηρεσίας σύνδεσης το email, το αναγνωριστικό λογαριασμού, το όνομα και σύνδεσμο προς τη φωτογραφία σου. Χρησιμοποιούμε τα δύο πρώτα για τη σύνδεση. Το όνομα και η φωτογραφία Google δεν εμφανίζονται στο προφίλ σου στο Tradio. Η πρόσβαση ανακαλείται από τον λογαριασμό Google.",
            "Για τον συγχρονισμό της συλλογής και τις ανταλλαγές κρατάμε ποσότητες και προτιμήσεις ανά άλμπουμ, προτάσεις, δεσμεύσεις, επιβεβαιώσεις, ακυρώσεις και αξιολογήσεις. Για την επικοινωνία κρατάμε ποιους συλλέκτες ακολουθείς, συνομιλίες, αποκλεισμούς και ειδοποιήσεις με την ένδειξη ανάγνωσης.",
          ],
        },
        {
          title: "Τι βλέπουν οι άλλοι",
          body: [
            "Οι επισκέπτες βλέπουν ποια αυτοκόλλητα διατίθενται για ανταλλαγή, χωρίς ονόματα ή περιοχές. Τα μέλη βλέπουν το όνομα χρήστη, την εικόνα, τα διπλά και τις ελλείψεις σου ανά άλμπουμ, τη βαθμολογία σου και αν έχεις επιβεβαιώσει το email σου. Για τις προτάσεις μετράνε μαζί τα διπλά και οι ελλείψεις που έχεις καταχωρίσει, όποια λίστα κι αν ενημέρωσες τελευταία. Η διεύθυνσή σου παραμένει ιδιωτική. Ο άλλος συλλέκτης βλέπει τα στοιχεία της μεταξύ σας ανταλλαγής.",
            "Ο ιδιοκτήτης του Tradio μπορεί να αναζητήσει το όνομα χρήστη σου στον πίνακα διαχείρισης και να δει την ημερομηνία εγγραφής, την τελευταία ημέρα δραστηριότητας μέσα στις τελευταίες 30 ημέρες τα σύνολα μονών, διπλών και διαθέσιμων διπλών, συνολικά και ανά άλμπουμ, τον αριθμό των ανταλλαγών σου και το email του λογαριασμού σου, για υποστήριξη και προστασία της κοινότητας.",
            "Μόνο με τη συγκατάθεσή σου αποθηκεύουμε και εμφανίζουμε τη χώρα ή την πόλη που επιλέγεις και υπολογίζουμε την κατά προσέγγιση απόσταση. Δεν χρησιμοποιούμε GPS. Μπορείς να αφαιρέσεις την περιοχή από το Προφίλ. Κρατάμε πότε έδωσες ή ανακάλεσες τη συγκατάθεσή σου.",
          ],
        },
        {
          title: "Επικοινωνία και ασφάλεια",
          body: [
            "Για να απαντήσουμε σε αιτήματα, κρατάμε το email του επισκέπτη ή το αναγνωριστικό του μέλους, το θέμα, το κείμενο, τυχόν συνημμένα και τα στοιχεία του προτεινόμενου άλμπουμ. Ο διαχειριστής έχει πρόσβαση σε αυτά και στο ιστορικό χειρισμού του αιτήματος.",
            "Έχουμε έννομο συμφέρον να απαντάμε σε ερωτήματα και να προστατεύουμε την κοινότητα από κατάχρηση. Κρατάμε χρόνους και αναγνωριστικά αιτημάτων για να περιορίζουμε επαναλαμβανόμενες ενέργειες. Οι συντονιστές εξετάζουν τις αναφορές και αντίγραφα των μηνυμάτων που αναφέρθηκαν. Οι συνομιλίες είναι προσβάσιμες στους διαχειριστές της βάσης δεδομένων.",
          ],
        },
        {
          title: "AI Collector Assistant",
          body: [
            "Όταν χρησιμοποιείς τον βοηθό, η Supabase επεξεργάζεται το μήνυμά σου και το επιλεγμένο άλμπουμ. Εκτός αν το μήνυμα είναι απλή λίστα με διπλά ή με αυτοκόλλητα που λείπουν, στο Cloudflare Workers AI αποστέλλονται το μήνυμα, έως δέκα προηγούμενα μηνύματα της συνομιλίας (μαζί με τις απαντήσεις του βοηθού για τα αυτοκόλλητά σου), η γλώσσα, στοιχεία του καταλόγου, τα άλμπουμ που ακολουθείς και τα σύνολα της συλλογής σου σε αυτό το άλμπουμ. Οι ανταλλαγές σου και τα ονόματα άλλων συλλεκτών που σου δείχνει ο βοηθός δεν περιλαμβάνονται. Η εφαρμογή δεν αποθηκεύει τη συνομιλία. Ένας ψευδωνυμοποιημένος μετρητής χρήσης εφαρμόζει το ημερήσιο όριο. Ο βοηθός διαβάζει στοιχεία του καταλόγου και προτείνει αλλαγές στις λίστες σου, τις οποίες αποθηκεύεις μόνο αν τις επιβεβαιώσεις.",
          ],
        },
        {
          title: "Cookies και ιχνηλάτες",
          body: [
            "Η εφαρμογή αποθηκεύει τοπικά τη συνεδρία σύνδεσης, τη γλώσσα, τις ρυθμίσεις και την επιλογή σου για τα cookies. Με την επιλογή «Μόνο απαραίτητα», η σύνδεση μέσω Google γίνεται με ανακατεύθυνση όταν την επιλέξεις.",
            "Με τη συγκατάθεσή σου φορτώνεται το ενσωματωμένο κουμπί της Google. Η Google λαμβάνει στοιχεία σύνδεσης, όπως τη διεύθυνση IP και πληροφορίες του προγράμματος περιήγησης, και μπορεί να χρησιμοποιήσει cookies όπως το g_state για την κατάσταση σύνδεσης ή να εμφανίσει τον λογαριασμό σου στο κουμπί. Η επιλογή σου αποθηκεύεται για έξι μήνες και αλλάζει από τις «Ρυθμίσεις cookies».",
            "Το Tradio δεν χρησιμοποιεί διαφημιστικούς ιχνηλάτες. Για τη βελτίωση της ταχύτητας και των σελίδων που επισκέπτονται, η Cloudflare καταγράφει ανώνυμα σελίδα, χώρα, τύπο συσκευής και χρόνους φόρτωσης, χωρίς cookies και χωρίς να αποθηκεύει τη διεύθυνση IP. Για να βελτιώνουμε την υπηρεσία, μετράμε πόσα μέλη τη χρησιμοποιούν ανά ημέρα, εβδομάδα και μήνα. Ο διακομιστής καταγράφει ανά λογαριασμό τις ημέρες αλλαγών στη συλλογή, ενεργειών σε ανταλλαγές και αποστολής μηνυμάτων. Βασιζόμαστε στο έννομο συμφέρον μας για τη λειτουργία της υπηρεσίας.",
          ],
        },
        {
          title: "Πάροχοι και χρόνοι διατήρησης",
          body: [
            `Η Cloudflare φιλοξενεί τον ιστότοπο και μετράει ανώνυμα τις επισκέψεις (Web Analytics, χωρίς cookies και χωρίς προφίλ χρηστών). Η Supabase παρέχει τη σύνδεση, τη βάση δεδομένων στη Φρανκφούρτη και τις ζωντανές ενημερώσεις. Η Resend αποστέλλει τα email λογαριασμού από περιοχή της ΕΕ. Για πληροφορίες σχετικά με τυχόν διαβιβάσεις εκτός ΕΟΧ και τις σχετικές εγγυήσεις, επικοινώνησε στο ${contact}.`,
            "Όταν ζητάς ειδοποίηση για ένα αυτοκόλλητο, κρατάμε το άλμπουμ, τον κωδικό και τις ημερομηνίες εγγραφής και ειδοποίησης. Συγκρίνουμε τη χώρα της περιοχής που επέλεξες με τη χώρα μελών που έχουν διαθέσιμο διπλό. Διαγράφουμε την εγγραφή όταν τη διακόψεις, όταν δεν χρειάζεσαι πια το αυτοκόλλητο ή όταν απενεργοποιήσεις ή διαγράψεις τον λογαριασμό σου.",
            "Αν ενεργοποιήσεις τις ειδοποιήσεις σε μια συσκευή, αποθηκεύουμε τη διεύθυνση συνδρομής, τα κλειδιά κρυπτογράφησης, τη γλώσσα και τις ημερομηνίες παράδοσης. Η υπηρεσία ειδοποιήσεων του προγράμματος περιήγησης λαμβάνει κρυπτογραφημένες ειδοποιήσεις για ανταλλαγές και διαθέσιμα αυτοκόλλητα. Διαγράφουμε τη συνδρομή όταν την απενεργοποιήσεις, αποσυνδεθείς στη συσκευή, απενεργοποιήσεις ή διαγράψεις τον λογαριασμό ή η υπηρεσία δηλώσει ότι η συνδρομή έληξε. Αν αποσυνδεθείς με ενεργές ειδοποιήσεις, η συσκευή θυμάται την επιλογή σου και τις επαναφέρει όταν συνδεθείς ξανά στον ίδιο λογαριασμό. Τα στοιχεία παράδοσης διαγράφονται μαζί με τη συνδρομή ή την ειδοποίηση.",
            "Τα αναγνωριστικά εντολών ανταλλαγής διαγράφονται σε 7 ημέρες, οι ημερομηνίες δραστηριότητας σε 30 και οι ειδοποιήσεις σε 90. Τα μηνύματα διαγράφονται μετά από 90 ημέρες, εκτός αν εκκρεμεί ανταλλαγή ή αναφορά μεταξύ των δύο μελών. Διατηρούμε τα ανώνυμα ημερήσια σύνολα.",
            "Με τη διαγραφή λογαριασμού διαγράφονται το email, το προφίλ, η περιοχή, η συλλογή, οι ακόλουθοι και όσοι ακολουθείς, οι αποκλεισμοί, οι συνομιλίες, τα αιτήματα υποστήριξης του λογαριασμού και οι ημερομηνίες δραστηριότητας. Οι ολοκληρωμένες ανταλλαγές, οι αξιολογήσεις και οι αναφορές παραμένουν με την ένδειξη «Διαγραμμένος συλλέκτης». Για αυτά τα αρχεία και τα μηνύματα της δημόσιας φόρμας επικοινωνίας δεν έχει οριστεί αυτόματη ημερομηνία διαγραφής.",
          ],
        },
        {
          title: "Τα δικαιώματά σου",
          body: [
            `Μπορείς να ζητήσεις πρόσβαση, διόρθωση, διαγραφή, περιορισμό ή φορητότητα των δεδομένων σου, όπου προβλέπεται, και να αντιταχθείς σε επεξεργασία που βασίζεται σε έννομο συμφέρον. Μπορείς οποτεδήποτε να ανακαλέσεις τη συγκατάθεσή σου για το μέλλον. Για την άσκηση των δικαιωμάτων σου γράψε στο ${contact}. Μπορείς επίσης να υποβάλεις καταγγελία στην Αρχή Προστασίας Δεδομένων Προσωπικού Χαρακτήρα (www.dpa.gr).`,
          ],
        },
      ],
    },
  },
  en: {
    back: "Back",
    close: "Close",
    terms: {
      title: "Terms of use",
      updated: "Version 1 · 20 December 2026",
      sections: [
        {
          title: "The service",
          body: [
            `Tradio is a free service for organising collections and exchanging stickers. It is operated by ${controller}. Contact us at ${contact}.`,
            "Tradio is independent of publishers, teams and competition organisers. Their names identify the albums. Checklists may contain errors.",
          ],
        },
        {
          title: "Accounts and conduct",
          body: [
            "We allow one account per person. Members are responsible for keeping their passwords private. Impersonation, offensive usernames, threats, harassment, fraud, spam and sharing other people’s personal information are prohibited.",
          ],
        },
        {
          title: "Swaps",
          body: [
            "Collectors agree on swaps directly. Sales are prohibited. Tradio handles no payments and does not inspect stickers. Collectors arrange their own meetings and handovers. We recommend busy public places for safety.",
            "Offers expire after 24 hours. Acceptance reserves the agreed copies. Once accepted, a swap can be cancelled at the collectors’ request only if both ask.",
            "Each collector confirms receipt after receiving the stickers. Both confirmations complete the swap and update both collections. Otherwise the swap completes automatically ten days after acceptance. An open report pauses automatic completion.",
          ],
        },
        {
          title: "Ratings and reports",
          body: [
            "Ratings must reflect the actual experience. Automatic completion gives each side five stars. Each collector has 30 days from completion to submit a rating or replace the automatic rating.",
            "Members can block another collector or report a message or swap at any time. Moderators review reports and may hide messages, cancel or complete disputed swaps and suspend accounts for breaches of these terms.",
          ],
        },
        {
          title: "Account deletion and changes",
          body: [
            "Members can delete their accounts in Settings once open swaps and reports are resolved. Tradio is a pilot and may change or become unavailable. Continued trading after a change to the terms requires acceptance of the new version.",
            "Greek law applies. Tradio’s liability for meetings between collectors is limited to the extent permitted by law. Consumers retain their statutory rights.",
          ],
        },
      ],
    },
    privacy: {
      title: "Privacy notice",
      updated: "20 December 2026",
      sections: [
        {
          title: "Who handles your data",
          body: [
            `The data controller for Tradio is ${controller}. For privacy questions or requests, contact ${contact}.`,
          ],
        },
        {
          title: "Account and collection",
          body: [
            "To provide the service under our agreement with you, we keep your email, registration and verification dates, username, avatar, language and accepted terms version. For automatic sign-in after registration, your browser stores the new account ID and the time of the latest confirmation email. They are used only for 24 hours after that email and removed on confirmation in that browser or when you clear site data. Our sign-in and database provider stores a hash of your password.",
            "When you sign in with Google, Google learns that you signed in and sends our sign-in provider your email, account ID, name and profile picture link. We use the first two to sign you in. Your Google name and picture stay off your Tradio profile. You can revoke access in your Google account.",
            "To sync your collection and manage swaps, we keep quantities and preferences per album, offers, reservations, confirmations, cancellations and ratings. Communication features use follows, conversations, blocks and notifications, including read status.",
          ],
        },
        {
          title: "What others see",
          body: [
            "Visitors can see which stickers are available without seeing names or areas. Members see your username, avatar, spares and gaps per album, rating summary and whether your email is verified. Suggestions use your saved spares and missing stickers together, whichever list you edited last. Your email address stays private. Your swap partner sees the details of your swap.",
            "The Tradio owner can search for your username in the admin dashboard and see your registration date, most recent day of activity within the last 30 days counts of singles, extras and unreserved extras in total and per album, the number of your trades and your account email, to give support and protect the community.",
            "With your consent we store and display your chosen country or city and estimate distance. We do not use GPS. You can remove your area in Profile. We record when you give or withdraw consent.",
          ],
        },
        {
          title: "Contact and safety",
          body: [
            "To respond to requests we keep the visitor’s email or member ID, subject, message, any attachments and suggested album details. The operator can access these records and the request history.",
            "We have a legitimate interest in answering enquiries and protecting the community from abuse. We keep request times and IDs to limit repeated actions. Moderators review reports and copies of reported messages. Database administrators can access conversations.",
          ],
        },
        {
          title: "AI Collector Assistant",
          body: [
            "When you use the assistant, Supabase processes your message and selected album. Unless a message is a plain list of duplicates or missing stickers, the message, up to ten earlier messages of the conversation (with the assistant's answers about your stickers), the language, catalogue details, the albums you follow and the totals of your collection in that album are sent to Cloudflare Workers AI. Your trades and the names of other collectors that the assistant shows you are not included. The app does not store the conversation. A pseudonymous usage counter applies the daily limit. The assistant reads catalogue information and proposes list changes, which are saved only if you confirm them.",
          ],
        },
        {
          title: "Cookies and trackers",
          body: [
            "The app stores your session, language, settings and cookie choice locally. With “Necessary only”, Google sign-in redirects you to Google when you choose it.",
            "With your consent we load Google’s embedded button. Google receives connection details such as your IP address and browser information. It may use cookies such as g_state to manage sign-in state or show your account on the button. We remember your choice for six months. You can change it in “Cookie settings”.",
            "Tradio uses no advertising trackers. To improve speed and see which pages are visited, Cloudflare records page, country, device type and load times anonymously, with no cookies and without storing your IP address. To improve the service we count daily, weekly and monthly active members. For each account the server records the days on which you edit a collection, act on a swap or send a message. We rely on our legitimate interest in running the service.",
          ],
        },
        {
          title: "Providers and retention",
          body: [
            `Cloudflare hosts the website and counts visits anonymously (Web Analytics, with no cookies and no user profiles). Supabase provides sign-in, the database in Frankfurt and live updates. Resend sends account emails from its EU region. Contact ${contact} for information about any transfers outside the EEA and related safeguards.`,
            "When you watch a sticker, we keep the album, sticker code and dates you started watching and were alerted. We compare the country of your chosen area with the countries of collectors with free spares. We remove the watch when you stop watching, no longer need the sticker, or deactivate or delete your account.",
            "If you opt in on a device, we store its push endpoint, encryption keys, language and delivery dates. Your browser’s push service receives encrypted notifications about trades and available stickers. We remove the subscription when you disable it, sign out on that device, deactivate or delete your account, or the service reports it as gone. If you sign out with notifications on, the device remembers your choice and restores them when you sign back in to the same account. Delivery records are removed with the subscription or notification.",
            "We delete swap command IDs after 7 days, activity dates after 30 days and notifications after 90 days. We delete messages after 90 days unless the pair has an open swap or report. We keep anonymous daily totals.",
            "Account deletion removes your email, profile, area, collection, follows, blocks, conversations, support requests linked to your account and activity dates. Completed swaps, ratings and reports remain under “Deleted collector”. These records and messages from the public contact form have no automatic deletion date.",
          ],
        },
        {
          title: "Your rights",
          body: [
            `You may request access, correction, erasure, restriction or portability where applicable, object to processing based on legitimate interest and withdraw consent at any time for future processing. To exercise your rights, email ${contact}. You may also complain to the Hellenic Data Protection Authority (www.dpa.gr).`,
          ],
        },
      ],
    },
  },
};

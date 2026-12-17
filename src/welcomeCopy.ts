import type { Language } from "./copy";

const en = {
  albumsTitle: "Albums on Tradio",
  stickers: (n: number) => `${n} stickers`,
  soon: "Coming soon",
  howTitle: "How it works",
  steps: [
    {
      title: "Open your album",
      text: "Every section with its progress. Tap a sticker to add it, tap again for a spare.",
      alt: "The album screen: sections with progress bars and the Mexico stickers, owned and missing.",
    },
    {
      title: "Add a whole pack",
      text: "Type the numbers as printed, ranges included, and check the preview before you save.",
      alt: "The new pack screen with typed codes and a preview of new stickers and spares.",
    },
    {
      title: "Swap your spares",
      text: "See what you have, what you miss and your spares, then find collectors who need them.",
      alt: "The home screen with the active album, its progress and counts of owned, missing and spare stickers.",
    },
  ],
  phoneAlt: "The Tradio album screen on a phone.",
};

const el: typeof en = {
  albumsTitle: "Άλμπουμ στο Tradio",
  stickers: (n) => `${n} αυτοκόλλητα`,
  soon: "Σύντομα",
  howTitle: "Πώς λειτουργεί",
  steps: [
    {
      title: "Άνοιξε το άλμπουμ σου",
      text: "Κάθε ενότητα με την πρόοδό της. Πάτα ένα αυτοκόλλητο για να το προσθέσεις, ξανά για διπλό.",
      alt: "Η οθόνη του άλμπουμ: ενότητες με μπάρες προόδου και τα αυτοκόλλητα του Μεξικού, όσα έχεις και όσα λείπουν.",
    },
    {
      title: "Πέρασε όλο το πακετάκι",
      text: "Γράψε τους αριθμούς όπως είναι τυπωμένοι, και με εύρος, και δες την προεπισκόπηση πριν αποθηκεύσεις.",
      alt: "Η οθόνη νέου πακέτου με κωδικούς και προεπισκόπηση των νέων αυτοκόλλητων και των διπλών.",
    },
    {
      title: "Αντάλλαξε τα διπλά",
      text: "Δες τι έχεις, τι σου λείπει και τα διπλά σου, και βρες συλλέκτες που τα χρειάζονται.",
      alt: "Η αρχική οθόνη με το ενεργό άλμπουμ, την πρόοδό του και πόσα έχεις, πόσα λείπουν και πόσα διπλά.",
    },
  ],
  phoneAlt: "Η οθόνη του άλμπουμ του Tradio σε κινητό.",
};

export const welcomeCopy: Record<Language, typeof en> = { en, el };

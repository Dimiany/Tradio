import type { Language } from "./copy";

/** The static pages scripts/seo.mjs publishes, as the home page links to them. */
export const guideLinks = [
  {
    slug: "swap-duplicates-missing",
    el: "Ανταλλαγή διπλών και ελλείψεων",
    en: "Swapping duplicates and missing stickers",
  },
  {
    slug: "euroleague-extra-stickers",
    el: "Euroleague Extra: Rare S και Super-Rare SR",
    en: "Euroleague Extra: Rare S and Super-Rare SR",
  },
  {
    slug: "complete-sticker-album",
    el: "Πώς ολοκληρώνεις ένα άλμπουμ",
    en: "How to complete an album",
  },
] as const;

export const publicLinksCopy = {
  el: {
    title: "Άλμπουμ και οδηγοί",
    list: "Λίστα {title}",
    about: "Τι είναι το Tradio",
  },
  en: {
    title: "Albums and guides",
    list: "{title} checklist",
    about: "What is Tradio",
  },
} as const;

export const publicPath = (lang: Language, path: string) =>
  (lang === "en" ? "/en/" : "/") + path;

import type { Language } from "./copy";
import type { LegalDoc } from "./legalCopy";
export const legalPhrases: Record<Language, [string, LegalDoc][]> = {
  en: [
    ["terms of use", "terms"],
    ["privacy notice", "privacy"],
  ],
  el: [
    ["όρους χρήσης", "terms"],
    ["πολιτική απορρήτου", "privacy"],
  ],
};
export const languageName = { el: "Ελληνικά", en: "English" };

/**
 * Usernames are written in Latin script (owner, 23 Dec 2026): Greek letters,
 * with or without accents, are refused before the name is sent.
 */
export const hasGreek = (value: string) =>
  /[\u0370-\u03ff\u1f00-\u1fff]/.test(value);

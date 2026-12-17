// Password rules shared by sign-up and password change. Supabase Auth enforces
// the minimum length 8 and "letters_digits" (one ASCII letter and one digit).
// The symbol is required by the app only: Auth offers no rule with symbols but
// without uppercase. Character classes are ASCII, so Greek letters do not count.
export const minimumLength = 8;

export function passwordChecks(password: string) {
  return {
    length: password.length >= minimumLength,
    letter: /[A-Za-z]/.test(password),
    digit: /[0-9]/.test(password),
    symbol: /[!-/:-@[-`{-~]/.test(password),
  };
}

export function passwordOk(password: string) {
  const c = passwordChecks(password);
  return c.length && c.letter && c.digit && c.symbol;
}

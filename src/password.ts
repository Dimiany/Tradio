// Password rules shared by sign-up and password change. They mirror the
// Supabase Auth settings (minimum length 8, lower_upper_letters_digits), whose
// character classes are ASCII only, so Greek letters do not count.
export const minimumLength = 8;

export function passwordChecks(password: string) {
  return {
    length: password.length >= minimumLength,
    lower: /[a-z]/.test(password),
    upper: /[A-Z]/.test(password),
    digit: /[0-9]/.test(password),
    // Recommended, not required.
    symbol: /[^A-Za-z0-9\s]/.test(password),
  };
}

export function passwordOk(password: string) {
  const c = passwordChecks(password);
  return c.length && c.lower && c.upper && c.digit;
}

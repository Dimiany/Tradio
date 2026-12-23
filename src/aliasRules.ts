/**
 * Usernames (owner, 23 Dec 2026) use Latin letters, digits, dot, hyphen and
 * underscore: no spaces and no other script, so two names cannot look alike.
 * private.check_alias enforces the same set.
 */
export const hasRefusedCharacter = (value: string) =>
  /[^A-Za-z0-9._\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u024f-]/.test(value);

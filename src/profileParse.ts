import type { Language } from "./copy";
import { isArea, type Area } from "./areas";
export type CloudProfile = {
  alias: string | null;
  language: Language;
  area: Area;
  avatar: string | null;
  termsAccepted: boolean;
  emailVerified: boolean;
};
export function parseProfile(data: unknown): CloudProfile {
  if (
    !data ||
    typeof data !== "object" ||
    !("alias" in data) ||
    !("language" in data) ||
    !("area" in data) ||
    !("avatar" in data) ||
    !("termsAccepted" in data) ||
    typeof data.termsAccepted !== "boolean" ||
    !("emailVerified" in data) ||
    typeof data.emailVerified !== "boolean" ||
    (data.alias !== null && typeof data.alias !== "string") ||
    (data.language !== "el" && data.language !== "en") ||
    (data.area !== null && !isArea(data.area)) ||
    (data.avatar !== null &&
      (typeof data.avatar !== "string" ||
        !/^a(0[1-9]|1[0-2])$/.test(data.avatar)))
  )
    throw Error("Invalid profile");
  return {
    alias: data.alias,
    language: data.language,
    area: data.area,
    avatar: data.avatar ?? null,
    termsAccepted: data.termsAccepted === true,
    emailVerified: data.emailVerified === true,
  };
}

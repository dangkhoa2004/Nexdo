import { isValid, parseISO } from "date-fns";

/** The person using this copy of Nexdo. Asked for once, on first launch. */
export interface UserProfile {
  name: string;
  /** Local calendar date "YYYY-MM-DD". */
  birthDate: string;
}

export const APP_NAME = "Nexdo";
export const MAX_PROFILE_NAME = 60;
export const MIN_BIRTH_YEAR = 1900;

export type ProfileField = "name" | "birthDate";

export class ProfileValidationError extends Error {
  constructor(readonly issues: Partial<Record<ProfileField, string>>) {
    super(Object.values(issues).join(" "));
    this.name = "ProfileValidationError";
  }
}

/**
 * Trims the name and checks the birth date is a real calendar date between 1900 and today.
 * `today` is the local "YYYY-MM-DD" date.
 */
export function validateProfile(input: UserProfile, today: string): UserProfile {
  const issues: Partial<Record<ProfileField, string>> = {};
  const name = input.name.replace(/\s+/g, " ").trim();
  if (name.length === 0) issues.name = "Enter your name.";
  else if (name.length > MAX_PROFILE_NAME) {
    issues.name = `Names must be ${String(MAX_PROFILE_NAME)} characters or fewer.`;
  }

  const birthDate = input.birthDate;
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(birthDate) ? parseISO(birthDate) : null;
  // parseISO accepts 2026-02-30 by rolling over, so compare the round trip.
  const real =
    parsed !== null &&
    isValid(parsed) &&
    `${String(parsed.getFullYear()).padStart(4, "0")}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}` ===
      birthDate;
  if (!real) issues.birthDate = "Choose a valid date of birth.";
  else if (birthDate > today) issues.birthDate = "Your date of birth cannot be in the future.";
  else if (Number(birthDate.slice(0, 4)) < MIN_BIRTH_YEAR) {
    issues.birthDate = `Choose a year from ${String(MIN_BIRTH_YEAR)} onwards.`;
  }

  if (Object.keys(issues).length > 0) throw new ProfileValidationError(issues);
  return { name, birthDate };
}

/** Window and title bar text: "Nexdo | <name>", or just "Nexdo" before the profile exists. */
export function windowTitle(profile: UserProfile | null): string {
  return profile ? `${APP_NAME} | ${profile.name}` : APP_NAME;
}

// Words for the account pages' errors, shared by the server actions (lib/auth-actions.ts) and the
// login page, which also shows errors that arrive in its URL from /api/auth/callback.

/** The fields each form can mark in red, in the order they appear (the first one takes the focus). */
export type AuthField = "societyId" | "firstName" | "lastName" | "email" | "password" | "agree";

export type AuthFormState = {
  /** A reason under each field that failed */
  errors: Partial<Record<AuthField, string>>;
  /** One line about the whole form, under its button */
  formError?: string;
};

export const emptyAuthState: AuthFormState = { errors: {} };

/** Shown when this copy of Orchid has no Supabase project (demo mode). */
export const notConnected = "This copy of Orchid isn’t connected to its database, so accounts don’t work here.";

/**
 * Supabase's auth errors in plain words. Text that arrives in a URL (?error=…) is never shown
 * as it came: anything not recognised gets the caller's fallback, so a crafted link can't put its
 * own message on the page.
 */
export function friendlyAuthError(message: string, fallback: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "That email and password don’t match an account. Check both, or reset your password.";
  if (m.includes("email not confirmed")) return "Confirm your email first: the link is in the email we sent when you joined.";
  if (m.includes("authentication failed")) return "That email link didn’t work. It may have expired: ask for a new one, or log in.";
  if (m.includes("rate limit")) return "Too many tries in a row. Wait a minute, then try again.";
  if (m.includes("captcha")) return "The check that you’re a person didn’t finish. Wait for it to tick, then try again.";
  // The database refuses sign-ups from emails outside .ac.uk and @theukssc.co.uk (migration 0011)
  if (m.includes("database error saving new user")) return "Use your university email address, ending .ac.uk.";
  return fallback;
}

/** The version of the privacy notice and terms people agree to when they join. Change it when either changes. */
export const PRIVACY_VERSION = "2026-12-06";

/** Who can join: university emails (ending .ac.uk) and UKSSC addresses. The database checks too. */
export function emailCanJoin(email: string): boolean {
  // One @, then a domain ending .ac.uk or exactly theukssc.co.uk (the same rule as migration 0011)
  return /^[^@\s]+@([a-z0-9-]+\.)+ac\.uk$/i.test(email) || /^[^@\s]+@theukssc\.co\.uk$/i.test(email);
}

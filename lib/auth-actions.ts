"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase-server";
import { PRIVACY_VERSION, emailCanJoin, friendlyAuthError, notConnected, type AuthFormState } from "@/lib/auth-copy";
import { siteUrl } from "@/lib/site-metadata";

// The account forms' server actions. Each checks its fields first and returns a reason for each
// one that fails (shown under the field); a failure from Supabase about the whole form comes back
// as formError (one line under the button). Nothing typed is sent back: the forms keep their own
// values, so a failed try leaves everything as it was. Passwords never leave this file.

const connected = () => Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const text = (formData: FormData, key: string) => String(formData.get(key) ?? "").trim();
const looksLikeEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
/** The bot check's answer (components/marketing/turnstile.tsx). Supabase checks it with Cloudflare. */
const captchaOf = (formData: FormData) => text(formData, "cf-turnstile-response") || undefined;

/** This site's address, for links in emails: the request's own origin if it's a real one. */
async function originOf(): Promise<string> {
  const origin = (await headers()).get("origin");
  return origin && /^https?:\/\/[^/]+$/.test(origin) ? origin : siteUrl;
}

function checkEmail(email: string, empty: string): string | undefined {
  if (!email) return empty;
  if (!looksLikeEmail(email)) return "Write a full email address, with an @ and a domain.";
  return undefined;
}

export async function loginAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = text(formData, "email");
  const password = String(formData.get("password") ?? "");

  const errors: AuthFormState["errors"] = {};
  const emailError = checkEmail(email, "Write the email you joined with.");
  if (emailError) errors.email = emailError;
  if (!password) errors.password = "Write your password.";
  if (Object.keys(errors).length) return { errors };
  if (!connected()) return { errors: {}, formError: notConnected };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password, options: { captchaToken: captchaOf(formData) } });
  if (error) return { errors: {}, formError: friendlyAuthError(error.message, "That didn’t work. Check your email and password, then try again.") };

  redirect("/dashboard");
}

export async function registerAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const firstName = text(formData, "firstName");
  const lastName = text(formData, "lastName");
  const email = text(formData, "email");
  const password = String(formData.get("password") ?? "");
  const societyId = text(formData, "societyId");
  const agreed = formData.get("agree") === "yes";

  const errors: AuthFormState["errors"] = {};
  if (!firstName) errors.firstName = "Write your first name.";
  if (!lastName) errors.lastName = "Write your last name.";
  const emailError = checkEmail(email, "Write your university email address.");
  if (emailError) errors.email = emailError;
  else if (!emailCanJoin(email)) errors.email = "Use your university email address, ending .ac.uk. Orchid is open to UK university students for now.";
  if (password.length < 8) errors.password = "Use at least 8 characters.";
  if (!agreed) errors.agree = "Tick this to join. Orchid is for people aged 16 and over.";
  if (Object.keys(errors).length) return { errors };
  if (!connected()) return { errors: {}, formError: notConnected };

  // The society goes in the new account's metadata; the signup trigger
  // (supabase/migrations/0008) turns it into a membership, as the society page's Join button does.
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // "name" is what the signup trigger (0008) puts on the profile
      data: {
        name: `${firstName} ${lastName}`,
        first_name: firstName,
        last_name: lastName,
        society_id: societyId || undefined,
        // A record that they confirmed they're 16 or over and were shown this privacy notice
        privacy_version: PRIVACY_VERSION,
        agreed_at: new Date().toISOString(),
      },
      captchaToken: captchaOf(formData),
      emailRedirectTo: `${await originOf()}/api/auth/callback?next=/dashboard`,
    }
  });

  if (error) {
    const m = error.message.toLowerCase();
    if (m.includes("already registered")) return { errors: { email: "There’s already an account with this email. Log in instead, or reset your password." } };
    if (m.includes("password")) return { errors: { password: "Use a longer password: at least 8 characters." } };
    return { errors: {}, formError: friendlyAuthError(error.message, "That didn’t work. Check your name, email and password, then try again.") };
  }

  // An email that already has an account gets a pretend success from Supabase (so strangers can't
  // test which emails are registered): a user with no identities, and the old password kept.
  // The person themselves needs to know, or they'll try to log in with the new password.
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    return { errors: { email: "There’s already an account with this email. Log in instead, or reset your password." } };
  }

  redirect("/login?registered=true");
}

export async function forgotPasswordAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = text(formData, "email");
  const emailError = checkEmail(email, "Write the email you joined with.");
  if (emailError) return { errors: { email: emailError } };
  if (!connected()) return { errors: {}, formError: notConnected };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await originOf()}/api/auth/callback?next=/reset-password`,
    captchaToken: captchaOf(formData),
  });
  // A failed bot check or too many tries is worth saying; anything else shows the sent state, so
  // the page never reveals whether an email has an account
  if (error && /captcha|rate limit/i.test(error.message)) return { errors: {}, formError: friendlyAuthError(error.message, "") };

  // Always the sent state, whether or not the email has an account (no email enumeration)
  redirect("/forgot-password?sent=true");
}

// ── Email links ─────────────────────────────────────────────────────────────────────────────
// The links in Orchid's emails open /auth/confirm, a page with one button. Pressing it sends the
// link's one-time token here, which signs the person in. University mail systems (Microsoft
// "Safe Links") open every link in an email to scan it; with a plain link that scan would use up
// the token before the person clicks. Scanners don't press buttons. It also works when the link
// is opened on a different device from the one the account was made on.

const EMAIL_LINK_TYPES = ["email", "signup", "recovery", "email_change", "invite", "magiclink"] as const;
type EmailLinkType = (typeof EMAIL_LINK_TYPES)[number];

export async function confirmEmailLinkAction(formData: FormData): Promise<void> {
  const tokenHash = text(formData, "token_hash");
  const type = text(formData, "type") as EmailLinkType;
  if (!tokenHash || !EMAIL_LINK_TYPES.includes(type) || !connected()) redirect("/login?error=authentication%20failed");

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
  if (error) redirect("/login?error=authentication%20failed");

  redirect(type === "recovery" ? "/reset-password" : "/dashboard");
}

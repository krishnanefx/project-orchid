"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { AuthShell, AuthField, AuthStatus, authPhotos } from "@/components/marketing/auth-shell";

// Opened from the reset link in the email (which signs the person in), or from Settings, so it
// only has to set the new password on the signed-in account. Supabase's "Secure password change"
// asks for proof it's really them if they logged in more than a day ago: it emails a 6-digit
// code, which is typed in here and sent with the new password.
export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  // Errors under their fields, checked on submit; the first field that fails takes the focus
  const [fieldErrors, setFieldErrors] = useState<{ password?: string; confirm?: string; code?: string }>({});
  // Set once Supabase has emailed a reauthentication code
  const [needCode, setNeedCode] = useState(false);
  const [code, setCode] = useState("");
  const [codeNote, setCodeNote] = useState("");
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const hasSupabaseBrowserConfig = Boolean(supabaseUrl && supabaseKey);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errors: { password?: string; confirm?: string; code?: string } = {};
    if (password.length < 8) errors.password = "Use at least 8 characters.";
    else if (password !== confirm) errors.confirm = "This doesn’t match the new password. Type the same one again.";
    else if (needCode && !/^\d{6}$/.test(code.trim())) errors.code = "Type the 6-digit code from the email.";
    setFieldErrors(errors);
    if (errors.password || errors.confirm || errors.code) {
      setStatus("idle");
      if (errors.code) document.getElementById("code")?.focus();
      else (errors.password ? passwordRef : confirmRef).current?.focus();
      return;
    }
    if (!supabaseUrl || !supabaseKey) {
      setErrorMsg("Password reset isn’t available here. Email enquiries@theukssc.co.uk for help.");
      setStatus("error");
      return;
    }

    setStatus("loading");
    setErrorMsg("");
    const supabase = createBrowserClient(supabaseUrl, supabaseKey);
    const { error } = await supabase.auth.updateUser(needCode ? { password, nonce: code.trim() } : { password });

    // Logged in a while ago: Supabase wants a code from their email before changing the password
    if (error && (error.code === "reauthentication_needed" || error.code === "reauth_nonce_missing")) {
      const sent = await supabase.auth.reauthenticate();
      if (sent.error) {
        setErrorMsg("We couldn’t send you a confirmation code. Wait a minute, then try again.");
        setStatus("error");
        return;
      }
      setNeedCode(true);
      setCodeNote("To check it’s you, we’ve emailed you a 6-digit code. Type it below, then save again.");
      setStatus("idle");
      setTimeout(() => document.getElementById("code")?.focus(), 0);
      return;
    }
    if (error && error.code === "reauthentication_not_valid") {
      setFieldErrors({ code: "That code didn’t work. Check it, or ask for a new one." });
      setStatus("idle");
      document.getElementById("code")?.focus();
      return;
    }

    if (error) {
      // No session: the page was opened directly, or the email link had expired
      setErrorMsg(/session/i.test(error.message)
        ? "Your link has expired, or you’re not logged in. Ask for a new reset link, or log in and change your password from Settings."
        : error.message);
      setStatus("error");
    } else {
      setStatus("success");
    }
  }

  async function resendCode() {
    if (!supabaseUrl || !supabaseKey) return;
    const { error } = await createBrowserClient(supabaseUrl, supabaseKey).auth.reauthenticate();
    setCodeNote(error ? "We couldn’t send a new code. Wait a minute, then try again." : "We’ve emailed you a new code. The old one no longer works.");
  }

  if (status === "success") {
    return (
      <AuthShell title="Password changed" intro="You’re logged in with your new password." photo={authPhotos.welcome}>
        <Link href="/dashboard" className="o-button o-button--solid w-full">See your dashboard</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Set a new password" photo={authPhotos.welcome}>
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <AuthField
          id="password"
          name="password"
          label="New password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          hint="At least 8 characters."
          error={fieldErrors.password}
          ref={passwordRef}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <AuthField
          id="confirm"
          name="confirm"
          label="New password, again"
          type="password"
          autoComplete="new-password"
          minLength={8}
          error={fieldErrors.confirm}
          ref={confirmRef}
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        {needCode && (
          <AuthField
            id="code"
            name="code"
            label="Code from your email"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            hint={codeNote}
            error={fieldErrors.code}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            after={
              <button type="button" onClick={resendCode} className="mt-2 inline-flex min-h-11 items-center text-[0.875rem] font-medium text-primary">
                <span className="o-link o-link--on">Email me a new code</span>
              </button>
            }
          />
        )}
        <div>
          <button type="submit" disabled={status === "loading" || !hasSupabaseBrowserConfig} className="o-button o-button--solid w-full disabled:opacity-60">
            {status === "loading" ? "Saving…" : "Save the new password"}
          </button>
          {!hasSupabaseBrowserConfig ? (
            <AuthStatus>Password reset doesn’t work in this copy of Orchid, because it isn’t connected to its database.</AuthStatus>
          ) : (
            status === "error" && errorMsg && <AuthStatus>{errorMsg}</AuthStatus>
          )}
        </div>
      </form>

      <p className="mt-8">
        <Link href="/login" className="inline-flex min-h-11 items-center font-medium text-primary">
          <span className="o-link o-link--on">Back to log in</span>
        </Link>
      </p>
    </AuthShell>
  );
}

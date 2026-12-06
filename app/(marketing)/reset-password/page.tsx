"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { AuthShell, AuthField, AuthStatus, authPhotos } from "@/components/marketing/auth-shell";

// Opened from the reset link in the email (via /api/auth/callback, which signs the person in),
// so it only has to set the new password on the signed-in account.
export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  // Errors under their fields, checked on submit; the first field that fails takes the focus
  const [fieldErrors, setFieldErrors] = useState<{ password?: string; confirm?: string }>({});
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const hasSupabaseBrowserConfig = Boolean(supabaseUrl && supabaseKey);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errors: { password?: string; confirm?: string } = {};
    if (password.length < 8) errors.password = "Use at least 8 characters.";
    else if (password !== confirm) errors.confirm = "This doesn’t match the new password. Type the same one again.";
    setFieldErrors(errors);
    if (errors.password || errors.confirm) {
      setStatus("idle");
      (errors.password ? passwordRef : confirmRef).current?.focus();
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
    const { error } = await supabase.auth.updateUser({ password });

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

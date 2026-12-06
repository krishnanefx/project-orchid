"use client";

import Link from "next/link";
import type { Route } from "next";
import { startTransition, useActionState, useEffect, type FormEvent } from "react";
import { forgotPasswordAction, loginAction, registerAction } from "@/lib/auth-actions";
import { emptyAuthState, type AuthField as FieldName, type AuthFormState } from "@/lib/auth-copy";
import { AuthField, AuthSelect, AuthStatus } from "@/components/marketing/auth-shell";
import { Turnstile } from "@/components/marketing/turnstile";

// The Log in, Join and Forgot password forms. Checked on submit (never while typing), each failed
// field gets its reason under it and the first one takes the focus; the button says what it's
// doing while it waits; and a failed try keeps everything typed. That last part works because the
// form is sent through a transition rather than the browser's own submit, so React never resets
// it. Without script the form still posts to the same server action.

type Action = (prev: AuthFormState, formData: FormData) => Promise<AuthFormState>;

function useAuthForm(action: Action, order: FieldName[]) {
  const [state, dispatch, pending] = useActionState(action, emptyAuthState);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    const data = new FormData(e.currentTarget);
    startTransition(() => dispatch(data));
  };

  useEffect(() => {
    const first = order.find((f) => state.errors[f]);
    if (first) document.getElementById(first)?.focus();
  }, [state, order]);

  return { state, dispatch, pending, onSubmit };
}

/** The one line under the button: how many fields to fix, or what went wrong with the whole form. */
function StatusLine({ state, initialError }: { state: AuthFormState; initialError?: string }) {
  const count = Object.keys(state.errors).length;
  if (count) return <AuthStatus>{count === 1 ? "One thing to fix, marked in red above." : `${count} things to fix, marked in red above.`}</AuthStatus>;
  const message = state === emptyAuthState ? initialError : state.formError;
  return message ? <AuthStatus>{message}</AuthStatus> : null;
}

const loginOrder: FieldName[] = ["email", "password"];

export function LoginForm({ initialError }: { initialError?: string }) {
  const { state, dispatch, pending, onSubmit } = useAuthForm(loginAction, loginOrder);
  return (
    <form action={dispatch} onSubmit={onSubmit} noValidate className="space-y-5">
      <AuthField id="email" name="email" label="Email" type="email" autoComplete="email" error={state.errors.email} />
      <AuthField
        id="password"
        name="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        error={state.errors.password}
        after={
          <p className="mt-2">
            <Link href="/forgot-password" className="inline-flex min-h-11 items-center text-[0.875rem] font-medium text-primary">
              <span className="o-link o-link--on">Forgot your password?</span>
            </Link>
          </p>
        }
      />
      <Turnstile resetKey={state} />
      <div>
        <button type="submit" disabled={pending} className="o-button o-button--solid w-full disabled:opacity-70">
          {pending ? "Logging in…" : "Log in"}
        </button>
        <StatusLine state={state} initialError={initialError} />
      </div>
    </form>
  );
}

const registerOrder: FieldName[] = ["societyId", "firstName", "lastName", "email", "password", "agree"];

export function RegisterForm({ societies, invitedId }: { societies: { id: string; name: string }[]; invitedId?: string }) {
  const { state, dispatch, pending, onSubmit } = useAuthForm(registerAction, registerOrder);
  const invited = invitedId ? societies.find((s) => s.id === invitedId) : undefined;
  return (
    <form action={dispatch} onSubmit={onSubmit} noValidate className="space-y-5">
      {societies.length > 0 ? (
        <AuthSelect id="societyId" name="societyId" label="Your SingSoc" hint="You can switch later from any society’s page." defaultValue={invited?.id ?? ""}>
          <option value="">I’ll choose later</option>
          {societies.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </AuthSelect>
      ) : (
        invitedId && <input type="hidden" name="societyId" value={invitedId} />
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <AuthField id="firstName" name="firstName" label="First name" type="text" autoComplete="given-name" error={state.errors.firstName} />
        <AuthField id="lastName" name="lastName" label="Last name" type="text" autoComplete="family-name" error={state.errors.lastName} />
      </div>
      <AuthField id="email" name="email" label="University email" type="email" autoComplete="email" hint="The one ending .ac.uk." error={state.errors.email} />
      <AuthField id="password" name="password" label="Password" type="password" autoComplete="new-password" hint="At least 8 characters." error={state.errors.password} />
      <AgreeBox error={state.errors.agree} />
      <Turnstile resetKey={state} />
      <div>
        <button type="submit" disabled={pending} className="o-button o-button--solid w-full disabled:opacity-70">
          {pending ? "Joining…" : "Join Orchid"}
        </button>
        <StatusLine state={state} />
      </div>
    </form>
  );
}

const forgotOrder: FieldName[] = ["email"];

export function ForgotPasswordForm() {
  const { state, dispatch, pending, onSubmit } = useAuthForm(forgotPasswordAction, forgotOrder);
  return (
    <form action={dispatch} onSubmit={onSubmit} noValidate className="space-y-5">
      <AuthField id="email" name="email" label="Email" type="email" autoComplete="email" error={state.errors.email} />
      <Turnstile resetKey={state} />
      <div>
        <button type="submit" disabled={pending} className="o-button o-button--solid w-full disabled:opacity-70">
          {pending ? "Sending…" : "Send the reset link"}
        </button>
        <StatusLine state={state} />
      </div>
    </form>
  );
}

/** "I'm 16 or over, I agree to the terms, and I've read the privacy notice." Both open in a new tab, so what's typed stays. */
function AgreeBox({ error }: { error?: string }) {
  return (
    <div>
      <div className="flex items-start gap-3">
        <input
          id="agree"
          name="agree"
          type="checkbox"
          value="yes"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "agree-error" : undefined}
          className="mt-0.5 h-6 w-6 shrink-0 accent-primary"
        />
        <label htmlFor="agree" className="text-[0.9375rem] leading-6">
          I’m 16 or over, I agree to the{" "}
          <Link href={"/terms" as Route} target="_blank" rel="noopener" className="font-medium text-primary">
            <span className="o-link o-link--on">terms and forum rules</span>
          </Link>
          , and I’ve read the{" "}
          <Link href={"/privacy" as Route} target="_blank" rel="noopener" className="font-medium text-primary">
            <span className="o-link o-link--on">privacy notice</span>
          </Link>
          .
        </label>
      </div>
      {error ? <p id="agree-error" className="mt-1.5 text-[0.875rem] font-medium text-error">{error}</p> : null}
    </div>
  );
}

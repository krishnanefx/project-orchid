import Link from "next/link";
import { pageMetadata } from "@/lib/site-metadata";
import { friendlyAuthError } from "@/lib/auth-copy";
import { AuthShell, authPhotos } from "@/components/marketing/auth-shell";
import { LoginForm } from "@/components/marketing/auth-forms";

export const metadata = pageMetadata({
  title: "Log in | Orchid",
  description: "Log in to Orchid to see your SingSoc’s events, your tickets and the forums.",
  path: "/login",
});

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; registered?: string }> }) {
  const { error, registered } = await searchParams;
  // ?error= comes from /api/auth/callback when an email link fails; it's matched, never shown as is
  const initialError = error ? friendlyAuthError(error, "That didn’t work. Try logging in again.") : undefined;
  return (
    <AuthShell
      title="Log in to Orchid"
      intro={registered === "true" ? "You’ve joined Orchid. Open the link in the email we just sent to confirm your account, then log in here." : undefined}
      photo={authPhotos.welcome}
    >
      <LoginForm initialError={initialError} />
      <p className="mt-8 text-on-surface-variant">
        New to Orchid?{" "}
        <Link href="/register" className="inline-flex min-h-11 items-center font-medium text-primary">
          <span className="o-link o-link--on">Join Orchid</span>
        </Link>
      </p>
    </AuthShell>
  );
}

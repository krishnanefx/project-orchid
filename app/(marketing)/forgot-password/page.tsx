import Link from "next/link";
import { pageMetadata } from "@/lib/site-metadata";
import { AuthShell, authPhotos } from "@/components/marketing/auth-shell";
import { ForgotPasswordForm } from "@/components/marketing/auth-forms";

type Props = { searchParams: Promise<{ sent?: string }> };

// The "check your email" screen only makes sense mid-reset, so it stays out of search results
export async function generateMetadata({ searchParams }: Props) {
  const { sent } = await searchParams;
  return pageMetadata({
    title: "Reset your password | Orchid",
    description: "Get a link to set a new password for your Orchid account.",
    path: "/forgot-password",
    noindex: sent === "true",
  });
}

export default async function ForgotPasswordPage({ searchParams }: Props) {
  const { sent } = await searchParams;

  if (sent === "true") {
    return (
      <AuthShell
        title="Check your email"
        intro="If there’s an account for that email, a reset link is on its way. It can take a few minutes, and sometimes lands in spam."
        photo={authPhotos.welcome}
      >
        <Link href="/login" className="o-button o-button--solid w-full">Log in</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Reset your password" intro="Enter your account’s email and we’ll send you a link to set a new one." photo={authPhotos.welcome}>
      <ForgotPasswordForm />
      <p className="mt-8">
        <Link href="/login" className="inline-flex min-h-11 items-center font-medium text-primary">
          <span className="o-link o-link--on">Back to log in</span>
        </Link>
      </p>
    </AuthShell>
  );
}

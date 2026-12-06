import Link from "next/link";
import { createClient } from "@/lib/supabase-server";
import { pageMetadata } from "@/lib/site-metadata";
import { AuthShell, authPhotos } from "@/components/marketing/auth-shell";
import { RegisterForm } from "@/components/marketing/auth-forms";

export const metadata = pageMetadata({
  title: "Join Orchid",
  description: "Pick your SingSoc and make an Orchid account: its events, your tickets and the forums. From the UKSSC.",
  path: "/register",
});

type SignupSociety = { id: string; name: string };

/**
 * The societies to pick from. Visitors aren't signed in, so this reads them through the
 * signup_societies() database function (id and name only). Empty when Supabase isn't set up
 * (demo mode) or the 0008 migration hasn't been applied; the form then hides the picker.
 */
async function getSignupSocieties(): Promise<SignupSociety[]> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return [];
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("signup_societies");
    if (error || !Array.isArray(data)) return [];
    return (data as SignupSociety[]).filter((s) => s && typeof s.id === "string" && typeof s.name === "string");
  } catch {
    return [];
  }
}

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ society?: string }> }) {
  const { society: invitedId } = await searchParams;
  const societies = await getSignupSocieties();
  const invited = invitedId ? societies.find((s) => s.id === invitedId) : undefined;

  return (
    <AuthShell
      title="Join Orchid"
      intro={
        invited ? <>You’ve been invited to join <span className="font-medium text-on-surface">{invited.name}</span>. It’s picked for you below. We’ll email you a link to confirm your account.</>
        : invitedId ? "You’ve been invited to join a society. Make your account to accept, and we’ll email you a link to confirm it."
        : "Orchid is for students at UK universities. Pick your SingSoc, join with your university email, and we’ll send you a link to confirm it."
      }
      photo={authPhotos.waving}
    >
      <RegisterForm societies={societies} invitedId={invitedId} />

      <p className="mt-8 text-on-surface-variant">
        Already have an account?{" "}
        <Link href="/login" className="inline-flex min-h-11 items-center font-medium text-primary">
          <span className="o-link o-link--on">Log in</span>
        </Link>
      </p>
    </AuthShell>
  );
}

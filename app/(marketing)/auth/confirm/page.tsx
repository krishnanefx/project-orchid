import Link from "next/link";
import { confirmEmailLinkAction } from "@/lib/auth-actions";
import { pageMetadata } from "@/lib/site-metadata";
import { AuthShell, authPhotos } from "@/components/marketing/auth-shell";

export const metadata = {
  ...pageMetadata({
    title: "Confirm | Orchid",
    description: "Confirm your Orchid account or reset your password.",
    path: "/auth/confirm",
  }),
  robots: { index: false, follow: false },
};

// Where the links in Orchid's emails land. Nothing happens until the button is pressed, so the
// link scanners in university mail systems can open the page without using up the one-time link
// (see confirmEmailLinkAction in lib/auth-actions.ts).
export default async function ConfirmPage({ searchParams }: { searchParams: Promise<{ token_hash?: string; type?: string }> }) {
  const { token_hash: tokenHash, type } = await searchParams;
  const recovery = type === "recovery";

  if (!tokenHash || !type) {
    return (
      <AuthShell title="That link isn’t complete" intro="Open the link from your email again, or log in." photo={authPhotos.welcome}>
        <Link href="/login" className="o-button o-button--solid w-full">Log in</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={recovery ? "Reset your password" : "Confirm your account"}
      intro={recovery ? "Press the button to choose a new password." : "Press the button to confirm your email and go to Orchid."}
      photo={authPhotos.welcome}
    >
      <form action={confirmEmailLinkAction}>
        <input type="hidden" name="token_hash" value={tokenHash} />
        <input type="hidden" name="type" value={type} />
        <button type="submit" className="o-button o-button--solid w-full">
          {recovery ? "Choose a new password" : "Confirm my account"}
        </button>
      </form>
    </AuthShell>
  );
}

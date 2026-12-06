import type { ReactNode } from "react";
import { pageMetadata } from "@/lib/site-metadata";

// The reset page runs in the browser and can't export metadata itself, so it lives here.
// It only works from a reset email's link, so it stays out of search results.
export const metadata = pageMetadata({
  title: "Set a new password | Orchid",
  description: "Choose a new password for your Orchid account.",
  path: "/reset-password",
  noindex: true,
});

export default function ResetPasswordLayout({ children }: { children: ReactNode }) {
  return children;
}

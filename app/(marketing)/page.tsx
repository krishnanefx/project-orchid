import { Landing } from "@/components/marketing/landing";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata = pageMetadata({
  title: "Orchid | UKSSC",
  description: "Find your university’s Singapore society, see what’s on and RSVP. From the UKSSC.",
  path: "/"
});

export default function LandingPage() {
  return <Landing />;
}

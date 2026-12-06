import { Leaders } from "@/components/marketing/leaders";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata = pageMetadata({
  title: "Committee tools for running your SingSoc | Orchid",
  description: "Member lists, events, check-in and expense claims for Singapore society committees. From the UKSSC.",
  path: "/leaders"
});

export default function LeadersPage() {
  return <Leaders />;
}

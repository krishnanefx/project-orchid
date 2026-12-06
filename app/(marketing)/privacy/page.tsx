import type { ReactNode } from "react";
import { NavigationHeader } from "@/components/marketing/navigation-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { PRIVACY_VERSION } from "@/lib/auth-copy";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata = pageMetadata({
  title: "Privacy notice | Orchid",
  description: "What Orchid collects, why, who can see it, how long it's kept, and how to have it deleted.",
  path: "/privacy",
});

// Orchid's privacy notice. The facts come from the code (supabase/migrations, lib/actions.ts) and
// the UKSSC's decisions of 6 December 2026. If what Orchid collects or who can see it changes,
// change this page and PRIVACY_VERSION in lib/auth-copy.ts.

const published = new Date(`${PRIVACY_VERSION}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="font-display text-[1.5rem] font-medium leading-tight tracking-[-0.02em] text-primary-ink">{title}</h2>
      <div className="mt-4 space-y-4 text-[1.0625rem] leading-relaxed text-on-surface">{children}</div>
    </section>
  );
}

const rows: [string, string, string][] = [
  ["Your name and university email, and your password (stored only as a scrambled hash nobody can read)", "To make your account and let you log in", "Providing the service you asked for"],
  ["Your society, course and year of study", "To show your society's events and forum, and to let its committee know who its members are", "Providing the service"],
  ["That you confirmed you're 16 or over, and which version of this notice you were shown", "A record that you were told how your data is used", "Legitimate interests"],
  ["Events you RSVP to, and when you were checked in at the door", "Places, waiting lists and check-in", "Providing the service"],
  ["Forum posts you write", "The forums", "Providing the service"],
  ["Expense claims: the amount, what it was for, the receipt, who reviewed and paid it", "Repaying committee members who spend money for their society", "Legal obligation (financial records)"],
  ["Dietary and accessibility needs, only if you choose to give them", "So events can cater for you", "Your explicit consent, which you can withdraw at any time"],
  ["A log of actions such as role changes, claim reviews and check-ins", "Security, and to put mistakes right", "Legitimate interests"],
];

export default function PrivacyPage() {
  return (
    <div className="bg-background text-on-surface font-body-md min-h-dvh">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-20 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:bg-primary focus:text-on-primary">
        Skip to content
      </a>
      <NavigationHeader />

      <main id="main-content" className="max-w-container-max mx-auto px-gutter pt-12 pb-20">
        <div className="max-w-[44rem]">
          <h1 className="font-display text-[clamp(2.25rem,1.8rem+1.8vw,3.25rem)] font-medium leading-[1.05] tracking-[-0.035em] text-primary-ink">Privacy notice</h1>
          <p className="mt-4 text-[1.125rem] leading-relaxed text-on-surface-variant">
            Orchid is run by the United Kingdom-Singapore Students’ Council (UKSSC) for Singapore societies at UK universities. This page says what Orchid keeps about you, why, who can see it, how long it’s kept, and how to have it deleted. Version of {published}.
          </p>

          <Section title="Who is responsible">
            <p>
              The UKSSC is the data controller for Orchid. For anything about your data, email{" "}
              <a href="mailto:enquiries@theukssc.co.uk" className="font-medium text-primary"><span className="o-link o-link--on">enquiries@theukssc.co.uk</span></a>.
            </p>
          </Section>

          <Section title="What Orchid keeps, and why">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] border-collapse text-left text-[0.9375rem]">
                <thead>
                  <tr className="border-b border-outline-variant">
                    <th className="py-3 pr-4 font-medium">What</th>
                    <th className="py-3 pr-4 font-medium">Why</th>
                    <th className="py-3 font-medium">Legal basis</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([what, why, basis]) => (
                    <tr key={what} className="border-b border-outline-variant align-top">
                      <td className="py-3 pr-4">{what}</td>
                      <td className="py-3 pr-4">{why}</td>
                      <td className="py-3">{basis}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>Orchid doesn’t sell your data, show advertising, or track you for marketing.</p>
          </Section>

          <Section title="Dietary and accessibility needs">
            <p>
              These can reveal your health or religion, so the law treats them with extra care. Orchid asks for them only in Settings, only keeps them if you tick the box that says you agree, and you can clear them at any time. Only you, UKSSC staff, and the committee of your own society can see them.
            </p>
          </Section>

          <Section title="Who can see your details">
            <ul className="list-disc space-y-2 pl-6">
              <li><span className="font-medium">You</span> can see and change your own details in Settings.</li>
              <li><span className="font-medium">Your society’s committee</span> can see its members’ names, emails, courses and years, and the needs of members who chose to give them.</li>
              <li><span className="font-medium">Whoever runs an event</span> you RSVP to can see your name and email on the check-in list.</li>
              <li><span className="font-medium">Other members</span> see only your name, on posts you write in the forums.</li>
              <li><span className="font-medium">UKSSC staff</span> can see everything, to run Orchid. <span className="font-medium">UKSSC finance</span> sees expense claims, including the claimant’s name.</li>
            </ul>
          </Section>

          <Section title="Where it’s stored">
            <p>
              Orchid’s database, logins and files are kept by Supabase in London. The website is hosted by Vercel, whose servers that handle your data for Orchid run in London. Sign-up and password emails are sent through Google Workspace. Cloudflare Turnstile checks that a person, not a bot, is using the account forms. These companies process data only on the UKSSC’s behalf.
            </p>
          </Section>

          <Section title="Cookies">
            <p>
              Orchid itself sets only the cookies that keep you logged in. It has no analytics or advertising cookies, so there’s nothing to accept. The check that you’re a person, on the account forms, is run by Cloudflare under its own privacy terms.
            </p>
          </Section>

          <Section title="How long it’s kept">
            <ul className="list-disc space-y-2 pl-6">
              <li>Your account is kept until you delete it. Accounts nobody has used for 2 years are deleted.</li>
              <li>Expense claims and receipts are kept for 6 years after the claim, as UK rules for financial records require, even if you delete your account. They keep your name but are no longer linked to an account.</li>
            </ul>
          </Section>

          <Section title="Your rights">
            <p>You can ask to see a copy of your data, to correct it, to have it deleted, or object to how it’s used. Email enquiries@theukssc.co.uk and we’ll reply within one month.</p>
            <p>
              You can delete your account yourself at any time: Settings, then <span className="font-medium">Delete my account</span>. That removes your profile, memberships, RSVPs and forum replies straight away. Threads you started stay, without your name or what you wrote, so other people’s replies aren’t lost.
            </p>
            <p>
              If you’re unhappy with how your data is handled, you can complain to the Information Commissioner’s Office at{" "}
              <a href="https://ico.org.uk" rel="external noopener" className="font-medium text-primary"><span className="o-link o-link--on">ico.org.uk</span></a>.
            </p>
          </Section>

          <Section title="Age">
            <p>Orchid is for people aged 16 and over.</p>
          </Section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

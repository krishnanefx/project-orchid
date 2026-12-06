import type { ReactNode } from "react";
import { NavigationHeader } from "@/components/marketing/navigation-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { PRIVACY_VERSION } from "@/lib/auth-copy";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata = pageMetadata({
  title: "Terms of use and forum rules | Orchid",
  description: "The rules for using Orchid: your account, the forums, events, expense claims and committee access.",
  path: "/terms",
});

// Orchid's terms of use and forum rules. People agree to them when they join (the tick box on the
// Join form). If they change, change this page and PRIVACY_VERSION in lib/auth-copy.ts.

const published = new Date(`${PRIVACY_VERSION}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function Section({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-12 scroll-mt-24">
      <h2 className="font-display text-[1.5rem] font-medium leading-tight tracking-[-0.02em] text-primary-ink">{title}</h2>
      <div className="mt-4 space-y-4 text-[1.0625rem] leading-relaxed text-on-surface">{children}</div>
    </section>
  );
}

const mail = (
  <a href="mailto:enquiries@theukssc.co.uk" className="font-medium text-primary"><span className="o-link o-link--on">enquiries@theukssc.co.uk</span></a>
);

export default function TermsPage() {
  return (
    <div className="bg-background text-on-surface font-body-md min-h-dvh">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-20 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:bg-primary focus:text-on-primary">
        Skip to content
      </a>
      <NavigationHeader />

      <main id="main-content" className="max-w-container-max mx-auto px-gutter pt-12 pb-20">
        <div className="max-w-[44rem]">
          <h1 className="font-display text-[clamp(2.25rem,1.8rem+1.8vw,3.25rem)] font-medium leading-[1.05] tracking-[-0.035em] text-primary-ink">Terms of use and forum rules</h1>
          <p className="mt-4 text-[1.125rem] leading-relaxed text-on-surface-variant">
            Orchid is run by volunteers at the United Kingdom-Singapore Students’ Council (UKSSC) for Singapore societies at UK universities. By making an account you agree to these terms. Version of {published}.
          </p>

          <Section title="Who can use Orchid">
            <ul className="list-disc space-y-2 pl-6">
              <li>You must be 16 or over.</li>
              <li>Accounts are for students at UK universities, joining with their university email, and for UKSSC addresses.</li>
              <li>One account per person. Use your real name, as your society would know you.</li>
            </ul>
          </Section>

          <Section title="Your account">
            <ul className="list-disc space-y-2 pl-6">
              <li>Keep your password to yourself, and don’t let anyone else use your account.</li>
              <li>If you think someone else has got into your account, change your password and email {mail}.</li>
              <li>You can delete your account at any time from Settings.</li>
            </ul>
          </Section>

          <Section id="forum-rules" title="Forum rules">
            <p>The forums are for Singapore students in the UK to help each other. Everyone who posts agrees to these rules:</p>
            <ol className="list-decimal space-y-2 pl-6">
              <li><span className="font-medium">Be kind and respectful.</span> Disagree with ideas, not people.</li>
              <li><span className="font-medium">No harassment, bullying, threats or hate</span>, including about anyone’s race, religion, nationality, gender, sexuality or disability.</li>
              <li><span className="font-medium">Don’t share other people’s personal details</span>, such as their phone number, address or photos, without their permission.</li>
              <li><span className="font-medium">Members-only boards stay private.</span> Don’t copy their posts elsewhere.</li>
              <li><span className="font-medium">No spam, advertising or selling</span>, unless a board is set up for it.</li>
              <li><span className="font-medium">Nothing illegal</span>, and nothing that breaks your university’s rules.</li>
              <li><span className="font-medium">Don’t pretend to be someone else</span>, including a society or the UKSSC.</li>
              <li><span className="font-medium">Stay on topic</span> for the board you’re posting in.</li>
            </ol>
            <p>
              UKSSC staff and a society’s committee look after the boards and can remove posts and lock threads. For serious or repeated breaks, UKSSC staff can suspend accounts. To report a post or a problem, email {mail}.
            </p>
          </Section>

          <Section title="Events">
            <ul className="list-disc space-y-2 pl-6">
              <li>Only RSVP if you mean to go, and cancel your RSVP if you can’t, so someone on the waiting list gets your place.</li>
              <li>Each event is run by its society or by the UKSSC, and the venue’s rules apply.</li>
            </ul>
          </Section>

          <Section title="Expense claims">
            <p>Only claim money you really spent for your society, with a receipt. False claims lead to the account being suspended, and the society and the UKSSC may take it further.</p>
          </Section>

          <Section title="Committee access">
            <p>
              If you’re given committee access to manage a society, use members’ details only to run that society, and don’t share or export member lists beyond its committee. Follow the{" "}
              <a href="/privacy" className="font-medium text-primary"><span className="o-link o-link--on">privacy notice</span></a>. Committee access ends when you leave the society, or when UKSSC staff remove it.
            </p>
          </Section>

          <Section title="If you break these terms">
            <p>The UKSSC may remove posts, take away committee access, or suspend or close accounts. If that happens to you and you think it’s a mistake, email {mail}.</p>
          </Section>

          <Section title="Availability and changes">
            <p>
              Orchid is run by volunteers, so it may sometimes be unavailable or change. We’ll post changes to these terms on this page, with a new date. Nothing in these terms limits the rights you have by law. These terms are governed by the law of England and Wales.
            </p>
          </Section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

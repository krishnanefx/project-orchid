import Link from "next/link";
import Image from "next/image";
import type { Route } from "next";
import { NavigationHeader } from "@/components/marketing/navigation-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { WithMailLinks } from "@/components/marketing/mail-links";
import { Moments } from "@/components/marketing/landing-motion";
import { partnerCount } from "@/lib/partner-societies";

// The committees' page, split off from the members' home. Its one moment: a line fills along
// the claim steps as the section is read.

const tools = [
  { title: "See your members", text: "Everyone who’s joined your society, in one list. No more spreadsheet passed round the committee." },
  { title: "Publish events", text: "Set a capacity and walk away. A waitlist kicks in by itself once it’s full." },
  { title: "Check people in", text: "Tick names off the RSVP list at the door. No clipboard required." },
  { title: "Send claims to finance", text: "Amount, what it was for, the receipt. No more chasing reimbursements over WhatsApp." },
];

const claimSteps = [
  { title: "Submitted", text: "You add the amount, what it was for and the receipt." },
  { title: "Reviewed", text: "UKSSC finance approves it, or sends it back with a note." },
  { title: "Paid", text: "Finance marks it paid once the money’s gone out." },
  { title: "Exported", text: "Everything downloads as a CSV for the accounts." },
];

const questions = [
  { q: "How do I get committee access?", a: "UKSSC staff switch on the society admin role for committee accounts. Email enquiries@theukssc.co.uk to get yours set up." },
  { q: "Who signs off our claims?", a: "UKSSC finance. You can see where each claim is at, from submitted to paid." },
  { q: "Our society isn’t on Orchid yet.", a: "Email vp-outreach@theukssc.co.uk and say hello." },
];

const h2 = "font-display font-medium text-[clamp(1.875rem,1.457rem+1.714vw,3rem)] leading-[1.05] tracking-[-0.035em] text-primary-ink";

export function Leaders() {
  return (
    <div data-moments className="bg-background text-on-surface font-body-md min-h-dvh">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-20 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:bg-primary focus:text-on-primary">
        Skip to content
      </a>
      <Moments />
      <NavigationHeader hideJoinWhileHeroAction />

      <main id="main-content">
        {/* 1. Hero */}
        <section className="o-screen max-w-container-max mx-auto px-gutter pt-12 pb-14" aria-labelledby="hero-title">
          <div className="grid items-center gap-10 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
            <div className="o-enter">
              <p className="font-medium text-primary">For committees</p>
              <h1 id="hero-title" className="mt-4 max-w-[14ch] font-display font-medium text-[clamp(2.125rem,1.586rem+3.238vw,4.5rem)] leading-[1] tracking-[-0.04em] text-primary-ink">
                Committee tools for running your SingSoc
              </h1>
              <p className="mt-6 max-w-[52ch] text-[clamp(1.125rem,1.078rem+0.19vw,1.25rem)] leading-relaxed text-on-surface-variant">
                Members, events, check-in and expense claims in one place, so the group chat can go back to memes.
              </p>
              <div className="mt-8">
                <div className="flex flex-wrap gap-3">
                  <Link href={"/register" as Route} data-hero-action className="o-button o-button--solid w-full sm:w-auto">Join Orchid</Link>
                  <a href="#access" className="o-button o-button--line w-full sm:w-auto">See how access works</a>
                </div>
                <p className="mt-6 max-w-[52ch] text-base text-on-surface-variant">
                  For the committees of the UKSSC’s {partnerCount} partner societies and student groups.
                </p>
              </div>
            </div>
            <Image
              src="/media/ukssc/rlm-2026-group.jpg"
              alt="Society leaders together at the UKSSC Regional Leaders’ Meeting 2026"
              width={1620}
              height={1080}
              priority
              sizes="(max-width: 768px) 100vw, 45vw"
              data-source="client"
              data-subject="people"
              className="w-full aspect-[3/2] object-cover rounded-[18px]"
            />
          </div>
        </section>

        {/* 2. The tools */}
        <section id="tools" aria-labelledby="tools-title" className="o-screen bg-surface-container-low border-y border-outline-variant scroll-mt-16">
          <div className="max-w-container-max mx-auto px-gutter py-14 grid items-center gap-10 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <div>
              <h2 id="tools-title" className={`max-w-[16ch] ${h2}`}>What committees can do</h2>
              <p className="mt-4 max-w-[52ch] text-base text-on-surface-variant">
                The admin side of the same app your members use, so nobody needs another spreadsheet.
              </p>
              <dl className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2">
                {tools.map((t) => (
                  <div key={t.title} className="border-t-2 border-primary pt-4">
                    <dt className="font-display font-medium text-[clamp(1.5rem,1.407rem+0.381vw,1.75rem)] tracking-[-0.03em] text-primary">{t.title}</dt>
                    <dd className="m-0 mt-2 max-w-[40ch] text-base leading-relaxed">{t.text}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <Image
              src="/media/ukssc/blastoff-2025-panel.jpg"
              alt="A panel of speakers taking questions at BlastOFF! 2025"
              width={1800}
              height={1200}
              sizes="(max-width: 768px) 100vw, 40vw"
              data-source="client"
              data-subject="people"
              className="w-full aspect-[3/2] object-cover object-[60%_45%] rounded-[18px]"
            />
          </div>
        </section>

        {/* 3. Claims, with the page's moment */}
        <section id="claims" aria-labelledby="claims-title" className="o-screen max-w-container-max mx-auto px-gutter py-14 scroll-mt-16">
          <h2 id="claims-title" className={`max-w-[18ch] ${h2}`}>Claims, from receipt to reimbursed</h2>
          <p className="mt-4 max-w-[52ch] text-base text-on-surface-variant">
            Four steps, and you can always see which one yours is at.
          </p>
          <div data-steps className="mt-12">
            <div className="o-steps-line" aria-hidden="true"><i /></div>
            <ol className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {claimSteps.map((s, i) => (
                <li key={s.title} className="o-step pt-8">
                  <span className="block font-display font-medium text-[clamp(5rem,10vw,9rem)] leading-[0.8] tracking-[-0.06em] text-primary tabular-nums">{i + 1}</span>
                  <p className="mt-6 font-display font-medium text-[clamp(1.5rem,1.407rem+0.381vw,1.75rem)] tracking-[-0.03em] text-primary-ink">{s.title}</p>
                  <p className="mt-2 max-w-[28ch] text-base leading-relaxed">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 4. Access and questions */}
        <section id="access" aria-labelledby="access-title" className="max-w-container-max mx-auto px-gutter py-14 scroll-mt-16">
          <h2 id="access-title" className={h2}>Getting set up</h2>
          <dl className="mt-10 border-t border-outline-variant">
            {questions.map((item) => (
              <div key={item.q} className="grid gap-2 border-b border-outline-variant py-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] md:gap-10">
                <dt className="font-display font-medium text-[clamp(1.125rem,1.078rem+0.19vw,1.25rem)] tracking-[-0.02em] text-primary">{item.q}</dt>
                <dd className="m-0 max-w-[52ch] text-base leading-relaxed"><WithMailLinks text={item.a} /></dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <SiteFooter heading="Less admin, more makan" />
    </div>
  );
}

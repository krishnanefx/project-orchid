import Link from "next/link";
import Image from "next/image";
import type { Route } from "next";
import { NavigationHeader } from "@/components/marketing/navigation-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { WithMailLinks } from "@/components/marketing/mail-links";
import { Moments, RegionDisclosure } from "@/components/marketing/landing-motion";
import { partnerRegions, partnerCount } from "@/lib/partner-societies";

// The members' home page. Committees have their own page (/leaders), signposted from the members
// section. Motion: the hero's entrance and the hover layer, plus one moment (the UKSSC statement
// lights up word by word).

const memberThings = [
  { title: "RSVP and get a ticket", text: "One tap per event, and your ticket’s there when you get to the door." },
  { title: "See everyone’s events", text: "The London SingSoc Ball, regional meet-ups and UKSSC events show up alongside your own society’s." },
  { title: "Ask the forums", text: "Who’s sharing a cab from Heathrow? Where do you find pandan leaves in Leeds? Ask away." },
  { title: "Read the guides", text: "Guides and announcements from the UKSSC, for the weeks when everything’s new and slightly confusing." },
];

// Real UKSSC photos, one per column under the four cards: a dinner, a group, the careers fair, a panel.
const memberPhotos = [
  { src: "/media/ukssc/sg60-launch-dinner.jpg", alt: "Guests smiling and waving across a dinner table at the SG60 book launch", focus: "object-[50%_60%]" },
  { src: "/media/ukssc/sg60-launch-group.jpg", alt: "A group pulling faces for the camera on a staircase at the SG60 book launch", focus: "object-[50%_45%]" },
  { src: "/media/ukssc/blastoff-2026-fair-floor.jpg", alt: "Students and exhibitors talking on the fair floor at BlastOFF! 2026", focus: "object-[40%_55%]" },
  { src: "/media/ukssc/blastoff-2025-panel.jpg", alt: "A panel of speakers taking questions at BlastOFF! 2025", focus: "object-[60%_45%]" },
];

const questions = [
  { q: "Who can join?", a: "Students at UK universities, with their university email (the one ending .ac.uk). Accounts for alumni and sponsors aren’t open yet: email enquiries@theukssc.co.uk if you’d like one." },
  { q: "I’ve graduated. Can I still come along?", a: "If your university gave you an alumni email ending .ac.uk, you can join with that. Accounts for other email addresses aren’t open yet." },
  { q: "My SingSoc isn’t on the list.", a: "Email vp-outreach@theukssc.co.uk. Thinking of starting one? Same address." },
  { q: "Who’s behind Orchid?", a: "The UKSSC committee, who are students too." },
];

const statement =
  "The UKSSC represents and connects Singaporean students across the UK. It runs BlastOFF!, the Welcome Social and a Regional Leaders’ Meeting for society committees.";

const mapped = partnerRegions.filter((r) => r.region !== "Affiliated Student Organisations");
const affiliated = partnerRegions.find((r) => r.region === "Affiliated Student Organisations");

// The type scale (1440 / 390): h2 48/30, h3 28/24, lead and card titles 20/18, body 16, small 14, labels 13.
const h2 = "font-display font-medium text-[clamp(1.875rem,1.457rem+1.714vw,3rem)] leading-[1.05] tracking-[-0.035em] text-primary-ink";
const h3 = "font-display font-medium text-[clamp(1.5rem,1.407rem+0.381vw,1.75rem)] leading-[1.15] tracking-[-0.025em]";
const lead = "text-[clamp(1.125rem,1.078rem+0.19vw,1.25rem)]";

export function Landing() {
  return (
    <div data-moments className="bg-background text-on-surface font-body-md min-h-dvh">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-20 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:bg-primary focus:text-on-primary">
        Skip to content
      </a>
      <Moments />
      <RegionDisclosure />
      <NavigationHeader hideJoinWhileHeroAction />

      <main id="main-content">
        {/* 1. Hero, exactly the first screen */}
        <section className="o-hero max-w-container-max mx-auto px-gutter pt-8 sm:pt-12 pb-6 lg:pb-14" aria-labelledby="hero-title">
          <div className="o-hero-grid">
            <div className="o-enter">
              <p className="font-medium text-primary">Orchid, from the UKSSC</p>
              <h1 id="hero-title" className="mt-4 lg:max-w-[13ch] text-balance font-display font-medium text-[clamp(2.125rem,1.586rem+3.238vw,4.5rem)] leading-[1] tracking-[-0.04em] text-primary-ink">
                Your SingSoc, wherever you’re studying in the UK
              </h1>
              <p className={`mt-5 max-w-[52ch] ${lead} leading-relaxed text-on-surface-variant`}>
                Find your university’s Singapore society, see what’s on, RSVP and turn up with your ticket. Picnics, socials, balls and the odd careers talk.
              </p>
              <div className="mt-7">
                <div className="flex flex-col gap-3 min-[380px]:flex-row min-[380px]:flex-wrap">
                  <Link href={"/register" as Route} data-hero-action className="o-button o-button--solid">Join Orchid</Link>
                  <a href="#societies" className="o-button o-button--line">Find your SingSoc</a>
                </div>
                <p className="mt-5 max-w-[52ch] text-base text-on-surface-variant">
                  {partnerCount} societies and student groups, from Aberdeen to Exeter, looked after by the UKSSC since 1998.
                </p>
              </div>
            </div>
            <div className="o-hero-photo">
              <Image
                src="/media/ukssc/welcome-social-2026.jpg"
                alt="Students talking at the UKSSC Welcome Social in London"
                fill
                priority
                sizes="(max-width: 1023px) calc(100vw - 48px), (max-width: 1280px) calc(50vw - 44px), 596px"
                data-source="client"
                data-subject="people"
                className="object-cover object-[45%_55%]"
              />
            </div>
          </div>
        </section>

        {/* 2. The societies themselves. Regions fold on a phone (RegionDisclosure) */}
        <section id="societies" aria-labelledby="societies-title" className="o-screen max-w-container-max mx-auto px-gutter py-14 scroll-mt-16">
          <h2 id="societies-title" className={h2}>Find your SingSoc</h2>
          <p className={`mt-4 max-w-[52ch] ${lead} text-on-surface-variant`}>
            By region. Most names link to the society’s own site or group.
          </p>
          <div className="mt-8 grid gap-x-6 sm:gap-y-10 sm:grid-cols-2 lg:grid-cols-5">
            {mapped.map((region) => (
              <details key={region.region} data-region open className="o-region border-b border-outline-variant sm:border-b-0">
                <summary className="flex min-h-12 items-center sm:min-h-0">
                  <h3 className="flex flex-1 items-baseline justify-between gap-2 sm:border-b-2 sm:border-primary py-3 sm:pt-0 sm:pb-2 font-medium text-primary">
                    <span>{region.region}</span>{" "}
                    <span className="flex items-baseline gap-3">
                      <span className="font-normal tabular-nums text-on-surface-variant">
                        {region.societies.length}<span className="sr-only"> societies</span>
                      </span>
                      <span className="o-region-sign w-4 text-center text-[1.25rem] leading-none" aria-hidden="true" />
                    </span>
                  </h3>
                </summary>
                <ul className="pb-3 sm:pb-0">
                  {region.societies.map((s) => (
                    <li key={s.name} className="border-t border-outline-variant first:border-t-0 sm:first:border-t-0 sm:border-t-0 sm:border-b">
                      {s.href ? (
                        <a href={s.href} rel="external noopener" className="flex min-h-11 items-center py-2 leading-snug sm:py-1.5 sm:text-[0.875rem] sm:leading-5 hover:text-primary">
                          <span className="o-link">{s.name}</span>
                        </a>
                      ) : (
                        <span className="flex min-h-11 items-center py-2 leading-snug sm:py-1.5 sm:text-[0.875rem] sm:leading-5 text-on-surface-variant">{s.name}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
          {affiliated && (
            <details data-region open className="o-region mt-0 sm:mt-10 border-b border-outline-variant sm:border-b-0">
              <summary className="flex min-h-12 items-center sm:min-h-0">
                <h3 className="flex flex-1 items-baseline justify-between gap-2 py-3 sm:justify-start sm:py-0 font-medium text-primary">
                  <span>{affiliated.region}</span>{" "}
                  <span className="flex items-baseline gap-3">
                    <span className="font-normal tabular-nums text-on-surface-variant">
                      {affiliated.societies.length}<span className="sr-only"> groups</span>
                    </span>
                    <span className="o-region-sign w-4 text-center text-[1.25rem] leading-none" aria-hidden="true" />
                  </span>
                </h3>
              </summary>
              <ul className="pb-3 sm:pb-0 sm:mt-2 sm:flex sm:flex-wrap sm:gap-x-6">
                {affiliated.societies.map((s) => (
                  <li key={s.name} className="border-t border-outline-variant first:border-t-0 sm:border-t-0">
                    {s.href ? (
                      <a href={s.href} rel="external noopener" className="flex min-h-11 items-center sm:text-[0.875rem] hover:text-primary"><span className="o-link">{s.name}</span></a>
                    ) : (
                      <span className="flex min-h-11 items-center sm:text-[0.875rem] text-on-surface-variant">{s.name}</span>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>

        {/* 3. What members get, with the committees' signpost as its last row */}
        <section id="members" aria-labelledby="members-title" className="o-screen bg-surface-container-low scroll-mt-16">
          <div className="max-w-container-max mx-auto px-gutter py-14">
            <h2 id="members-title" className={h2}>What you can do once you’re in</h2>
            <dl className="mt-10 grid gap-x-6 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
              {memberThings.map((t) => (
                <div key={t.title} className="border-t-2 border-primary pt-3">
                  <dt className={`font-display font-medium ${lead} tracking-[-0.015em] text-primary`}>{t.title}</dt>
                  <dd className="m-0 mt-1 text-base leading-relaxed">{t.text}</dd>
                </div>
              ))}
            </dl>
            {/* One row, one ratio (the photos' own 3:2); four columns on the same lines as the cards */}
            <ul className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-6">
              {memberPhotos.map((p) => (
                <li key={p.src}>
                  <Image src={p.src} alt={p.alt} width={1800} height={1200} sizes="(max-width: 639px) calc(50vw - 30px), (max-width: 1280px) calc(25vw - 30px), 290px" data-source="client" data-subject="people" className={`w-full aspect-[3/2] object-cover rounded-[18px] ${p.focus}`} />
                </li>
              ))}
            </ul>
            <div id="committees" className="mt-12 scroll-mt-16">
              <h3 className={`${h3} text-primary-ink`}>Tools for SingSoc committees</h3>
              <p className={`mt-3 max-w-[52ch] ${lead} leading-relaxed`}>
                Member lists, events, check-in at the door, and expense claims that don’t live in someone’s camera roll.
              </p>
              <Link href={"/leaders" as Route} className="mt-5 o-button o-button--line">See the committee tools</Link>
            </div>
          </div>
        </section>

        {/* 4. The UKSSC: the page's moment, the statement lights up word by word */}
        <section id="ukssc" aria-labelledby="ukssc-title" className="o-screen o-on-dark bg-primary-ink text-white scroll-mt-16">
          <div className="max-w-container-max mx-auto px-gutter py-14 grid gap-10 lg:grid-cols-2">
            <div>
              <h2 id="ukssc-title" className={`flex items-center gap-4 ${h2.replace("text-primary-ink", "text-white")}`}>
                <Image src="/media/ukssc/ukssc-crest.png" alt="" width={52} height={48} className="h-[0.9em] w-auto" />
                The UKSSC
              </h2>
              <p data-words className={`o-words mt-6 ${h3} leading-[1.3]`}>
                {statement.split(" ").map((w, i) => <span key={i}>{w} </span>)}
              </p>
              <p className="mt-6">
                <a href="https://www.theukssc.co.uk" rel="external noopener" className="inline-flex min-h-11 items-center font-medium text-primary-fixed">
                  <span className="o-link o-link--on">UKSSC website</span>
                </a>
              </p>
            </div>
            <Image
              src="/media/ukssc/committee-28th.jpg"
              alt="Members of the 28th UKSSC committee at a formal event"
              width={1800}
              height={1199}
              sizes="(max-width: 1023px) calc(100vw - 48px), (max-width: 1280px) calc(50vw - 44px), 596px"
              data-source="client"
              data-subject="people"
              className="w-full aspect-[4/3] object-cover object-[62%_50%] rounded-[18px]"
            />
          </div>
        </section>

        {/* 5. The closing screen: questions, then the close. The one-row footer completes the screen */}
        <section id="questions" aria-labelledby="questions-title" className="o-close max-w-container-max mx-auto px-gutter pt-14 pb-8 scroll-mt-16">
          <h2 id="questions-title" className={h2}>Questions people ask</h2>
          <dl className="mt-8 border-t border-outline-variant">
            {questions.map((item) => (
              <div key={item.q} className="grid gap-2 border-b border-outline-variant py-5 lg:grid-cols-2 lg:gap-x-10">
                <dt className={`font-display font-medium ${lead} tracking-[-0.015em] text-primary`}>{item.q}</dt>
                <dd className="m-0 max-w-[52ch] text-base leading-relaxed"><WithMailLinks text={item.a} /></dd>
              </div>
            ))}
          </dl>
          <div className="mt-auto pt-12">
            <p className={`max-w-[52ch] ${lead} leading-relaxed`}>Sign up with your name and email, then find your SingSoc and RSVP to its next event.</p>
            <div className="mt-5 flex flex-col gap-3 min-[380px]:flex-row">
              <Link href={"/register" as Route} className="o-button o-button--solid">Join Orchid</Link>
              <Link href={"/login" as Route} className="o-button o-button--line">Log in</Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

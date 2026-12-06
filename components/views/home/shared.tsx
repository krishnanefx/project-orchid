"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useApp } from "@/lib/app-context";
import { rsvpEventAction } from "@/lib/actions";
import type { ClaimStatus, OrchidEvent, Society } from "@/lib/types";

// What the five home screens share: how dates read, how an event row looks, claim status words,
// and the RSVP button's logic. The screens are plain sections with thin lines between rows, no
// boxed cards. Times are shown in UK time.

const TZ = "Europe/London";
const DAY = 24 * 60 * 60 * 1000;

/** "Thu 27 Nov" */
export function shortDay(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: TZ });
}

/** "Thursday 27 November, 6:30 pm" */
export function longWhen(iso: string) {
  const d = new Date(iso);
  const day = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: TZ });
  const time = d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ });
  return `${day}, ${time}`;
}

/** "6:30 pm" */
export function timeOf(iso: string) {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ });
}

/** Calendar days from `iso` to today in the UK (0 = today, 1 = yesterday). */
export function daysSince(iso: string) {
  const ukDay = (d: Date) => {
    const [y, m, day] = d.toLocaleDateString("en-CA", { timeZone: TZ }).split("-").map(Number);
    return Date.UTC(y, m - 1, day);
  };
  const then = new Date(iso.includes("T") ? iso : `${iso}T12:00:00Z`);
  return Math.max(0, Math.round((ukDay(new Date()) - ukDay(then)) / DAY));
}

/** "today", "yesterday", "3 days ago", "5 weeks ago" */
export function ago(iso: string) {
  const days = daysSince(iso);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  return `${Math.floor(days / 7)} weeks ago`;
}

/** The start of the current UK university term: 1 September, 1 January or 1 April. */
export function termStart(now = new Date()) {
  const y = now.getFullYear();
  const m = now.getMonth();
  if (m >= 8) return new Date(Date.UTC(y, 8, 1));
  if (m <= 2) return new Date(Date.UTC(y, 0, 1));
  return new Date(Date.UTC(y, 3, 1));
}

export function termStartLabel() {
  return termStart().toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
}

export const pounds = (n: number) => `£${n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** "26 Nov 2026" */
export function dateLabel(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: TZ });
}

/** Events have no end time, so one counts as still on for 6 hours after it starts. That keeps
 *  tonight's event in "Coming up", with its check-in, while people are still arriving. */
const STILL_ON_MS = 6 * 60 * 60 * 1000;

export function isOver(event: OrchidEvent, now = Date.now()) {
  return Date.parse(event.startsAt) + STILL_ON_MS <= now;
}

/** Events that haven't finished, soonest first. */
export function upcoming(events: OrchidEvent[]) {
  const now = Date.now();
  return events.filter((e) => !isOver(e, now) && e.status !== "closed").sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
}

/** Events that have finished, latest first. */
export function finished(events: OrchidEvent[]) {
  const now = Date.now();
  return events.filter((e) => isOver(e, now)).sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
}

/** Who runs the event: "UKSSC" or the one society. Joint events say nothing; the title names them. */
export function hostOf(event: OrchidEvent, societies: Society[]) {
  if (event.type === "ukssc") return "UKSSC";
  if (event.societyIds.length !== 1) return "";
  return societies.find((s) => s.id === event.societyIds[0])?.name ?? "";
}

/** Only when it matters: full, or 10 places or fewer left. Otherwise nothing. */
export function placesLeft(event: OrchidEvent) {
  const left = event.capacity - event.rsvps;
  if (event.status === "waitlist" || left <= 0) return "Full, waiting list open";
  if (left <= 10) return left === 1 ? "1 place left" : `${left} places left`;
  return "";
}

export const claimStatusWords: Record<ClaimStatus, string> = {
  submitted: "Waiting for review",
  under_review: "Being reviewed",
  approved: "Approved, not paid yet",
  rejected: "Not approved",
  paid: "Paid",
};

export function ClaimStatusText({ status }: { status: ClaimStatus }) {
  return <span className={`home-status home-status--${status}`}>{claimStatusWords[status]}</span>;
}

/** RSVP and un-RSVP, shown at once and saved in the background (rolled back if saving fails). */
export function useRsvp() {
  const { rsvpdEventIds, setRsvpdEventIds, localEvents, setLocalEvents, announce, currentUser, can } = useApp();

  function toggle(event: OrchidEvent) {
    const going = rsvpdEventIds.includes(event.id);
    const ids = going ? rsvpdEventIds.filter((id) => id !== event.id) : [...rsvpdEventIds, event.id];
    const events = localEvents.map((e) => (e.id === event.id ? { ...e, rsvps: Math.max(0, e.rsvps + (going ? -1 : 1)) } : e));
    setRsvpdEventIds(ids);
    setLocalEvents(events);
    announce(going ? `You’re no longer going to ${event.title}.` : `You’re going to ${event.title}.`);
    if (currentUser.id) {
      rsvpEventAction(event.id, currentUser.id).catch(() => {
        setRsvpdEventIds(rsvpdEventIds);
        setLocalEvents(localEvents);
        announce(`Your RSVP to ${event.title} didn’t save. Try again.`);
      });
    }
  }

  return { canRsvp: can("rsvp_events"), isGoing: (id: string) => rsvpdEventIds.includes(id), toggle };
}

export function HomeHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="home-head">
      <h1>{title}</h1>
      {children ? <p className="home-sub">{children}</p> : null}
    </header>
  );
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="home-section" aria-label={title}>
      <div className="home-section-head">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A quiet text button that looks like a link, for "See all …" */
export function MoreLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="home-more" onClick={onClick}>
      {children}
    </button>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="home-empty">{children}</p>;
}

/** One event as a row: the day, then what and where, then the state on the right. On a
 *  society's own home, its own events don't repeat its name (`ownSocietyId`). */
export function EventRow({ event, societies, right, ownSocietyId }: { event: OrchidEvent; societies: Society[]; right?: ReactNode; ownSocietyId?: string }) {
  const own = ownSocietyId && event.societyIds.length === 1 && event.societyIds[0] === ownSocietyId;
  const host = own ? "" : hostOf(event, societies);
  return (
    <li className="home-row home-row--event">
      <span className="home-day">
        <span>{shortDay(event.startsAt).split(" ")[0]}</span>
        <span>{shortDay(event.startsAt).split(" ").slice(1).join(" ")}</span>
      </span>
      <span className="home-row-main">
        <span className="home-row-title">{event.title}</span>
        <span className="home-row-meta">
          {timeOf(event.startsAt)} · {event.location}
          {host ? <><br />{host}</> : null}
        </span>
      </span>
      {right ? <span className="home-row-right">{right}</span> : null}
    </li>
  );
}

/** The right-hand side of an event row: "You're going" or places left, with an RSVP button. */
export function RsvpRight({ event }: { event: OrchidEvent }) {
  const { canRsvp, isGoing, toggle } = useRsvp();
  const going = isGoing(event.id);
  const left = placesLeft(event);
  return (
    <>
      {going ? <span className="home-going">You’re going</span> : left ? <span className="home-row-meta">{left}</span> : null}
      {canRsvp && (
        <button type="button" className="app-text-button" onClick={() => toggle(event)} aria-label={`${going ? "Cancel your RSVP to" : "RSVP to"} ${event.title}`}>
          {going ? "Cancel" : "RSVP"}
        </button>
      )}
    </>
  );
}

/** A quiet "Back to …" link above a page's heading. */
export function BackLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="home-more app-back" onClick={onClick}>
      <span aria-hidden>←</span> {children}
    </button>
  );
}

/** The society's invite link and a button to copy it. */
export function InviteLink({ societyId }: { societyId: string }) {
  const [copied, setCopied] = useState(false);
  // The site's address is only known in the browser, so the full link is filled in after the first render
  const [origin, setOrigin] = useState("");
  useEffect(() => { setOrigin(window.location.origin); }, []);
  const invite = `${origin}/register?society=${societyId}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(invite);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Section title="Invite link">
      <p className="home-body">Send this to new members. It opens Join Orchid with your society already picked.</p>
      <p className="home-invite"><code>{invite}</code></p>
      <div className="home-actions">
        <button type="button" className="app-button app-button--line" onClick={copy}>Copy the invite link</button>
        <span role="status" className="home-going">{copied ? "Copied" : ""}</span>
      </div>
    </Section>
  );
}

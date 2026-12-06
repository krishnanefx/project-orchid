"use client";

import Image from "next/image";
import { useApp } from "@/lib/app-context";
import { universities } from "@/lib/data";
import { downloadIcs } from "@/lib/utils";
import type { OrchidEvent } from "@/lib/types";
import { Empty, EventRow, HomeHeader, MoreLink, RsvpRight, Section, longWhen, placesLeft, shortDay, upcoming, useRsvp } from "./shared";

// A student's home is their SingSoc: its name and photo, the next event (with their place on
// the list), what's coming up, notices, and the forums. Without a society it helps them find one.

export function StudentHome() {
  const { currentUser, localSocieties, localEvents, localResources, localForums, viewSociety, navigate } = useApp();
  const { isGoing } = useRsvp();
  const society = localSocieties.find((s) => s.id === currentUser.societyId);

  if (!society) return <FindYourSociety />;

  const university = universities.find((u) => u.id === (society.universitySlug || society.universityId));
  const soon = upcoming(localEvents).filter((e) => e.type === "ukssc" || e.societyIds.includes(society.id));
  // The event at the top: the first one they're going to, or else the first one coming up
  const featured = soon.find((e) => isGoing(e.id)) ?? soon[0];
  const rest = soon.filter((e) => e.id !== featured?.id).slice(0, 4);
  const forums = localForums.filter((f) => !f.societyId || f.societyId === society.id).slice(0, 3);
  // Notices written for committees (their audience says so) aren't a student's business
  const notices = localResources.filter((r) => !/committee/i.test(r.audience)).slice(0, 3);

  return (
    <main className="home" id="main">
      <HomeHeader title={society.name}>
        {university ? `${university.name} · ` : ""}
        {society.members.toLocaleString("en-GB")} members ·{" "}
        <button type="button" className="home-inline-link" onClick={() => viewSociety(society.id)}>See the society page</button>
      </HomeHeader>

      {society.bannerUrl && (
        <div className="home-photo">
          <Image src={society.bannerUrl} alt="" fill priority sizes="(max-width: 1023px) calc(100vw - 40px), min(1120px, calc(100vw - 312px))" />
        </div>
      )}

      <div className="home-columns">
        <div className="home-column">
          <NextEvent event={featured} mine={featured ? isGoing(featured.id) : false} />

          <Section title="Coming up" action={<MoreLink onClick={() => navigate("events")}>See all events</MoreLink>}>
            {rest.length > 0 ? (
              <ul className="home-list">
                {rest.map((e) => <EventRow key={e.id} event={e} societies={localSocieties} ownSocietyId={society.id} right={<RsvpRight event={e} />} />)}
              </ul>
            ) : (
              <Empty>Nothing else is planned yet. Your committee and the UKSSC post events here.</Empty>
            )}
          </Section>
        </div>

        <div className="home-column">
          <Section title="Notices" action={notices.length > 0 ? <MoreLink onClick={() => navigate("resources")}>See all notices</MoreLink> : undefined}>
            {notices.length > 0 ? (
              <ul className="home-list">
                {notices.map((r) => (
                  <li key={r.id} className="home-row">
                    <span className="home-row-main">
                      <span className="home-row-title">{r.title}</span>
                      <span className="home-row-meta">{r.audience} · {shortDay(r.publishedAt)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Nothing’s been shared yet. Your committee and the UKSSC post notices and guides here.</Empty>
            )}
          </Section>

          <Section title="Forums" action={forums.length > 0 ? <MoreLink onClick={() => navigate("forums")}>See all forums</MoreLink> : undefined}>
            {forums.length > 0 ? (
              <ul className="home-list">
                {forums.map((f) => (
                  <li key={f.id} className="home-row">
                    <span className="home-row-main">
                      <span className="home-row-title">{f.name}</span>
                      {f.pinned ? <span className="home-row-meta">{f.pinned}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>There are no boards yet. UKSSC staff set them up.</Empty>
            )}
          </Section>
        </div>
      </div>
    </main>
  );
}

/** The event at the top: if they're going, their place on the list; if not, the RSVP. */
function NextEvent({ event, mine }: { event?: OrchidEvent; mine: boolean }) {
  const { canRsvp, toggle } = useRsvp();

  return (
    <Section title={mine ? "Your next event" : "Next event"}>
      {event ? (
        <div className="home-next">
          <p className="home-next-title">{event.title}</p>
          <p className="home-next-when">{longWhen(event.startsAt)}<br />{event.location}</p>
          {event.description ? <p className="home-next-about">{event.description}</p> : null}
          {mine ? (
            <>
              <p className="home-going">You’re going.</p>
              <div className="home-actions">
                <button type="button" className="app-button app-button--line" onClick={() => downloadIcs(event.title, event)}>Add to your calendar</button>
                <button type="button" className="app-text-button" onClick={() => toggle(event)}>Cancel your RSVP</button>
              </div>
            </>
          ) : (
            <>
              {placesLeft(event) ? <p className="home-row-meta">{placesLeft(event)}</p> : null}
              {canRsvp && (
                <div className="home-actions">
                  <button type="button" className="app-button app-button--solid" onClick={() => toggle(event)}>RSVP</button>
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <Empty>Your committee hasn’t posted an event yet.</Empty>
      )}
    </Section>
  );
}

/** No society yet: the list of SingSocs, and what the UKSSC has coming up meanwhile. */
function FindYourSociety() {
  const { localSocieties, localEvents, viewSociety, navigate } = useApp();
  const ukssc = upcoming(localEvents).filter((e) => e.type === "ukssc").slice(0, 3);

  return (
    <main className="home" id="main">
      <HomeHeader title="Find your SingSoc">
        Join your university’s Singaporean society to see its events, notices and forum here.
      </HomeHeader>

      <div className="home-columns">
        <div className="home-column">
          <Section title="Societies" action={<MoreLink onClick={() => navigate("societies")}>See all societies</MoreLink>}>
            {localSocieties.length > 0 ? (
              <ul className="home-list">
                {localSocieties.slice(0, 8).map((s) => {
                  const uni = universities.find((u) => u.id === (s.universitySlug || s.universityId));
                  return (
                    <li key={s.id} className="home-row">
                      <button type="button" className="home-row-button" onClick={() => viewSociety(s.id)}>
                        <span className="home-row-title">{s.name}</span>
                        {uni ? <span className="home-row-meta">{uni.city}</span> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Empty>No societies are set up in Orchid yet. The UKSSC adds them as they join.</Empty>
            )}
          </Section>
        </div>
        <div className="home-column">
          <Section title="From the UKSSC">
            {ukssc.length > 0 ? (
              <ul className="home-list">
                {ukssc.map((e) => <EventRow key={e.id} event={e} societies={localSocieties} right={<RsvpRight event={e} />} />)}
              </ul>
            ) : (
              <Empty>The UKSSC hasn’t posted an event yet.</Empty>
            )}
          </Section>
        </div>
      </div>
    </main>
  );
}

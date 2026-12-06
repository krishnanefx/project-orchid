"use client";

import { useApp } from "@/lib/app-context";
import { universities } from "@/lib/data";
import { Empty, EventRow, HomeHeader, MoreLink, RsvpRight, Section, upcoming } from "./shared";

// Alumni and sponsors: what's coming up across the UK, and the societies. Nothing else.

export function GuestHome() {
  const { localEvents, localSocieties, navigate, viewSociety } = useApp();
  const soon = upcoming(localEvents).slice(0, 8);

  return (
    <main className="home" id="main">
      <HomeHeader title="Coming up across the UK" />

      <div className="home-columns">
        <div className="home-column">
          <Section title="Events" action={<MoreLink onClick={() => navigate("events")}>See all events</MoreLink>}>
            {soon.length > 0 ? (
              <ul className="home-list">
                {soon.map((e) => <EventRow key={e.id} event={e} societies={localSocieties} right={<RsvpRight event={e} />} />)}
              </ul>
            ) : (
              <Empty>No SingSoc or UKSSC events are planned yet. They appear here as committees post them.</Empty>
            )}
          </Section>
        </div>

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
              <Empty>No societies are set up in Orchid yet.</Empty>
            )}
          </Section>
        </div>
      </div>
    </main>
  );
}

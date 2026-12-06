"use client";

import { useState } from "react";
import { useApp } from "@/lib/app-context";
import { rsvpEventAction } from "@/lib/actions";
import { downloadIcs } from "@/lib/utils";
import type { OrchidEvent } from "@/lib/types";
import { Empty, HomeHeader, finished, hostOf, placesLeft, shortDay, timeOf, upcoming as notOver } from "@/components/views/home/shared";

// Events: what's coming up, grouped by month, and the last few that have happened. The same
// plain rows as the home screens. Members RSVP or join the waiting list; the people who run an
// event can open its check-in. Check-in is by name (nothing scans a code), so there's no QR pass.
// Attendance is shown only to the people who run events.

type Filter = "all" | "mine" | "ukssc";

const ORGANISER_ROLES = ["super_admin", "ukssc_staff", "society_admin"];

function monthOf(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "Europe/London" });
}

export function EventsHub() {
  const { announce, localEvents, setLocalEvents, localSocieties, rsvpdEventIds, setRsvpdEventIds, currentUser, viewAs, can, openCheckIn, openSocietyAdmin, navigate } = useApp();
  const [filter, setFilter] = useState<Filter>("all");
  const [waitlistedIds, setWaitlistedIds] = useState<string[]>([]);

  const role = viewAs ?? currentUser.role;
  const isOrganiser = ORGANISER_ROLES.includes(role);
  const isStaff = role === "super_admin" || role === "ukssc_staff";
  const canRsvp = can("rsvp_events");
  const societyId = currentUser.societyId;

  /** Staff run every event; a society admin runs their own society's. */
  const runs = (event: OrchidEvent) => isStaff || (role === "society_admin" && !!societyId && event.societyIds.includes(societyId));

  function toggleRsvp(event: OrchidEvent) {
    const going = rsvpdEventIds.includes(event.id);
    const waiting = waitlistedIds.includes(event.id);
    const full = event.rsvps >= event.capacity;

    if (going || waiting) {
      setRsvpdEventIds(rsvpdEventIds.filter((id) => id !== event.id));
      setWaitlistedIds(waitlistedIds.filter((id) => id !== event.id));
      if (going) setLocalEvents(localEvents.map((e) => (e.id === event.id ? { ...e, rsvps: Math.max(0, e.rsvps - 1) } : e)));
      announce(going ? `You’re no longer going to ${event.title}.` : `You’ve left the waiting list for ${event.title}.`);
    } else if (full) {
      setWaitlistedIds([...waitlistedIds, event.id]);
      announce(`You’re on the waiting list for ${event.title}.`);
    } else {
      setRsvpdEventIds([...rsvpdEventIds, event.id]);
      setLocalEvents(localEvents.map((e) => (e.id === event.id ? { ...e, rsvps: e.rsvps + 1 } : e)));
      announce(`You’re going to ${event.title}.`);
    }

    if (currentUser.id) {
      rsvpEventAction(event.id, currentUser.id).catch(() => announce(`Your RSVP to ${event.title} didn’t save. Try again.`));
    }
  }

  // An event stays in "coming up" until 6 hours after it starts, so its check-in is there on the night
  const upcoming = notOver(localEvents);
  const past = finished(localEvents).slice(0, 5);

  const shown = upcoming.filter((e) =>
    filter === "mine" ? !!societyId && e.societyIds.includes(societyId) : filter === "ukssc" ? e.type === "ukssc" : true
  );

  const months: { month: string; events: OrchidEvent[] }[] = [];
  for (const e of shown) {
    const month = monthOf(e.startsAt);
    const last = months[months.length - 1];
    if (last?.month === month) last.events.push(e);
    else months.push({ month, events: [e] });
  }

  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: "All" },
    ...(societyId ? [{ id: "mine" as const, label: "Your SingSoc" }] : []),
    { id: "ukssc", label: "UKSSC" },
  ];

  const emptyLine =
    filter === "mine" ? "Your SingSoc hasn’t posted an event yet."
    : filter === "ukssc" ? "The UKSSC hasn’t posted an event yet."
    : "No events are planned yet. Committees and the UKSSC post them here.";

  return (
    <main className="home" id="main">
      <HomeHeader title="Events" />

      <div className="app-filters" role="group" aria-label="Show">
        {filters.map((f) => (
          <button key={f.id} type="button" className="app-filter" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.label}
          </button>
        ))}
      </div>

      {months.length === 0 ? (
        <section className="home-section" aria-label="Coming up">
          <Empty>{emptyLine}</Empty>
          {isOrganiser && filter !== "ukssc" && (
            <div className="home-actions">
              <button
                type="button"
                className="app-button app-button--solid"
                onClick={() => (isStaff ? navigate("admin-data") : openSocietyAdmin("events"))}
              >
                Add an event
              </button>
            </div>
          )}
        </section>
      ) : (
        months.map(({ month, events }) => (
          <section key={month} className="home-section" aria-label={month}>
            <div className="home-section-head"><h2>{month}</h2></div>
            <ul className="home-list">
              {events.map((event) => {
                const going = rsvpdEventIds.includes(event.id);
                const waiting = waitlistedIds.includes(event.id);
                const full = event.rsvps >= event.capacity || event.status === "waitlist";
                const host = hostOf(event, localSocieties);
                const left = placesLeft(event);
                return (
                  <li key={event.id} className="home-row home-row--event">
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
                      {event.description ? <span className="home-row-about">{event.description}</span> : null}
                      {going && (
                        <span className="home-row-meta">
                          You’re on the list: give your name at the door.{" "}
                          <button type="button" className="home-inline-link" onClick={() => downloadIcs(event.title, event)}>Add to your calendar</button>
                        </span>
                      )}
                    </span>
                    <span className="home-row-right">
                      {going ? (
                        <span className="home-going">You’re going</span>
                      ) : waiting ? (
                        <span className="home-row-meta">On the waiting list</span>
                      ) : left && !(full && canRsvp) ? (
                        <span className="home-row-meta">{left}</span>
                      ) : null}
                      {canRsvp && (
                        <button type="button" className="app-text-button" onClick={() => toggleRsvp(event)} aria-label={`${going ? "Cancel your RSVP to" : waiting ? "Leave the waiting list for" : full ? "Join the waiting list for" : "RSVP to"} ${event.title}`}>
                          {going ? "Cancel" : waiting ? "Leave the list" : full ? "Join the waiting list" : "RSVP"}
                        </button>
                      )}
                      {runs(event) && (
                        <button type="button" className="app-text-button" onClick={() => openCheckIn(event.id, "events")} aria-label={`Check people in at ${event.title}`}>
                          Check in
                        </button>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}

      {past.length > 0 && (
        <section className="home-section" aria-label="Past events">
          <div className="home-section-head"><h2>Past events</h2></div>
          <ul className="home-list">
            {past.map((event) => (
              <li key={event.id} className="home-row home-row--event">
                <span className="home-day">
                  <span>{shortDay(event.startsAt).split(" ")[0]}</span>
                  <span>{shortDay(event.startsAt).split(" ").slice(1).join(" ")}</span>
                </span>
                <span className="home-row-main">
                  <span className="home-row-title">{event.title}</span>
                  <span className="home-row-meta">{event.location}</span>
                </span>
                {isOrganiser && runs(event) && event.rsvps > 0 ? (
                  <span className="home-row-right home-row-meta">{event.checkedIn} of {event.rsvps} came</span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

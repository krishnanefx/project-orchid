"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/lib/app-context";
import { getEventRsvpsAction } from "@/lib/actions";
import { sampleRsvpsFor } from "@/lib/sample-data";
import type { EventRsvp } from "@/lib/types";
import { BackLink, Empty, HomeHeader, longWhen, timeOf } from "@/components/views/home/shared";

// Check-in at the door, for UKSSC staff (any event) and a society's committee (their own events).
// Check-in is by name: find the person, press Check in. People on the waiting list are listed
// apart, to let in if there's room on the night. Checking someone in twice changes nothing.

export function CheckinView() {
  const { checkInEventId, checkInFrom, leaveCheckIn, navigate, localEvents, setLocalEvents, currentUser, viewAs, demo, announce } = useApp();
  const event = localEvents.find((e) => e.id === checkInEventId);
  const eventId = event?.id;

  const role = viewAs ?? currentUser.role;
  const isStaff = role === "super_admin" || role === "ukssc_staff";
  const allowed = !!event && (isStaff || (role === "society_admin" && !!currentUser.societyId && event.societyIds.includes(currentUser.societyId)));

  const [list, setList] = useState<EventRsvp[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!eventId || !allowed) return;
    const ev = localEvents.find((e) => e.id === eventId);
    if (demo) { if (ev) setList(sampleRsvpsFor(ev)); return; }
    getEventRsvpsAction(eventId)
      .then(setList)
      .catch(() => { setLoadFailed(true); setList([]); });
    // Load once per event; check-ins after that update the list in place
  }, [demo, eventId, allowed]);

  const back = checkInFrom === "society-admin" ? "Back to Manage society" : checkInFrom === "dashboard" ? "Back to Home" : "Back to events";

  if (!event || !allowed) {
    return (
      <main className="home" id="main">
        <div className="app-page-top">
          <BackLink onClick={() => navigate("events")}>Back to events</BackLink>
          <HomeHeader title="Check-in">
            {!event
              ? "Pick an event on the Events page, then press Check in on it."
              : "Only UKSSC staff, or the committee of a society running this event, can check people in."}
          </HomeHeader>
        </div>
      </main>
    );
  }

  async function checkIn(rsvp: EventRsvp) {
    if (!event || rsvp.checkedInAt) return;
    let checkedInAt = new Date().toISOString();

    if (!demo) {
      setBusyId(rsvp.id);
      try {
        const res = await fetch("/api/events/checkin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eventId: event.id, profileId: rsvp.profileId }),
        });
        const body = (await res.json().catch(() => ({}))) as { error?: string; checkedInAt?: string };
        if (!res.ok || !body.checkedInAt) {
          announce(res.status === 409 ? `${rsvp.profileName} is already checked in.` : `${rsvp.profileName} wasn’t checked in. ${body.error ?? "Try again."}`);
          return;
        }
        checkedInAt = body.checkedInAt;
      } catch {
        announce(`${rsvp.profileName} wasn’t checked in. Check your connection and try again.`);
        return;
      } finally {
        setBusyId(null);
      }
    }

    // Someone let in from the waiting list stays listed there, marked as let in
    setList((prev) => (prev ?? []).map((r) => (r.id === rsvp.id ? { ...r, status: r.status === "waitlisted" ? "waitlisted" : "checked_in", checkedInAt } : r)));
    setLocalEvents(localEvents.map((e) => (e.id === event.id ? { ...e, checkedIn: e.checkedIn + 1 } : e)));
    announce(`${rsvp.profileName} is checked in.`);
  }

  const byName = (a: EventRsvp, b: EventRsvp) => a.profileName.localeCompare(b.profileName);
  const q = query.trim().toLowerCase();
  const matches = (r: EventRsvp) => !q || r.profileName.toLowerCase().includes(q) || r.profileEmail.toLowerCase().includes(q);

  const all = list ?? [];
  const going = all.filter((r) => r.status !== "waitlisted").sort(byName);
  // The waiting list stays in the order people joined it
  const waiting = all.filter((r) => r.status === "waitlisted").sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const here = going.filter((r) => r.checkedInAt).length;
  const letIn = waiting.filter((r) => r.checkedInAt).length;
  const shownGoing = going.filter(matches);
  const shownWaiting = waiting.filter(matches);

  const row = (r: EventRsvp, action: string) => (
    <li key={r.id} className="home-row app-checkin-row">
      <span className="home-row-main">
        <span className="home-row-title">{r.profileName}</span>
        {r.profileEmail ? <span className="home-row-meta">{r.profileEmail}</span> : null}
      </span>
      <span className="home-row-right">
        {r.checkedInAt ? (
          <span className="home-going">{action === "Let in" ? "Let in" : "Checked in"} at {timeOf(r.checkedInAt)}</span>
        ) : (
          <button type="button" className="app-text-button" disabled={busyId === r.id} onClick={() => checkIn(r)} aria-label={`${action} ${r.profileName}`}>
            {busyId === r.id ? "Checking in…" : action}
          </button>
        )}
      </span>
    </li>
  );

  return (
    <main className="home" id="main">
      <div className="app-page-top">
        <BackLink onClick={leaveCheckIn}>{back}</BackLink>
        <HomeHeader title={event.title}>
          {longWhen(event.startsAt)}<br />{event.location}
        </HomeHeader>
      </div>

      {list === null ? (
        <Empty>Loading the list…</Empty>
      ) : loadFailed ? (
        <Empty>The list didn’t load. Check your connection, then go back and open check-in again.</Empty>
      ) : all.length === 0 ? (
        <Empty>No one has RSVPed yet. People can RSVP in Orchid on their phone, even at the door, and then you can check them in here.</Empty>
      ) : (
        <>
          <div className="app-checkin-top">
            <p className="app-count">
              {here} of {going.length} checked in{letIn > 0 ? `, and ${letIn} let in from the waiting list` : ""}
            </p>
            <div className="app-field">
              <label htmlFor="checkin-search">Find a name</label>
              <input id="checkin-search" className="app-input" type="search" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
          </div>

          <section className="home-section" aria-label="On the list">
            {shownGoing.length > 0 ? (
              <ul className="home-list">{shownGoing.map((r) => row(r, "Check in"))}</ul>
            ) : (
              <Empty>No one called “{query.trim()}” has RSVPed. They can RSVP in Orchid on their phone, then you can check them in.</Empty>
            )}
          </section>

          {waiting.length > 0 && (
            <section className="home-section" aria-label="Waiting list">
              <div className="home-section-head"><h2>Waiting list</h2></div>
              <p className="home-body">If there’s room on the night, let people in from here, in this order.</p>
              {shownWaiting.length > 0 ? (
                <ul className="home-list">{shownWaiting.map((r) => row(r, "Let in"))}</ul>
              ) : (
                <Empty>No one on the waiting list matches “{query.trim()}”.</Empty>
              )}
            </section>
          )}
        </>
      )}
    </main>
  );
}

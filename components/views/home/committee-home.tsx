"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/lib/app-context";
import { getSocietyMembersAction } from "@/lib/actions";
import { sampleMembersFor } from "@/lib/sample-data";
import type { MemberRow } from "@/lib/types";
import { ClaimStatusText, Empty, HomeHeader, InviteLink, MoreLink, Section, ago, longWhen, pounds, shortDay, termStart, upcoming } from "./shared";

// A society committee's home: the next event's RSVPs and check-in, the society's claims and where
// each one is, who has joined lately, and the invite link. Joining a society is instant in Orchid
// (there's no approval step), so "new members" is who joined, not who is waiting.

export function CommitteeHome() {
  const { currentUser, localSocieties, localEvents, localClaims, demo, navigate, openSocietyAdmin, openCheckIn } = useApp();
  const society = localSocieties.find((s) => s.id === currentUser.societyId);
  const [members, setMembers] = useState<MemberRow[] | null>(null);
  const societyId = society?.id;

  useEffect(() => {
    if (!society) return;
    if (demo) { setMembers(sampleMembersFor(society)); return; }
    getSocietyMembersAction(society.id).then(setMembers).catch(() => setMembers([]));
    // Load once per society, not every time its page is edited
  }, [demo, societyId]);

  if (!society) {
    return (
      <main className="home" id="main">
        <HomeHeader title="Your society">Your account isn’t linked to a society yet. Ask UKSSC staff to link it, then your committee tools appear here.</HomeHeader>
      </main>
    );
  }

  const since = termStart().toISOString();
  const next = upcoming(localEvents).find((e) => e.societyIds.includes(society.id));
  const held = localEvents.filter((e) => e.societyIds.includes(society.id) && e.startsAt >= since && e.startsAt <= new Date().toISOString()).length;
  const claims = localClaims.filter((c) => c.societyId === society.id).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const waiting = claims.filter((c) => c.status === "submitted" || c.status === "under_review").length;
  const recent = (members ?? []).slice().sort((a, b) => (b.joinedAt ?? "").localeCompare(a.joinedAt ?? ""));
  const joinedThisTerm = recent.filter((m) => (m.joinedAt ?? "") >= since).length;

  return (
    <main className="home" id="main">
      <HomeHeader title={society.name}>
        This term: {members === null ? "…" : joinedThisTerm} joined, {held} {held === 1 ? "event" : "events"} held, {waiting} {waiting === 1 ? "claim" : "claims"} with the UKSSC.
      </HomeHeader>

      <div className="home-columns">
        <div className="home-column">
          <Section title="Next event">
            {next ? (
              <div className="home-next">
                <p className="home-next-title">{next.title}</p>
                <p className="home-next-when">{longWhen(next.startsAt)}<br />{next.location}</p>
                <p className="home-row-meta">{next.rsvps} of {next.capacity} places taken{next.status === "waitlist" ? ", waiting list open" : ""}</p>
                <div className="home-actions">
                  <button type="button" className="app-button app-button--solid" onClick={() => openCheckIn(next.id, "dashboard")}>Open check-in</button>
                </div>
              </div>
            ) : (
              <>
                <Empty>Nothing is planned. Members see your next event on their home screen as soon as you add it.</Empty>
                <div className="home-actions">
                  <button type="button" className="app-button app-button--solid" onClick={() => openSocietyAdmin("events")}>Add an event</button>
                </div>
              </>
            )}
          </Section>

          <Section title="Claims" action={<MoreLink onClick={() => navigate("claims")}>Submit a claim</MoreLink>}>
            {claims.length > 0 ? (
              <ul className="home-list">
                {claims.slice(0, 5).map((c) => (
                  <li key={c.id} className="home-row">
                    <span className="home-row-main">
                      <span className="home-row-title">{c.purpose}</span>
                      <span className="home-row-meta">{c.claimant} · sent {shortDay(c.submittedAt)}</span>
                    </span>
                    <span className="home-row-right">
                      <span className="home-amount">{pounds(c.amount)}</span>
                      <ClaimStatusText status={c.status} />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No claims yet. When someone on the committee pays for something, they claim it back here.</Empty>
            )}
          </Section>
        </div>

        <div className="home-column">
          <Section title="New members" action={<MoreLink onClick={() => openSocietyAdmin("members")}>All members</MoreLink>}>
            {members === null ? (
              <Empty>Loading members…</Empty>
            ) : recent.length > 0 ? (
              <ul className="home-list">
                {recent.slice(0, 5).map((m) => (
                  <li key={m.id} className="home-row">
                    <span className="home-row-main">
                      <span className="home-row-title">{m.name}</span>
                      {m.course ? <span className="home-row-meta">{m.course}{m.year ? `, year ${m.year}` : ""}</span> : null}
                    </span>
                    {m.joinedAt ? <span className="home-row-right home-row-meta">{ago(m.joinedAt)}</span> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No one has joined yet. Send your invite link below to get started.</Empty>
            )}
          </Section>

          <InviteLink societyId={society.id} />
        </div>
      </div>
    </main>
  );
}

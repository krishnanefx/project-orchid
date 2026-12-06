"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/lib/app-context";
import { getAuditLogsAction } from "@/lib/actions";
import { sampleAuditLogs } from "@/lib/sample-data";
import type { AuditLog } from "@/lib/types";
import { Empty, HomeHeader, MoreLink, Section, ago, shortDay, termStart, termStartLabel, upcoming } from "./shared";

// UKSSC staff's home: every society's state this term (members, events held, the next event,
// claims still open) and the latest entries in the audit log.

const ACTION_WORDS: Record<string, string> = {
  check_in: "checked someone in at an event",
  claim_approved: "approved a claim",
  claim_rejected: "turned down a claim",
  claim_paid: "marked a claim as paid",
  claim_under_review: "started reviewing a claim",
  membership_updated: "changed a membership",
  role_changed: "changed someone’s role",
};

const STATUS_WORDS: Record<string, string> = { onboarding: "Setting up", needs_review: "Needs review" };

export function StaffHome() {
  const { localSocieties, localEvents, localClaims, demo, navigate, viewSociety } = useApp();
  const [logs, setLogs] = useState<AuditLog[] | null>(null);

  useEffect(() => {
    if (demo) { setLogs(sampleAuditLogs); return; }
    getAuditLogsAction(6).then(setLogs).catch(() => setLogs([]));
  }, [demo]);

  const since = termStart().toISOString();
  const now = new Date().toISOString();
  const soon = upcoming(localEvents);
  const rows = localSocieties
    .map((s) => ({
      society: s,
      held: localEvents.filter((e) => e.societyIds.includes(s.id) && e.startsAt >= since && e.startsAt <= now).length,
      next: soon.find((e) => e.societyIds.includes(s.id)),
      open: localClaims.filter((c) => c.societyId === s.id && (c.status === "submitted" || c.status === "under_review")).length,
    }))
    .sort((a, b) => a.society.name.localeCompare(b.society.name));

  const members = localSocieties.reduce((n, s) => n + s.members, 0);
  const heldTotal = localEvents.filter((e) => e.startsAt >= since && e.startsAt <= now).length;
  const openTotal = rows.reduce((n, r) => n + r.open, 0);

  return (
    <main className="home" id="main">
      <HomeHeader title="Societies this term">
        Since {termStartLabel()}: {localSocieties.length} societies, {members.toLocaleString("en-GB")} members, {heldTotal} events held, {openTotal} {openTotal === 1 ? "claim" : "claims"} open.
      </HomeHeader>

      <section className="home-section" aria-label="Every society">
        {rows.length > 0 ? (
          <div className="home-table-wrap">
            <table className="home-table">
              <thead>
                <tr>
                  <th scope="col">Society</th>
                  <th scope="col" className="num">Members</th>
                  <th scope="col" className="num">Events held</th>
                  <th scope="col">Next event</th>
                  <th scope="col" className="num">Claims open</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ society, held, next, open }) => (
                  <tr key={society.id}>
                    <td className="home-cell-main">
                      <button type="button" className="home-cell-link" onClick={() => viewSociety(society.id)}>{society.name}</button>
                      {STATUS_WORDS[society.status] ? <span className="home-cell-meta home-late">{STATUS_WORDS[society.status]}</span> : null}
                    </td>
                    <td data-label="Members" className="num">{society.members.toLocaleString("en-GB")}</td>
                    <td data-label="Events held" className="num">{held || "–"}</td>
                    <td data-label="Next event">{next ? <>{next.title}<span className="home-cell-meta">{shortDay(next.startsAt)}</span></> : <span className="home-cell-meta">Nothing planned</span>}</td>
                    <td data-label="Claims open" className="num">{open || "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>No societies are set up yet. Add them from Admin.</Empty>
        )}
      </section>

      <Section title="Recent activity" action={<MoreLink onClick={() => navigate("admin")}>See the full log</MoreLink>}>
        {logs === null ? (
          <Empty>Loading the log…</Empty>
        ) : logs.length > 0 ? (
          <ul className="home-list">
            {logs.map((l) => (
              <li key={l.id} className="home-row">
                <span className="home-row-main">
                  <span className="home-row-title">{l.actorName ?? "Someone"} {ACTION_WORDS[l.action] ?? l.action.replace(/_/g, " ")}</span>
                </span>
                <span className="home-row-right home-row-meta">{ago(l.createdAt)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Nothing has been logged yet. Role changes, claim decisions and check-ins show up here.</Empty>
        )}
      </Section>
    </main>
  );
}

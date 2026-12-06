"use client";

import { useApp } from "@/lib/app-context";
import { downloadCsv } from "@/lib/utils";
import { ClaimStatusText, Empty, HomeHeader, Section, daysSince, pounds, termStart } from "./shared";

// UKSSC finance's home: the claims queue, oldest first, with how long each has waited, and
// totals by society. Reviewing happens in the claims view; the export stays here as well.

export function FinanceHome() {
  const { localClaims, localSocieties, claimStatuses, navigate, announce } = useApp();
  const statusOf = (id: string, fallback: (typeof localClaims)[number]["status"]) => claimStatuses[id] ?? fallback;
  const societyName = (id: string) => localSocieties.find((s) => s.id === id)?.name ?? "Unknown society";

  const queue = localClaims
    .filter((c) => ["submitted", "under_review"].includes(statusOf(c.id, c.status)))
    .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
  const total = queue.reduce((sum, c) => sum + c.amount, 0);

  const since = termStart().toISOString().split("T")[0];
  const bySociety = localSocieties
    .map((s) => {
      const mine = localClaims.filter((c) => c.societyId === s.id);
      const sum = (pred: (status: string) => boolean, termOnly = false) =>
        mine.filter((c) => pred(statusOf(c.id, c.status)) && (!termOnly || c.submittedAt >= since)).reduce((n, c) => n + c.amount, 0);
      return {
        id: s.id,
        name: s.name,
        waiting: sum((st) => st === "submitted" || st === "under_review"),
        approved: sum((st) => st === "approved"),
        paid: sum((st) => st === "paid", true),
      };
    })
    .filter((r) => r.waiting || r.approved || r.paid)
    .sort((a, b) => b.waiting - a.waiting || a.name.localeCompare(b.name));

  function exportClaims() {
    downloadCsv("orchid-claims.csv", [
      ["Society", "Claimant", "Purpose", "Amount (GBP)", "Category", "Status", "Submitted", "Receipt"],
      ...localClaims.map((c) => [
        societyName(c.societyId),
        c.claimant,
        c.purpose,
        c.amount.toFixed(2),
        c.budgetCategory ?? "events",
        statusOf(c.id, c.status),
        c.submittedAt,
        c.receiptPath ?? c.receiptName ?? "",
      ]),
    ]);
    announce("Downloaded every claim as a CSV file.");
  }

  return (
    <main className="home" id="main">
      <HomeHeader title="Claims to review">
        {queue.length === 0
          ? "Nothing is waiting."
          : `${queue.length} ${queue.length === 1 ? "claim" : "claims"} waiting, ${pounds(total)} in total.`}
      </HomeHeader>

      <div className="home-actions home-actions--top">
        <button type="button" className="app-button app-button--solid" onClick={() => navigate("claims")}>Open the claims queue</button>
        <button type="button" className="app-button app-button--line" onClick={exportClaims}>Export all claims (CSV)</button>
      </div>

      <section className="home-section" aria-label="Claims waiting, oldest first">
        {queue.length > 0 ? (
          <div className="home-table-wrap">
            <table className="home-table">
              <thead>
                <tr>
                  <th scope="col">Waiting</th>
                  <th scope="col">For</th>
                  <th scope="col">Society</th>
                  <th scope="col" className="num">Amount</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {queue.map((c) => {
                  const days = daysSince(c.submittedAt);
                  return (
                    <tr key={c.id}>
                      <td data-label="Waiting" className={days >= 14 ? "home-late" : undefined}>{days === 0 ? "Today" : days === 1 ? "1 day" : `${days} days`}</td>
                      <td className="home-cell-main">{c.purpose}<span className="home-cell-meta">{c.claimant}</span></td>
                      <td data-label="Society">{societyName(c.societyId)}</td>
                      <td data-label="Amount" className="num">{pounds(c.amount)}</td>
                      <td data-label="Status"><ClaimStatusText status={statusOf(c.id, c.status)} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>No claims are waiting. New ones appear here as committees send them.</Empty>
        )}
      </section>

      <Section title="By society">
        {bySociety.length > 0 ? (
          <div className="home-table-wrap">
            <table className="home-table">
              <thead>
                <tr>
                  <th scope="col">Society</th>
                  <th scope="col" className="num">Waiting</th>
                  <th scope="col" className="num">Approved, not paid</th>
                  <th scope="col" className="num">Paid this term</th>
                </tr>
              </thead>
              <tbody>
                {bySociety.map((r) => (
                  <tr key={r.id}>
                    <td className="home-cell-main">{r.name}</td>
                    <td data-label="Waiting" className="num">{r.waiting ? pounds(r.waiting) : "–"}</td>
                    <td data-label="Approved, not paid" className="num">{r.approved ? pounds(r.approved) : "–"}</td>
                    <td data-label="Paid this term" className="num">{r.paid ? pounds(r.paid) : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>No society has claimed anything yet.</Empty>
        )}
      </Section>
    </main>
  );
}

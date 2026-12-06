"use client";

import { CheckCircle, DownloadSimple, FileArrowUp, Note, Receipt, Warning } from "@phosphor-icons/react";
import { useState } from "react";
import { z } from "zod";
import { useApp } from "@/lib/app-context";
import { attachReceiptAction, reviewClaimAction, submitClaimAction } from "@/lib/actions";
import { RECEIPT_ACCEPT, RECEIPT_MAX_BYTES, RECEIPT_SUGGEST_COMPRESS_BYTES, canCompress, formatSize, isHeic, receiptKind, receiptPath, receiptProblem } from "@/lib/receipts";
import { compressImage, toJpgCopy } from "@/lib/compress-image";
import { createClient } from "@/lib/supabase";
import type { BudgetCategory, ClaimStatus, ReimbursementClaim } from "@/lib/types";
import { downloadCsv } from "@/lib/utils";
import { LIMITS } from "@/lib/limits";
import { PageHeader } from "@/components/ui/primitives";

const claimSchema = z.object({
  purpose: z.string().trim().min(3, "Purpose must be at least 3 characters"),
  amount: z.coerce.number().positive("Amount must be greater than zero").finite("Enter a valid number"),
});

const STATUS_STYLES: Record<ClaimStatus, { bg: string; color: string; label: string }> = {
  submitted:    { bg: "#f0f4ff", color: "#3b4dc8", label: "Submitted" },
  under_review: { bg: "#fff8e1", color: "#b45309", label: "Under Review" },
  approved:     { bg: "#f0fdf4", color: "#15803d", label: "Approved" },
  rejected:     { bg: "#fef2f2", color: "#b91c1c", label: "Rejected" },
  paid:         { bg: "var(--secondary-container)", color: "var(--on-secondary-container)", label: "Paid" },
};

const BUDGET_CATEGORIES: { value: BudgetCategory; label: string }[] = [
  { value: "events",       label: "Events" },
  { value: "welfare",      label: "Welfare" },
  { value: "sponsorship",  label: "Sponsorship" },
  { value: "operations",   label: "Operations" },
  { value: "grants",       label: "Grants" },
];

function StatusPill({ status }: { status: ClaimStatus }) {
  const s = STATUS_STYLES[status] ?? STATUS_STYLES.submitted;
  return (
    <span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", padding: "3px 10px", borderRadius: 999, background: s.bg, color: s.color }}>
      {s.label}
    </span>
  );
}

function ClaimRow({
  claim,
  canReview,
  onReview,
}: {
  claim: ReimbursementClaim;
  canReview: boolean;
  onReview: (id: string, status: ClaimStatus, notes?: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [reviewNotes, setReviewNotes] = useState(claim.reviewerNotes ?? "");
  const [saving, setSaving] = useState(false);

  async function handleReview(status: ClaimStatus) {
    setSaving(true);
    await onReview(claim.id, status, reviewNotes || undefined);
    setSaving(false);
    setExpanded(false);
  }

  return (
    <>
      <tr
        style={{ cursor: canReview ? "pointer" : "default" }}
        onClick={() => canReview && setExpanded((v) => !v)}
      >
        <td>{claim.claimant}</td>
        <td style={{ maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {claim.purpose}
        </td>
        <td style={{ fontVariantNumeric: "tabular-nums" }}>GBP {claim.amount.toFixed(2)}</td>
        <td>
          <span style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", padding: "2px 7px", borderRadius: 999, background: "var(--primary-soft)", color: "var(--primary-ink)" }}>
            {claim.budgetCategory ?? "events"}
          </span>
        </td>
        <td><StatusPill status={claim.status} /></td>
        <td>
          {claim.receiptPath ? (
            <a
              href={claim.receiptPath}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              style={{ fontSize: 12, color: "var(--primary)", fontWeight: 600 }}
            >
              View
            </a>
          ) : (
            <span style={{ fontSize: 12, color: "var(--muted)" }}>{claim.receiptName || "—"}</span>
          )}
        </td>
      </tr>
      {expanded && canReview && (
        <tr>
          <td colSpan={6} style={{ padding: "12px 16px", background: "var(--surface-container)", borderTop: "none" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)" }}>
                Reviewer notes
                <textarea
                  value={reviewNotes}
                  maxLength={LIMITS.reviewerNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Add notes visible to the claimant…"
                  rows={2}
                  style={{ width: "100%", marginTop: 4, padding: "8px 10px", border: "1.5px solid var(--outline-variant)", borderRadius: 8, fontSize: 13, resize: "vertical", boxSizing: "border-box" }}
                />
              </label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {(["under_review", "approved", "rejected", "paid"] as ClaimStatus[]).filter(
                  (s) => s !== claim.status
                ).map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={saving}
                    onClick={() => handleReview(s)}
                    style={{
                      padding: "6px 14px",
                      fontSize: 12,
                      fontWeight: 700,
                      borderRadius: 8,
                      border: "1.5px solid",
                      cursor: "pointer",
                      borderColor: STATUS_STYLES[s].color,
                      color: STATUS_STYLES[s].color,
                      background: STATUS_STYLES[s].bg,
                    }}
                  >
                    {saving ? "Saving…" : `Mark ${STATUS_STYLES[s].label}`}
                  </button>
                ))}
              </div>
              {claim.reviewerNotes && (
                <p style={{ fontSize: 12, color: "var(--muted)", margin: 0 }}>
                  <Note size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: 4 }} />
                  Previous note: {claim.reviewerNotes}
                </p>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export function ClaimsView() {
  const { localClaims, setLocalClaims, claimStatuses, setClaimStatuses, announce, currentUser, can } = useApp();
  const [purpose, setPurpose] = useState("");
  const [amount, setAmount] = useState("");
  const [budgetCategory, setBudgetCategory] = useState<BudgetCategory>("events");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  // A photo that's too big, or that could be smaller, and can be compressed here
  const [compressible, setCompressible] = useState<File | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [receiptNote, setReceiptNote] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<{ purpose?: string; amount?: string; receipt?: string }>({});
  const [submitting, setSubmitting] = useState(false);

  const canReview = currentUser.role === "finance_reviewer" || currentUser.role === "super_admin" || currentUser.role === "ukssc_staff";
  const canSubmit = can("submit_claims");

  async function uploadReceipt(file: File, claimId: string) {
    const supabase = createClient();
    const kind = receiptKind(file);
    if (!supabase || !kind) throw new Error("Can't upload this receipt.");
    const path = receiptPath(currentUser.id, claimId, kind.ext);
    const { error } = await supabase.storage.from("receipts").upload(path, file, { contentType: kind.contentType });
    if (error) throw error;
    await attachReceiptAction(claimId, path, file.name);
  }

  async function chooseReceipt(picked: File | null) {
    setReceiptNote(null);
    let file = picked;
    // iPhone photos become JPGs, so finance can open them on any computer. If this browser can't
    // read HEIC, the original goes as it is.
    if (file && isHeic(file) && file.size > 0) {
      setReceiptNote("Getting your photo ready…");
      setCompressing(true);
      try {
        file = await toJpgCopy(file, RECEIPT_MAX_BYTES);
      } catch {
        // keep the HEIC
      } finally {
        setCompressing(false);
      }
    }
    setReceiptNote(file && picked && file !== picked ? "Changed from an iPhone photo (HEIC) to a JPG, so it opens on any computer." : null);
    const tooBig = !!file && file.size > RECEIPT_MAX_BYTES && canCompress(file);
    const problem = !file
      ? null
      : tooBig
        ? `This photo is ${formatSize(file.size)}, and receipts can be up to 10 MB. Compress it here, or choose a smaller file.`
        : receiptProblem(file);
    setFormErrors((errors) => ({ ...errors, receipt: problem ?? undefined }));
    setReceiptFile(problem ? null : file);
    setCompressible(file && canCompress(file) && (tooBig || (!problem && file.size > RECEIPT_SUGGEST_COMPRESS_BYTES)) ? file : null);
  }

  async function compressReceipt() {
    if (!compressible) return;
    const original = compressible;
    setCompressing(true);
    try {
      const smaller = await compressImage(original, RECEIPT_MAX_BYTES);
      if (smaller.size >= original.size) {
        setReceiptNote("That photo is already as small as it goes.");
      } else {
        setReceiptFile(smaller);
        setReceiptNote(`Compressed from ${formatSize(original.size)} to ${formatSize(smaller.size)}.`);
        announce(`Receipt compressed to ${formatSize(smaller.size)}.`);
      }
      setFormErrors((errors) => ({ ...errors, receipt: undefined }));
      setCompressible(null);
    } catch {
      setFormErrors((errors) => ({ ...errors, receipt: "This photo can’t be compressed in this browser. Save it as a JPG and choose it again." }));
    } finally {
      setCompressing(false);
    }
  }

  async function submitClaim() {
    if (!canSubmit) {
      announce("Your account type does not have permission to submit claims.");
      return;
    }
    const result = claimSchema.safeParse({ purpose, amount });
    if (!result.success) {
      const fieldErrors = result.error.flatten().fieldErrors;
      setFormErrors({ purpose: fieldErrors.purpose?.[0], amount: fieldErrors.amount?.[0] });
      announce("Fix the errors below before submitting.");
      return;
    }

    if (!currentUser.societyId) {
      announce("You must be affiliated with a society to submit a claim.");
      return;
    }

    setFormErrors({});
    setSubmitting(true);
    const today = new Date().toISOString().slice(0, 10);
    const receiptName = receiptFile?.name ?? "receipt";

    // Optimistic local entry with temp id
    const tempId = `claim-${Date.now()}`;
    const optimistic: ReimbursementClaim = {
      id: tempId,
      claimant: currentUser.name,
      claimantId: currentUser.id,
      societyId: currentUser.societyId,
      amount: result.data.amount,
      purpose: result.data.purpose,
      status: "submitted",
      submittedAt: today,
      receiptName,
      budgetCategory,
    };
    setLocalClaims([optimistic, ...localClaims]);
    setPurpose("");
    setAmount("");
    setReceiptFile(null);
    setCompressible(null);
    setReceiptNote(null);
    announce("Submitting claim…");

    try {
      // Persist claim first to get the real ID
      const saved = await submitClaimAction(
        { claimant: currentUser.name, societyId: currentUser.societyId, amount: result.data.amount, purpose: result.data.purpose, receiptName, budgetCategory },
        currentUser.id,
      );

      // Upload the receipt straight to storage, then attach it to the claim
      if (receiptFile && saved.id) {
        await uploadReceipt(receiptFile, saved.id).catch(() => {
          announce("Claim saved — receipt upload failed. You can re-attach it later.");
        });
      }

      // Swap temp optimistic entry for the real saved row
      setLocalClaims(localClaims.map((c) => c.id === tempId ? saved : c));
      announce("Reimbursement claim submitted to UKSSC finance.");
    } catch {
      announce("Failed to submit claim — please try again.");
      setLocalClaims(localClaims.filter((c) => c.id !== tempId));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReview(claimId: string, newStatus: ClaimStatus, notes?: string) {
    setClaimStatuses({ ...claimStatuses, [claimId]: newStatus });
    setLocalClaims(localClaims.map((c) =>
      c.id === claimId ? { ...c, status: newStatus, reviewerNotes: notes ?? c.reviewerNotes } : c
    ));
    await reviewClaimAction(claimId, newStatus, notes).catch(console.error);
    announce(`Claim marked ${newStatus.replace(/_/g, " ")}.`);
  }

  function exportClaims() {
    downloadCsv("project-orchid-reimbursements.csv", [
      ["Claimant", "Purpose", "Amount", "Category", "Status", "Submitted", "Receipt"],
      ...localClaims.map((c) => [
        c.claimant,
        c.purpose,
        c.amount.toFixed(2),
        c.budgetCategory ?? "events",
        claimStatuses[c.id] ?? c.status,
        c.submittedAt,
        c.receiptPath ?? c.receiptName ?? "",
      ])
    ]);
    announce("Claims CSV generated.");
  }

  const claimsToShow = canReview
    ? localClaims
    : localClaims.filter((c) => c.claimantId === currentUser.id || c.claimant === currentUser.name);

  const openCount = localClaims.filter((c) => ["submitted", "under_review"].includes(claimStatuses[c.id] ?? c.status)).length;

  return (
    <main className="stitch-main">
      <PageHeader
        title="Reimbursements Portal"
        copy="Submit receipts, route claims to UKSSC finance and track paid status."
        action="Export CSV"
        onAction={exportClaims}
      />

      {canReview && openCount > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 16px", borderRadius: 10, background: "#fff8e1", color: "#b45309", fontSize: 13, fontWeight: 600, marginBottom: 20 }}>
          <Warning size={16} weight="fill" />
          {openCount} claim{openCount !== 1 ? "s" : ""} awaiting review — click a row to open the review panel.
        </div>
      )}

      <section className="two-column">
        <article className="stitch-card table-card" style={{ overflow: "auto" }}>
          <div className="section-row">
            <h3><Receipt size={17} style={{ display: "inline", verticalAlign: "middle" }} /> {canReview ? "All Claims" : "My Claims"}</h3>
            <button className="text-action" type="button" onClick={exportClaims}>
              <DownloadSimple size={16} /> Export
            </button>
          </div>
          {claimsToShow.length === 0 ? (
            <p style={{ color: "var(--muted)", padding: "16px 0", fontSize: 14 }}>No claims yet. Submit one using the form.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Claimant</th>
                  <th>Purpose</th>
                  <th>Amount</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Receipt</th>
                </tr>
              </thead>
              <tbody>
                {claimsToShow.map((claim) => (
                  <ClaimRow
                    key={claim.id}
                    claim={{ ...claim, status: (claimStatuses[claim.id] as ClaimStatus) ?? claim.status }}
                    canReview={canReview}
                    onReview={handleReview}
                  />
                ))}
              </tbody>
            </table>
          )}
        </article>

        {canSubmit && (
          <article className="stitch-card">
            <h3>Submit Claim</h3>
            <form className="stitch-form" onSubmit={(e) => { e.preventDefault(); submitClaim(); }}>
              <label>
                Purpose *
                <input
                  value={purpose}
                  maxLength={LIMITS.claimPurpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="Event supplies, venue hire…"
                  aria-describedby={formErrors.purpose ? "err-purpose" : undefined}
                />
                {formErrors.purpose && <span id="err-purpose" className="field-error">{formErrors.purpose}</span>}
              </label>
              <label>
                Amount (£) *
                <input
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="86.40"
                  inputMode="decimal"
                  aria-describedby={formErrors.amount ? "err-amount" : undefined}
                />
                {formErrors.amount && <span id="err-amount" className="field-error">{formErrors.amount}</span>}
              </label>
              <label>
                Budget Category
                <select value={budgetCategory} onChange={(e) => setBudgetCategory(e.target.value as BudgetCategory)}>
                  {BUDGET_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </label>
              <label>
                Receipt (PDF or photo, up to 10 MB)
                <input
                  type="file"
                  accept={RECEIPT_ACCEPT}
                  onChange={(e) => chooseReceipt(e.target.files?.[0] ?? null)}
                  aria-describedby={formErrors.receipt ? "err-receipt" : undefined}
                />
                {formErrors.receipt && <span id="err-receipt" className="field-error">{formErrors.receipt}</span>}
                {receiptFile && (
                  <span style={{ fontSize: 11, color: "var(--primary)", marginTop: 4, display: "block" }}>
                    <CheckCircle size={12} style={{ display: "inline", verticalAlign: "middle" }} /> {receiptFile.name} ({formatSize(receiptFile.size)})
                  </span>
                )}
                {receiptNote && <span role="status" style={{ fontSize: 11, color: "var(--muted)", marginTop: 4, display: "block" }}>{receiptNote}</span>}
              </label>
              {compressible && (
                <button type="button" className="stitch-secondary-muted" onClick={compressReceipt} disabled={compressing} style={{ alignSelf: "flex-start" }}>
                  {compressing
                    ? "Compressing…"
                    : compressible.size > RECEIPT_MAX_BYTES
                      ? "Compress it here"
                      : `Make it smaller (${formatSize(compressible.size)} now)`}
                </button>
              )}
              <button
                className="stitch-secondary full"
                type="submit"
                disabled={submitting || compressing}
              >
                <FileArrowUp size={16} />
                {submitting ? "Submitting…" : "Submit Claim"}
              </button>
            </form>
          </article>
        )}
      </section>
    </main>
  );
}

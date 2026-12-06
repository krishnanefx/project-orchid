"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useApp } from "@/lib/app-context";
import { deleteMyAccountAction, getMyNeedsAction, saveMyNeedsAction, updateProfileAction } from "@/lib/actions";
import { PRIVACY_VERSION } from "@/lib/auth-copy";
import { LIMITS } from "@/lib/limits";
import { Empty, HomeHeader, Section, dateLabel } from "@/components/views/home/shared";

// Settings: your details, your dietary and accessibility needs (kept only with your consent,
// UK GDPR special category data), your password, and deleting your account.

const ROLE_LABELS: Record<string, string> = {
  student_member: "Student",
  society_admin: "Society committee",
  ukssc_staff: "UKSSC staff",
  finance_reviewer: "UKSSC finance",
  super_admin: "Super admin",
  alumni: "Alum",
  sponsor: "Sponsor",
};

const STUDY_YEARS = ["1st year", "2nd year", "3rd year", "4th year", "Masters", "PhD", "Other"];

const messageOf = (err: unknown) => (err instanceof Error && err.message ? err.message : "Try again.");

export function SettingsView() {
  const { currentUser, setCurrentUser, localSocieties, announce, demo } = useApp();
  const signedIn = !demo && !!currentUser.id;
  const society = localSocieties.find((s) => s.id === currentUser.societyId);

  return (
    <main className="home" id="main">
      <HomeHeader title="Settings">
        {currentUser.email ? `${currentUser.email} · ` : ""}
        {ROLE_LABELS[currentUser.role] ?? currentUser.role}
        {society ? ` · ${society.name}` : ""}
      </HomeHeader>

      <DetailsForm key={currentUser.id || "demo"} signedIn={signedIn} onSaved={(patch) => setCurrentUser({ ...currentUser, ...patch })} announce={announce} />
      <NeedsForm signedIn={signedIn} announce={announce} />

      <Section title="Password">
        <p className="home-body">Choose a new password for your account.</p>
        <div className="home-actions">
          <a className="app-button app-button--line" href="/reset-password">Change your password</a>
        </div>
      </Section>

      <DeleteAccount signedIn={signedIn} />
    </main>
  );
}

function DetailsForm({ signedIn, onSaved, announce }: { signedIn: boolean; onSaved: (patch: { name: string; course?: string; year?: string }) => void; announce: (m: string) => void }) {
  const { currentUser } = useApp();
  const [name, setName] = useState(currentUser.name);
  const [course, setCourse] = useState(currentUser.course ?? "");
  const [year, setYear] = useState(currentUser.year ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) { setError("Write your name."); document.getElementById("set-name")?.focus(); return; }
    setError("");
    setSaving(true);
    try {
      if (signedIn) await updateProfileAction(currentUser.id, { fullName: name.trim(), course: course.trim() || undefined, studyYear: year || undefined });
      onSaved({ name: name.trim(), course: course.trim() || undefined, year: year || undefined });
      announce("Saved your details.");
    } catch (err) {
      setError(`Your details weren’t saved. ${messageOf(err)}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Section title="Your details">
      <form className="app-form app-form--boxless" onSubmit={save} noValidate>
        <div className="app-field">
          <label htmlFor="set-name">Name</label>
          <input id="set-name" className="app-input" value={name} maxLength={LIMITS.name} onChange={(e) => setName(e.target.value)} autoComplete="name" aria-invalid={!!error && !name.trim()} />
        </div>
        <div className="app-form-row">
          <div className="app-field">
            <label htmlFor="set-course">Course</label>
            <input id="set-course" className="app-input" value={course} maxLength={LIMITS.course} onChange={(e) => setCourse(e.target.value)} />
          </div>
          <div className="app-field">
            <label htmlFor="set-year">Year of study</label>
            <select id="set-year" className="app-input" value={year} onChange={(e) => setYear(e.target.value)}>
              <option value="">Not given</option>
              {STUDY_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        </div>
        {error ? <p className="app-error" role="alert">{error}</p> : null}
        <div className="home-actions">
          <button type="submit" className="app-button app-button--solid" disabled={saving}>{saving ? "Saving…" : "Save your details"}</button>
        </div>
      </form>
    </Section>
  );
}

function NeedsForm({ signedIn, announce }: { signedIn: boolean; announce: (m: string) => void }) {
  const [loaded, setLoaded] = useState(!signedIn);
  const [dietary, setDietary] = useState("");
  const [accessibility, setAccessibility] = useState("");
  const [consentedAt, setConsentedAt] = useState<string | undefined>();
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!signedIn) return;
    getMyNeedsAction()
      .then((n) => { setDietary(n.dietaryNeeds); setAccessibility(n.accessibilityNeeds); setConsentedAt(n.consentedAt); })
      .catch(() => setError("Your needs didn’t load. Reload the page to try again."))
      .finally(() => setLoaded(true));
  }, [signedIn]);

  const anything = !!(dietary.trim() || accessibility.trim());

  async function save(e: FormEvent) {
    e.preventDefault();
    if (anything && !consent) { setError("Tick the box to agree, or clear both boxes."); document.getElementById("needs-consent")?.focus(); return; }
    setError("");
    setSaving(true);
    try {
      if (signedIn) await saveMyNeedsAction({ dietaryNeeds: dietary, accessibilityNeeds: accessibility, consent, policyVersion: PRIVACY_VERSION });
      setConsentedAt(anything ? new Date().toISOString() : undefined);
      setConsent(false);
      announce(anything ? "Saved your needs." : "Cleared your needs.");
    } catch (err) {
      setError(`Your needs weren’t saved. ${messageOf(err)}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Section title="Dietary and accessibility needs">
      {!loaded ? (
        <Empty>Loading…</Empty>
      ) : (
        <form className="app-form app-form--boxless" onSubmit={save} noValidate>
          <p className="app-hint">
            Optional. If you give them, only you, UKSSC staff and your society’s committee can see them, so events can cater for you. Clear both boxes and save to remove them.{" "}
            <a className="home-inline-link" href="/privacy" target="_blank" rel="noopener">How Orchid keeps them</a>
          </p>
          <div className="app-field">
            <label htmlFor="needs-dietary">Dietary needs</label>
            <input id="needs-dietary" className="app-input" value={dietary} maxLength={500} onChange={(e) => setDietary(e.target.value)} />
          </div>
          <div className="app-field">
            <label htmlFor="needs-access">Accessibility needs</label>
            <input id="needs-access" className="app-input" value={accessibility} maxLength={500} onChange={(e) => setAccessibility(e.target.value)} />
          </div>
          {anything && (
            <div className="app-check">
              <input id="needs-consent" type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <label htmlFor="needs-consent">
                I agree that Orchid keeps these needs so events can cater for me. I can clear them at any time.
                {consentedAt ? ` (You last agreed on ${dateLabel(consentedAt)}.)` : ""}
              </label>
            </div>
          )}
          {error ? <p className="app-error" role="alert">{error}</p> : null}
          <div className="home-actions">
            <button type="submit" className="app-button app-button--line" disabled={saving}>{saving ? "Saving…" : anything ? "Save your needs" : "Save"}</button>
          </div>
        </form>
      )}
    </Section>
  );
}

function DeleteAccount({ signedIn }: { signedIn: boolean }) {
  const { announce } = useApp();
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    if (!signedIn) { announce("This is sample data, so there’s no account to delete."); setAsking(false); return; }
    setDeleting(true);
    setError("");
    try {
      await deleteMyAccountAction();
      // A full page load, so nothing of the account stays in memory
      window.location.assign("/");
    } catch (err) {
      setError(`Your account wasn’t deleted. ${messageOf(err)}`);
      setDeleting(false);
    }
  }

  return (
    <Section title="Delete your account">
      <p className="home-body">
        Deleting your account removes your profile, society memberships, RSVPs and forum replies straight away, and can’t be undone. Threads you started stay for other people’s replies, without your name or text. Expense claims you made are kept for 6 years, as UK rules for financial records require.
      </p>
      {asking ? (
        <div className="home-actions">
          <button type="button" className="app-button app-button--danger" onClick={remove} disabled={deleting}>{deleting ? "Deleting…" : "Yes, delete my account"}</button>
          <button type="button" className="app-text-button" onClick={() => setAsking(false)} disabled={deleting}>Keep my account</button>
        </div>
      ) : (
        <div className="home-actions">
          <button type="button" className="app-button app-button--line app-button--line-danger" onClick={() => setAsking(true)}>Delete my account</button>
        </div>
      )}
      {error ? <p className="app-error" role="alert">{error}</p> : null}
    </Section>
  );
}

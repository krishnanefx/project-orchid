"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { useApp, type SocietyAdminTab } from "@/lib/app-context";
import { createEventAction, getSocietyMembersAction, updateEventAction, updateSocietyAction } from "@/lib/actions";
import { universities } from "@/lib/data";
import { sampleMembersFor } from "@/lib/sample-data";
import type { MemberRow, OrchidEvent, Society } from "@/lib/types";
import { LIMITS } from "@/lib/limits";
import { Empty, HomeHeader, InviteLink, Section, dateLabel, finished, shortDay, timeOf, upcoming } from "@/components/views/home/shared";

// Manage society: for a society's committee (role society_admin, their own society) and for
// UKSSC staff (any society, opened from Admin). Three tabs: what the society page says, the
// society's events (add, edit, open check-in), and who has joined. Changes are reported as saved
// only once the database has them.

const TABS: { id: SocietyAdminTab; label: string }[] = [
  { id: "profile", label: "Society page" },
  { id: "events", label: "Events" },
  { id: "members", label: "Members" },
];

export function SocietyAdmin() {
  const { currentUser, viewAs, currentSocietyId, localSocieties, societyAdminTab, viewSociety } = useApp();
  const [tab, setTab] = useState<SocietyAdminTab>(societyAdminTab);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // The home screen and the sidebar can ask for a tab while this screen is open
  useEffect(() => { setTab(societyAdminTab); }, [societyAdminTab]);

  const role = viewAs ?? currentUser.role;
  const isStaff = role === "super_admin" || role === "ukssc_staff";
  // Staff manage whichever society they opened from Admin; a committee manages its own
  const societyId = isStaff && currentSocietyId ? currentSocietyId : currentUser.societyId;
  const society = localSocieties.find((s) => s.id === societyId);
  // Who may edit is decided by role, as the database does (0009), not by the committee list
  const canManage = !!society && (isStaff || (role === "society_admin" && currentUser.societyId === society.id));

  if (!society) {
    return (
      <main className="home" id="main">
        <HomeHeader title="Manage society">
          Your account isn’t linked to a society yet. Ask UKSSC staff to link it, then you can manage it here.
        </HomeHeader>
      </main>
    );
  }

  if (!canManage) {
    return (
      <main className="home" id="main">
        <HomeHeader title={society.name}>
          Only the society’s committee can change its page, events and member list. If you’re on the committee, ask UKSSC staff to give you committee access.
        </HomeHeader>
        <div className="home-actions home-actions--top">
          <button type="button" className="app-button app-button--line" onClick={() => viewSociety(society.id)}>See the society page</button>
        </div>
      </main>
    );
  }

  const university = universities.find((u) => u.id === (society.universitySlug || society.universityId));

  // Arrow keys move between tabs, as in any tab list
  function onTabKey(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const last = TABS.length - 1;
    const next =
      e.key === "ArrowRight" ? (i === last ? 0 : i + 1)
      : e.key === "ArrowLeft" ? (i === 0 ? last : i - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : -1;
    if (next < 0) return;
    e.preventDefault();
    setTab(TABS[next].id);
    tabRefs.current[next]?.focus();
  }

  return (
    <main className="home" id="main">
      <HomeHeader title={society.name}>
        {university ? `${university.name} · ` : ""}
        {society.members.toLocaleString("en-GB")} members ·{" "}
        <button type="button" className="home-inline-link" onClick={() => viewSociety(society.id)}>See the society page</button>
      </HomeHeader>

      <div className="app-tabs" role="tablist" aria-label="Manage society">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => { tabRefs.current[i] = el; }}
            id={`tab-${t.id}`}
            type="button"
            role="tab"
            className="app-tab"
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => onTabKey(e, i)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="app-panel" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "profile" && <PageTab key={society.id} society={society} />}
        {tab === "events" && <EventsTab society={society} />}
        {tab === "members" && <MembersTab society={society} />}
      </div>
    </main>
  );
}

// ── Form pieces ─────────────────────────────────────────────────────────────────────────────

/** A label, an optional hint and error, and the field itself (given the ids to describe it by). */
function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: (describedBy: string | undefined) => ReactNode }) {
  const describedBy = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div className="app-field">
      <label htmlFor={id}>{label}</label>
      {hint ? <p className="app-hint" id={`${id}-hint`}>{hint}</p> : null}
      {children(describedBy)}
      {error ? <p className="app-error" id={`${id}-error`}>{error}</p> : null}
    </div>
  );
}

const messageOf = (err: unknown) => (err instanceof Error && err.message ? err.message : "Try again.");

// ── Society page ────────────────────────────────────────────────────────────────────────────

type Person = { name: string; role: string };

/** Committee entries are stored as "Name|Role". */
const toPeople = (committee: string[]): Person[] =>
  committee.map((entry) => {
    const [name, role = ""] = entry.split("|");
    return { name: name.trim(), role: role.trim() };
  });

function PageTab({ society }: { society: Society }) {
  const { demo, updateSociety, announce } = useApp();
  const [name, setName] = useState(society.name);
  const [description, setDescription] = useState(society.description);
  const [bio, setBio] = useState(society.bio ?? "");
  const [founded, setFounded] = useState(society.foundedYear ? String(society.foundedYear) : "");
  const [tags, setTags] = useState((society.tags ?? []).join(", "));
  const [links, setLinks] = useState<string[]>(society.links.length ? [...society.links] : [""]);
  const [people, setPeople] = useState<Person[]>(society.committee.length ? toPeople(society.committee) : [{ name: "", role: "" }]);
  const [errors, setErrors] = useState<{ name?: string; founded?: string }>({});
  const [failed, setFailed] = useState("");
  const [saving, setSaving] = useState(false);

  const thisYear = new Date().getFullYear();

  async function save(e: FormEvent) {
    e.preventDefault();
    const year = founded.trim() ? Number(founded.trim()) : undefined;
    const found: typeof errors = {};
    if (!name.trim()) found.name = "Add the society’s name.";
    if (year !== undefined && (!Number.isInteger(year) || year < 1900 || year > thisYear)) found.founded = `Give a year between 1900 and ${thisYear}, or leave it empty.`;
    setErrors(found);
    if (found.name) { document.getElementById("soc-name")?.focus(); return; }
    if (found.founded) { document.getElementById("soc-year")?.focus(); return; }

    const patch: Partial<Society> = {
      name: name.trim(),
      description: description.trim(),
      bio: bio.trim(),
      foundedYear: year,
      tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
      links: links.map((l) => l.trim()).filter(Boolean),
      committee: people
        .filter((p) => p.name.trim())
        .map((p) => (p.role.trim() ? `${p.name.trim()}|${p.role.trim()}` : p.name.trim())),
    };

    setFailed("");
    setSaving(true);
    try {
      if (!demo) await updateSocietyAction(society.id, patch);
      updateSociety(society.id, patch);
      announce("Saved. The society page shows the changes now.");
    } catch (err) {
      setFailed(`Your changes weren’t saved. ${messageOf(err)}`);
    } finally {
      setSaving(false);
    }
  }

  const setPerson = (i: number, patch: Partial<Person>) => setPeople(people.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  return (
    <form className="app-form" onSubmit={save} noValidate>
      <Field id="soc-name" label="Name" error={errors.name}>
        {(d) => <input id="soc-name" className="app-input" value={name} maxLength={LIMITS.societyName} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} aria-describedby={d} autoComplete="off" />}
      </Field>

      <Field id="soc-line" label="One line about the society" hint="Shown under its name in the societies list.">
        {(d) => <input id="soc-line" className="app-input" value={description} maxLength={160} onChange={(e) => setDescription(e.target.value)} aria-describedby={d} />}
      </Field>

      <Field id="soc-about" label="About" hint="The main text on the society page: what you do, and who it’s for.">
        {(d) => <textarea id="soc-about" className="app-input" rows={6} value={bio} maxLength={LIMITS.societyAbout} onChange={(e) => setBio(e.target.value)} aria-describedby={d} />}
      </Field>

      <Field id="soc-year" label="Year founded" error={errors.founded}>
        {(d) => <input id="soc-year" className="app-input app-input--short" inputMode="numeric" value={founded} onChange={(e) => setFounded(e.target.value)} aria-invalid={!!errors.founded} aria-describedby={d} />}
      </Field>

      <Field id="soc-tags" label="Tags" hint="Separate them with commas, for example: Food, Sport, Careers. The societies list shows the first three.">
        {(d) => <input id="soc-tags" className="app-input" value={tags} maxLength={LIMITS.tags} onChange={(e) => setTags(e.target.value)} aria-describedby={d} />}
      </Field>

      <fieldset className="app-fieldset" aria-describedby="soc-links-hint">
        <legend>Links</legend>
        <p className="app-hint" id="soc-links-hint">Instagram, Linktree or your website.</p>
        {links.map((link, i) => (
          <div key={i} className="app-line-item">
            <input className="app-input" aria-label={`Link ${i + 1}`} value={link} maxLength={LIMITS.link} placeholder="instagram.com/yoursoc" onChange={(e) => setLinks(links.map((l, j) => (j === i ? e.target.value : l)))} />
            <button type="button" className="app-text-button" onClick={() => setLinks(links.filter((_, j) => j !== i))} aria-label={`Remove link ${i + 1}`}>Remove</button>
          </div>
        ))}
        <div>
          <button type="button" className="app-text-button" onClick={() => setLinks([...links, ""])}>Add a link</button>
        </div>
      </fieldset>

      <fieldset className="app-fieldset" aria-describedby="soc-committee-hint">
        <legend>Committee</legend>
        <p className="app-hint" id="soc-committee-hint">Shown on the society page. Being on this list doesn’t give anyone access to Manage society: UKSSC staff do that.</p>
        {people.map((p, i) => (
          <div key={i} className="app-person">
            <input className="app-input" aria-label={`Committee member ${i + 1}, name`} placeholder="Name" maxLength={LIMITS.committeeName} value={p.name} onChange={(e) => setPerson(i, { name: e.target.value })} />
            <input className="app-input" aria-label={`Committee member ${i + 1}, role`} placeholder="Role, such as President" maxLength={LIMITS.committeeRole} value={p.role} onChange={(e) => setPerson(i, { role: e.target.value })} />
            <button type="button" className="app-text-button" onClick={() => setPeople(people.filter((_, j) => j !== i))} aria-label={`Remove committee member ${i + 1}`}>Remove</button>
          </div>
        ))}
        <div>
          <button type="button" className="app-text-button" onClick={() => setPeople([...people, { name: "", role: "" }])}>Add a person</button>
        </div>
      </fieldset>

      <div className="app-field">
        <p className="app-legend">Photos</p>
        <p className="app-hint">Orchid can’t upload photos yet, so the society page keeps the logo and photos it has now.</p>
      </div>

      {failed ? <p className="app-error" role="alert">{failed}</p> : null}
      <div className="home-actions">
        <button type="submit" className="app-button app-button--solid" disabled={saving}>{saving ? "Saving…" : "Save the society page"}</button>
      </div>
    </form>
  );
}

// ── Events ──────────────────────────────────────────────────────────────────────────────────

function EventsTab({ society }: { society: Society }) {
  const { localEvents, openCheckIn } = useApp();
  const [editing, setEditing] = useState<string | null>(null); // an event id, or "new"

  const ours = localEvents.filter((e) => e.societyIds.includes(society.id));
  const coming = upcoming(ours);
  const past = finished(ours).slice(0, 10);
  const editingEvent = editing && editing !== "new" ? ours.find((e) => e.id === editing) : undefined;

  const day = (e: OrchidEvent) => (
    <span className="home-day">
      <span>{shortDay(e.startsAt).split(" ")[0]}</span>
      <span>{shortDay(e.startsAt).split(" ").slice(1).join(" ")}</span>
    </span>
  );

  return (
    <>
      {editing ? (
        <EventForm key={editing} society={society} event={editingEvent} onDone={() => setEditing(null)} />
      ) : (
        <div className="home-actions home-actions--first">
          <button type="button" className="app-button app-button--solid" onClick={() => setEditing("new")}>Add an event</button>
        </div>
      )}

      <Section title="Coming up">
        {coming.length > 0 ? (
          <ul className="home-list">
            {coming.map((e) => {
              const full = e.rsvps >= e.capacity || e.status === "waitlist";
              return (
                <li key={e.id} className="home-row home-row--event">
                  {day(e)}
                  <span className="home-row-main">
                    <span className="home-row-title">{e.title}</span>
                    <span className="home-row-meta">{timeOf(e.startsAt)} · {e.location}</span>
                    <span className="home-row-meta">{e.rsvps} of {e.capacity} places taken{full ? ", waiting list open" : ""}</span>
                  </span>
                  <span className="home-row-right">
                    <button type="button" className="app-text-button" onClick={() => openCheckIn(e.id, "society-admin")} aria-label={`Check people in at ${e.title}`}>Check in</button>
                    <button type="button" className="app-text-button" onClick={() => setEditing(e.id)} aria-label={`Edit ${e.title}`}>Edit</button>
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty>Nothing is planned. Members see your next event on their home screen as soon as you add it.</Empty>
        )}
      </Section>

      {past.length > 0 && (
        <Section title="Past events">
          <ul className="home-list">
            {past.map((e) => (
              <li key={e.id} className="home-row home-row--event">
                {day(e)}
                <span className="home-row-main">
                  <span className="home-row-title">{e.title}</span>
                  <span className="home-row-meta">{e.location}</span>
                </span>
                {e.rsvps > 0 ? <span className="home-row-right home-row-meta">{e.checkedIn} of {e.rsvps} came</span> : null}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}

type Draft = { title: string; when: string; location: string; capacity: string; description: string };
type DraftErrors = Partial<Record<keyof Draft, string>>;

const BLANK: Draft = { title: "", when: "", location: "", capacity: "50", description: "" };

/** An ISO time as the value a datetime-local field wants, in this browser's time (UK for committees). */
function toInputValue(iso: string) {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function EventForm({ society, event, onDone }: { society: Society; event?: OrchidEvent; onDone: () => void }) {
  const { demo, localEvents, setLocalEvents, announce } = useApp();
  const [d, setD] = useState<Draft>(
    event
      ? { title: event.title, when: toInputValue(event.startsAt), location: event.location, capacity: String(event.capacity), description: event.description ?? "" }
      : BLANK
  );
  const [errors, setErrors] = useState<DraftErrors>({});
  const [failed, setFailed] = useState("");
  const [saving, setSaving] = useState(false);
  const first = useRef<HTMLInputElement>(null);

  useEffect(() => { first.current?.focus(); }, []);

  const set = (patch: Partial<Draft>) => setD({ ...d, ...patch });

  function check(): DraftErrors {
    const found: DraftErrors = {};
    if (!d.title.trim()) found.title = "Add a name for the event.";
    // A datetime-local value with no time zone is read as this browser's time
    if (!d.when || Number.isNaN(Date.parse(d.when))) found.when = "Pick a date and a start time.";
    else if (!event && Date.parse(d.when) < Date.now()) found.when = "That time has passed. Pick one that’s still to come.";
    if (!d.location.trim()) found.location = "Add where it is.";
    const places = Number(d.capacity);
    if (!Number.isInteger(places) || places < 1) found.capacity = "Give the number of places, 1 or more.";
    else if (event && places < event.rsvps) found.capacity = `${event.rsvps} people have RSVPed already, so it needs at least ${event.rsvps} places.`;
    return found;
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    const found = check();
    setErrors(found);
    const firstBad = (["title", "when", "capacity", "location"] as const).find((k) => found[k]);
    if (firstBad) { document.getElementById(`ev-${firstBad}`)?.focus(); return; }

    const fields = {
      title: d.title.trim(),
      startsAt: new Date(d.when).toISOString(),
      location: d.location.trim(),
      capacity: Number(d.capacity),
      description: d.description.trim(),
    };

    setFailed("");
    setSaving(true);
    try {
      if (event) {
        if (!demo) await updateEventAction(event.id, fields);
        setLocalEvents(localEvents.map((x) => (x.id === event.id ? { ...x, ...fields } : x)));
        announce(`Saved the changes to ${fields.title}.`);
      } else {
        const created: OrchidEvent = demo
          ? { id: `e-new-${Date.now()}`, type: "society", societyIds: [society.id], rsvps: 0, checkedIn: 0, status: "open", ...fields }
          : await createEventAction({ ...fields, type: "society", societyIds: [society.id] });
        setLocalEvents([...localEvents, created]);
        announce(`${fields.title} is on the Events page now.`);
      }
      onDone();
    } catch (err) {
      setFailed(`The event wasn’t saved. ${messageOf(err)}`);
      setSaving(false);
    }
  }

  const heading = event ? `Edit ${event.title}` : "Add an event";

  return (
    <form className="app-form app-form--boxless" onSubmit={save} noValidate aria-label={heading}>
      <h2 className="app-form-title">{heading}</h2>

      <Field id="ev-title" label="What it’s called" error={errors.title}>
        {(dd) => <input ref={first} id="ev-title" className="app-input" value={d.title} maxLength={LIMITS.eventTitle} onChange={(e) => set({ title: e.target.value })} aria-invalid={!!errors.title} aria-describedby={dd} autoComplete="off" />}
      </Field>

      <div className="app-form-row">
        <Field id="ev-when" label="When it starts" error={errors.when}>
          {(dd) => <input id="ev-when" className="app-input" type="datetime-local" value={d.when} onChange={(e) => set({ when: e.target.value })} aria-invalid={!!errors.when} aria-describedby={dd} />}
        </Field>
        <Field id="ev-capacity" label="Places" hint="When they’re all taken, new RSVPs join a waiting list." error={errors.capacity}>
          {(dd) => <input id="ev-capacity" className="app-input app-input--short" type="number" min={1} inputMode="numeric" value={d.capacity} onChange={(e) => set({ capacity: e.target.value })} aria-invalid={!!errors.capacity} aria-describedby={dd} />}
        </Field>
      </div>

      <Field id="ev-location" label="Where" error={errors.location}>
        {(dd) => <input id="ev-location" className="app-input" value={d.location} maxLength={LIMITS.eventLocation} onChange={(e) => set({ location: e.target.value })} aria-invalid={!!errors.location} aria-describedby={dd} />}
      </Field>

      <Field id="ev-about" label="What to expect (optional)" hint="Shown under the event on the Events page and members’ home screens.">
        {(dd) => <textarea id="ev-about" className="app-input" rows={3} value={d.description} maxLength={LIMITS.eventAbout} onChange={(e) => set({ description: e.target.value })} aria-describedby={dd} />}
      </Field>

      {failed ? <p className="app-error" role="alert">{failed}</p> : null}
      <div className="home-actions">
        <button type="submit" className="app-button app-button--solid" disabled={saving}>{saving ? "Saving…" : event ? "Save the changes" : "Add the event"}</button>
        <button type="button" className="app-text-button" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}

// ── Members ─────────────────────────────────────────────────────────────────────────────────

/** Spreadsheet apps run a cell starting with = + - or @ as a formula, so those get a leading ' */
function csvCell(value: string) {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function MembersTab({ society }: { society: Society }) {
  const { demo, announce } = useApp();
  const [members, setMembers] = useState<MemberRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (demo) { setMembers(sampleMembersFor(society)); return; }
    getSocietyMembersAction(society.id)
      .then(setMembers)
      .catch(() => { setFailed(true); setMembers([]); });
    // Load once per society; editing the society page doesn't change who has joined
  }, [demo, society.id]);

  const all = (members ?? []).slice().sort((a, b) => a.name.localeCompare(b.name));
  const q = query.trim().toLowerCase();
  const shown = q ? all.filter((m) => [m.name, m.email, m.course ?? ""].some((v) => v.toLowerCase().includes(q))) : all;

  function download() {
    const rows = [
      ["Name", "Email", "Course", "Year", "Joined", "Committee access"],
      ...all.map((m) => [m.name, m.email, m.course ?? "", m.year ?? "", m.joinedAt ? dateLabel(m.joinedAt) : "", m.role === "society_admin" ? "Yes" : "No"]),
    ];
    const csv = rows.map((r) => r.map(csvCell).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `${society.name.replace(/[^\w]+/g, "-")}-members.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    announce("The member list is downloading.");
  }

  return (
    <>
      <section className="home-section" aria-label="Members">
        {members === null ? (
          <Empty>Loading members…</Empty>
        ) : failed ? (
          <Empty>The member list didn’t load. Check your connection, then open this tab again.</Empty>
        ) : all.length === 0 ? (
          <Empty>No one has joined yet. Send the invite link below to get started.</Empty>
        ) : (
          <>
            <div className="app-toolbar">
              <div className="app-field">
                <label htmlFor="member-search">Find a member</label>
                <input id="member-search" className="app-input" type="search" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
              <button type="button" className="app-text-button" onClick={download}>Download the list (CSV)</button>
            </div>

            {shown.length > 0 ? (
              <div className="home-table-wrap">
                <table className="home-table">
                  <thead>
                    <tr><th scope="col">Name</th><th scope="col">Course</th><th scope="col">Year</th><th scope="col">Joined</th></tr>
                  </thead>
                  <tbody>
                    {shown.map((m) => (
                      <tr key={m.id}>
                        <td className="home-cell-main">
                          {m.name}
                          {m.role === "society_admin" ? <span className="home-cell-meta">Committee access</span> : null}
                          {m.email ? <span className="home-cell-meta">{m.email}</span> : null}
                        </td>
                        <td data-label="Course">{m.course || "Not given"}</td>
                        <td data-label="Year">{m.year ? `Year ${m.year}` : "Not given"}</td>
                        <td data-label="Joined">{m.joinedAt ? dateLabel(m.joinedAt) : "Not known"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty>No member matches “{query.trim()}”.</Empty>
            )}

            <p className="app-note">To give someone committee access, so they can use Manage society, ask UKSSC staff.</p>
          </>
        )}
      </section>

      <InviteLink societyId={society.id} />
    </>
  );
}

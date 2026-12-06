// Sample data for demo mode only: used when no Supabase database is connected, so every home
// screen can be seen and checked. The societies' names are real UKSSC partner societies; all
// the people, events, posts, claims and numbers are made up. The app says so in the sidebar
// whenever this data is showing. Dates are set relative to today, so events stay upcoming.

import type { AuditLog, EventRsvp, ForumBoard, MemberRow, OrchidEvent, Profile, ReimbursementClaim, Resource, Role, Society } from "@/lib/types";

const DAY = 24 * 60 * 60 * 1000;

/** Today plus `days`, at hh:mm UTC, as an ISO string. */
function at(days: number, hh = 19, mm = 0) {
  const d = new Date();
  d.setUTCHours(hh, mm, 0, 0);
  return new Date(d.getTime() + days * DAY).toISOString();
}

/** Today plus `days`, as YYYY-MM-DD. */
const dateOnly = (days: number) => at(days, 12).split("T")[0];

const society = (id: string, name: string, universityId: string, members: number, extra: Partial<Society> = {}): Society => ({
  id,
  name,
  universityId,
  logo: "",
  description: "",
  committee: [],
  links: [],
  members,
  status: "active",
  ...extra,
});

export const sampleSocieties: Society[] = [
  society("s-ucl", "University College London Singapore Society", "ucl", 214, {
    bio: "Food nights and potlucks through the year, and a welcome social every September.",
    committee: ["Marcus Lim|President", "Hui Min Goh|Treasurer", "Arjun Pillai|Events"],
    bannerUrl: "/media/ukssc/welcome-social-2026.jpg",
  }),
  society("s-imperial", "Imperial College Singapore Society", "imperial", 187),
  society("s-kcl", "King's College London Singapore Society", "kcl", 156),
  society("s-lse", "London School of Economics and Political Science Singapore Society", "lse", 142),
  society("s-cambridge", "Cambridge University Malaysia and Singapore Association", "cambridge", 120),
  society("s-warwick", "University of Warwick Singapore Society", "warwick", 98),
  society("s-manchester", "Singapore Students’ Society of Manchester", "manchester", 131, { status: "onboarding" }),
  society("s-edinburgh", "Edinburgh University Singapore Students’ Society", "edinburgh", 76, { status: "needs_review" }),
];

const event = (id: string, title: string, type: OrchidEvent["type"], societyIds: string[], startsAt: string, location: string, capacity: number, rsvps: number, extra: Partial<OrchidEvent> = {}): OrchidEvent => ({
  id,
  title,
  type,
  societyIds,
  startsAt,
  location,
  capacity,
  rsvps,
  checkedIn: 0,
  status: rsvps >= capacity ? "waitlist" : "open",
  ...extra,
});

export const sampleEvents: OrchidEvent[] = [
  // Already held this term
  event("e-past-1", "Welcome makan", "society", ["s-ucl"], at(-62, 18, 30), "UCL Students’ Union, Bloomsbury", 80, 74, { checkedIn: 69, status: "closed" }),
  event("e-past-2", "Freshers’ picnic", "society", ["s-kcl"], at(-55, 13), "Regent’s Park", 60, 51, { checkedIn: 47, status: "closed" }),
  event("e-past-3", "London SingSoc quiz night", "cross_society", ["s-ucl", "s-imperial", "s-lse"], at(-30, 19), "The Old Bell, Fleet Street", 90, 88, { checkedIn: 81, status: "closed" }),
  event("e-past-4", "Hawker food potluck", "society", ["s-warwick"], at(-18, 18), "Rootes Building, Warwick", 50, 39, { checkedIn: 36, status: "closed" }),
  event("e-past-5", "Deepavali dinner", "society", ["s-imperial"], at(-12, 19), "Imperial College, South Kensington", 70, 66, { checkedIn: 60, status: "closed" }),
  // Coming up
  event("e-1", "Mooncake and board games night", "society", ["s-ucl"], at(3, 18, 30), "UCL Students’ Union, Bloomsbury", 60, 46, {
    description: "Mooncakes from Chinatown and the society’s board games. Bring one of yours if you like.",
  }),
  event("e-2", "Chicken rice cook-off", "society", ["s-kcl"], at(6, 18), "Strand Campus kitchens", 30, 30),
  event("e-3", "London SingSoc futsal", "cross_society", ["s-ucl", "s-imperial", "s-kcl"], at(9, 14), "Goals Wembley", 40, 22),
  event("e-4", "Steamboat night", "society", ["s-warwick"], at(12, 19), "Rootes Building, Warwick", 50, 18),
  event("e-5", "Christmas potluck", "society", ["s-ucl"], at(17, 18, 30), "UCL Students’ Union, Bloomsbury", 70, 12),
  event("e-6", "UKSSC winter meetup", "ukssc", [], at(24, 18), "Central London (venue to be confirmed)", 200, 64),
];

/** The sample student has a place at the first event. */
export const sampleRsvpIds = ["e-1"];

export const sampleForums: ForumBoard[] = [
  { id: "f-ucl", name: "UCL SingSoc members", visibility: "membership_restricted", societyId: "s-ucl", threads: 14, replies: 63, pinned: "Christmas potluck: who’s bringing what?" },
  { id: "f-housing", name: "Housing and flatmates", visibility: "open_to_verified_users", threads: 38, replies: 211, pinned: "Looking for a flatmate near King’s Cross from January" },
  { id: "f-food", name: "Food and groceries", visibility: "open_to_verified_users", threads: 52, replies: 340, pinned: "Where to find pandan leaves outside London" },
  { id: "f-travel", name: "Flights home", visibility: "open_to_verified_users", threads: 21, replies: 97, pinned: "Anyone on the 18 December flight from Heathrow?" },
];

export const sampleResources: Resource[] = [
  { id: "r-1", title: "Christmas potluck: sign-up sheet is open", category: "announcement", audience: "UCL SingSoc members", publishedAt: dateOnly(-1) },
  { id: "r-2", title: "Claiming expenses: a guide for committees", category: "guide", audience: "Society committees", publishedAt: dateOnly(-9) },
  { id: "r-3", title: "Registering with a GP in your first term", category: "article", audience: "All members", publishedAt: dateOnly(-21) },
];

const claim = (id: string, societyId: string, claimant: string, amount: number, purpose: string, status: ReimbursementClaim["status"], submittedDaysAgo: number, budgetCategory: ReimbursementClaim["budgetCategory"] = "events"): ReimbursementClaim => ({
  id,
  societyId,
  claimant,
  amount,
  purpose,
  status,
  submittedAt: dateOnly(-submittedDaysAgo),
  receiptName: `${id}-receipt.pdf`,
  budgetCategory,
});

export const sampleClaims: ReimbursementClaim[] = [
  claim("c-1", "s-ucl", "Arjun Pillai", 86.4, "Mooncakes for board games night", "submitted", 2),
  claim("c-2", "s-ucl", "Hui Min Goh", 142.0, "Room hire, welcome makan", "under_review", 9),
  claim("c-3", "s-ucl", "Marcus Lim", 38.75, "Printing for freshers’ fair", "approved", 16, "operations"),
  claim("c-4", "s-ucl", "Hui Min Goh", 210.5, "Food, welcome makan", "paid", 58),
  claim("c-5", "s-imperial", "Shu Ting Wong", 164.2, "Deepavali dinner catering", "submitted", 11),
  claim("c-6", "s-kcl", "Benjamin Tay", 54.0, "Picnic supplies", "submitted", 20),
  claim("c-7", "s-warwick", "Nur Aisyah", 97.3, "Potluck groceries", "under_review", 14),
  claim("c-8", "s-lse", "Kai Xuan Lee", 120.0, "Quiz night prizes and hire", "paid", 25),
  claim("c-9", "s-kcl", "Benjamin Tay", 18.6, "Bin bags and cups", "rejected", 30, "operations"),
];

export const sampleNewMembers: MemberRow[] = [
  { id: "m-1", name: "Javier Ng", email: "", role: "student_member", course: "Computer Science", year: "1", verified: false, consentStatus: "accepted", joinedAt: at(-1), membershipRole: "member" },
  { id: "m-2", name: "Clara Yeo", email: "", role: "student_member", course: "Medicine", year: "1", verified: false, consentStatus: "accepted", joinedAt: at(-4), membershipRole: "member" },
  { id: "m-3", name: "Ethan Chua", email: "", role: "student_member", course: "Economics", year: "2", verified: false, consentStatus: "accepted", joinedAt: at(-8), membershipRole: "member" },
  { id: "m-4", name: "Sarah Lim", email: "", role: "student_member", course: "Architecture", year: "1", verified: false, consentStatus: "accepted", joinedAt: at(-13), membershipRole: "member" },
  { id: "m-5", name: "Ravi Menon", email: "", role: "student_member", course: "Law", year: "3", verified: false, consentStatus: "accepted", joinedAt: at(-22), membershipRole: "member" },
];

export const sampleAuditLogs: AuditLog[] = [
  { id: "a-1", actorName: "Priya Nair", action: "claim_under_review", entityType: "claim", metadata: {}, createdAt: at(-0.2) },
  { id: "a-2", actorName: "Daniel Koh", action: "role_changed", entityType: "profile", metadata: { new_role: "society_admin" }, createdAt: at(-1.1) },
  { id: "a-3", actorName: "Priya Nair", action: "claim_paid", entityType: "claim", metadata: {}, createdAt: at(-2.4) },
  { id: "a-4", actorName: "Marcus Lim", action: "check_in", entityType: "event_rsvp", metadata: {}, createdAt: at(-12) },
  { id: "a-5", actorName: "Daniel Koh", action: "membership_updated", entityType: "membership", metadata: { status: "committee" }, createdAt: at(-14) },
];

const person = (name: string, role: Role, extra: Partial<Profile> = {}): Profile => ({
  // No id: demo mode never calls the database, and the views skip saving when there's no id
  id: "",
  name,
  email: "",
  role,
  accountType: "student",
  consentStatus: "accepted",
  verified: true,
  ...extra,
});

/** One made-up person for each home screen, picked from the sidebar's switcher. */
export const sampleProfiles: Record<SampleRole, Profile> = {
  student_member: person("Wei Ling Tan", "student_member", { societyId: "s-ucl", universityId: "ucl", course: "Economics", year: "2" }),
  society_admin: person("Marcus Lim", "society_admin", { societyId: "s-ucl", universityId: "ucl", course: "Chemical Engineering", year: "3" }),
  finance_reviewer: person("Priya Nair", "finance_reviewer", { accountType: "staff" }),
  ukssc_staff: person("Daniel Koh", "ukssc_staff", { accountType: "staff" }),
  alumni: person("Rachel Ong", "alumni", { accountType: "alumni" }),
  sponsor: person("Jonathan Teo", "sponsor", { accountType: "sponsor" }),
};

export type SampleRole = "student_member" | "society_admin" | "finance_reviewer" | "ukssc_staff" | "alumni" | "sponsor";

export const sampleRoleLabels: { role: SampleRole; label: string }[] = [
  { role: "student_member", label: "a student" },
  { role: "society_admin", label: "a society committee" },
  { role: "finance_reviewer", label: "UKSSC finance" },
  { role: "ukssc_staff", label: "UKSSC staff" },
  { role: "alumni", label: "an alum" },
  { role: "sponsor", label: "a sponsor" },
];

// ── Made-up names for RSVP lists and member lists ────────────────────────────────────────────
// Built from common given names and surnames so lists of any length can be shown. None of them
// is meant to be a real person.

const GIVEN = ["Jia Hui", "Zhi Hao", "Kai Wen", "Xin Yi", "Jun Jie", "Hui Ling", "Ming Wei", "Li Ting", "Sean", "Amanda", "Daryl", "Nicholas", "Joanne", "Bryan", "Cheryl", "Gabriel", "Natalie", "Isaac", "Megan", "Ryan"];
const SURNAMES = ["Tan", "Lee", "Ng", "Ong", "Wong", "Chua", "Chan", "Koh", "Teo", "Ang", "Yeo", "Tay", "Ho", "Low", "Toh", "Sim", "Chong", "Chia", "Foo", "Quek"];
const OTHER_NAMES = ["Muhammad Farhan", "Nurul Huda", "Haziq Iskandar", "Aisyah Rahim", "Amirah Yusof", "Syafiq Hamid", "Lakshmi Raman", "Arvind Kumar", "Kavya Menon", "Rohan Pillai", "Deepa Nair", "Vikram Rao", "Anjali Das", "Meera Iyer", "Imran Shah", "Farah Aziz"];
const COURSES = ["Economics", "Medicine", "Law", "Computer Science", "Architecture", "Mechanical Engineering", "Psychology", "History", "Chemistry", "Management", "Mathematics", "Biomedical Sciences"];

/** The same shuffle every time for the same seed (Park–Miller), so sample lists don't jump about. */
function shuffled<T>(items: T[], seed: number): T[] {
  const out = items.slice();
  let s = seed % 2147483647 || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const NAME_POOL: string[] = (() => {
  const combos = shuffled(GIVEN.flatMap((g) => SURNAMES.map((s) => `${g} ${s}`)), 7);
  const out: string[] = [];
  let k = 0;
  combos.forEach((name, i) => {
    out.push(name);
    if (i % 6 === 5 && k < OTHER_NAMES.length) out.push(OTHER_NAMES[k++]);
  });
  return out;
})();

const seedOf = (text: string) => [...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 2147483647, 17);

/** `count` different names, in an order that depends on `key`. */
function namesFor(key: string, count: number): string[] {
  return shuffled(NAME_POOL, seedOf(key)).slice(0, Math.min(count, NAME_POOL.length));
}

/** Who has RSVPed to a sample event: as many people as its RSVP count, the first `checkedIn` of
 *  them already checked in, and a short waiting list when it's full. The sample student is on
 *  the list for the event they're going to. */
export function sampleRsvpsFor(event: OrchidEvent): EventRsvp[] {
  const full = event.rsvps >= event.capacity || event.status === "waitlist";
  const names = namesFor(event.id, event.rsvps + (full ? 3 : 0));
  if (sampleRsvpIds.includes(event.id)) names.unshift(sampleProfiles.student_member.name);
  const start = Date.parse(event.startsAt);

  return names.slice(0, event.rsvps + (full ? 3 : 0)).map((name, i) => {
    const waitlisted = i >= event.rsvps;
    const checkedInAt = !waitlisted && i < event.checkedIn ? new Date(start + (i % 40) * 60 * 1000).toISOString() : undefined;
    return {
      id: `${event.id}-r${i}`,
      eventId: event.id,
      profileId: `${event.id}-p${i}`,
      profileName: name,
      profileEmail: "",
      status: waitlisted ? "waitlisted" : checkedInAt ? "checked_in" : "confirmed",
      checkedInAt,
      createdAt: new Date(start - (30 - (i % 30)) * DAY).toISOString(),
    };
  });
}

/** A sample society's members: for UCL, the five new members and the committee first, then
 *  enough older members to match its member count. */
export function sampleMembersFor(society: Society): MemberRow[] {
  const ucl = society.id === "s-ucl";
  const known: MemberRow[] = ucl
    ? [
        ...sampleNewMembers,
        { id: "m-c1", name: "Marcus Lim", email: "", role: "society_admin", course: "Chemical Engineering", year: "3", verified: true, consentStatus: "accepted", joinedAt: at(-420), membershipRole: "committee" },
        { id: "m-c2", name: "Hui Min Goh", email: "", role: "student_member", course: "Accounting", year: "3", verified: true, consentStatus: "accepted", joinedAt: at(-400), membershipRole: "committee" },
        { id: "m-c3", name: "Arjun Pillai", email: "", role: "student_member", course: "History", year: "2", verified: true, consentStatus: "accepted", joinedAt: at(-300), membershipRole: "committee" },
      ]
    : [];
  const taken = new Set(known.map((m) => m.name));
  const older = namesFor(society.id, society.members + known.length)
    .filter((name) => !taken.has(name))
    .slice(0, Math.max(0, society.members - known.length))
    .map((name, i): MemberRow => ({
      id: `${society.id}-m${i}`,
      name,
      email: "",
      role: "student_member",
      course: COURSES[(i * 5) % COURSES.length],
      year: String((i % 3) + 1),
      verified: true,
      consentStatus: "accepted",
      // All joined before this term, so "joined this term" stays the five new members
      joinedAt: at(-95 - ((i * 7) % 600)),
      membershipRole: "member",
    }));
  return [...known, ...older];
}

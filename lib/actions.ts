"use server";

import { createClient } from "@/lib/supabase-server";
import type {
  AuditLog,
  BudgetCategory,
  ClaimStatus,
  EventRsvp,
  EventRsvpRow,
  ForumBoard,
  ForumReply,
  ForumThread,
  MemberRow,
  Membership,
  MembershipStatus,
  OrchidEvent,
  Profile,
  ReimbursementClaim,
  Resource,
  Role,
  Society,
} from "@/lib/types";

// ── Who is calling ───────────────────────────────────────────────────────────
// Server actions can be called with any arguments, so never trust a user id or role sent from
// the browser. These read the signed-in user from the session cookie instead. The database
// enforces the same rules (supabase/migrations/0009_role_safe_policies.sql); the checks here
// give clear errors and stop the obvious cases early.

type ServerClient = Awaited<ReturnType<typeof createClient>>;

type Caller = { id: string; role: Role | null; societyId: string | null };

const STAFF_ROLES: Role[] = ["super_admin", "ukssc_staff"];
const CLAIM_REVIEWER_ROLES: Role[] = ["super_admin", "ukssc_staff", "finance_reviewer"];
const EVENT_MANAGER_ROLES: Role[] = ["super_admin", "ukssc_staff", "society_admin"];

async function requireUserId(supabase: ServerClient): Promise<string> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("You need to be signed in.");
  return user.id;
}

async function getCaller(supabase: ServerClient): Promise<Caller> {
  const id = await requireUserId(supabase);
  const { data } = await supabase.from("profiles").select("role, society_id").eq("id", id).maybeSingle();
  const row = data as Record<string, unknown> | null;
  return {
    id,
    role: (row?.role as Role | undefined) ?? null,
    societyId: (row?.society_id as string | null | undefined) ?? null,
  };
}

function hasRole(caller: Caller, roles: Role[]): boolean {
  return caller.role !== null && roles.includes(caller.role);
}

function requireRole(caller: Caller, roles: Role[], message: string): void {
  if (!hasRole(caller, roles)) throw new Error(message);
}

/** Staff can manage any society; a society admin only the one on their profile. */
function canManageSociety(caller: Caller, societyId: string | null | undefined): boolean {
  if (hasRole(caller, STAFF_ROLES)) return true;
  return caller.role === "society_admin" && !!caller.societyId && caller.societyId === societyId;
}

/** Throws when an update matched no rows: the row doesn't exist, or RLS hid it from this user. */
function requireChanged(data: unknown[] | null, message: string): void {
  if (!data || data.length === 0) throw new Error(message);
}

// ── Claims ───────────────────────────────────────────────────────────────────

export async function submitClaimAction(
  claim: {
    claimant: string;
    societyId: string;
    amount: number;
    purpose: string;
    receiptName: string;
    receiptPath?: string;
    budgetCategory?: BudgetCategory;
  },
  _userId: string // ignored: the claimant is always the signed-in user
): Promise<ReimbursementClaim> {
  const supabase = await createClient();
  const userId = await requireUserId(supabase);
  const today = new Date().toISOString().split("T")[0];

  const { data, error } = await supabase
    .from("reimbursement_claims")
    .insert({
      claimant_id: userId,
      claimant: claim.claimant,
      society_id: claim.societyId,
      amount: claim.amount,
      purpose: claim.purpose,
      status: "submitted",
      submitted_at: today,
      receipt_name: claim.receiptName,
      receipt_path: claim.receiptPath ?? null,
      budget_category: claim.budgetCategory ?? "events",
    })
    .select()
    .single();

  if (error) throw new Error(error.message);

  const row = data as Record<string, unknown>;
  return {
    id: row.id as string,
    // The database fills this in from the claimant's profile (0009), not from the browser.
    claimant: (row.claimant as string | undefined) || claim.claimant,
    claimantId: userId,
    societyId: claim.societyId,
    amount: claim.amount,
    purpose: claim.purpose,
    status: "submitted",
    submittedAt: today,
    receiptName: claim.receiptName,
    receiptPath: claim.receiptPath,
    budgetCategory: claim.budgetCategory ?? "events",
  };
}

const CLAIM_REVIEW_DENIED = "Only finance reviewers and UKSSC staff can change a claim's status.";

export async function updateClaimStatusAction(id: string, status: ClaimStatus): Promise<void> {
  const supabase = await createClient();
  const caller = await getCaller(supabase);
  requireRole(caller, CLAIM_REVIEWER_ROLES, CLAIM_REVIEW_DENIED);

  // The database also refuses a reviewer's own claim.
  const { data, error } = await supabase
    .from("reimbursement_claims")
    .update({ status })
    .eq("id", id)
    .select("id");
  if (error) throw new Error(error.message);
  requireChanged(data, "Claim not found.");
}

export async function reviewClaimAction(
  id: string,
  status: ClaimStatus,
  reviewerNotes?: string
): Promise<void> {
  const supabase = await createClient();
  const caller = await getCaller(supabase);
  requireRole(caller, CLAIM_REVIEWER_ROLES, CLAIM_REVIEW_DENIED);

  const patch: Record<string, unknown> = { status };
  if (reviewerNotes !== undefined) patch.reviewer_notes = reviewerNotes;
  if (status === "paid") patch.paid_at = new Date().toISOString();
  if (status === "approved" || status === "rejected") {
    patch.reviewed_by = caller.id;
    patch.reviewed_at = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from("reimbursement_claims")
    .update(patch)
    .eq("id", id)
    .select("id");
  if (error) throw new Error(error.message);
  requireChanged(data, "Claim not found.");

  await supabase.from("audit_logs").insert({
    actor_id: caller.id,
    action: `claim_${status}`,
    entity_type: "reimbursement_claim",
    entity_id: id,
    metadata: { status, reviewer_notes: reviewerNotes ?? null },
  });
}

// ── Profile ───────────────────────────────────────────────────────────────────

export async function updateProfileAction(
  _userId: string, // ignored: you can only edit your own profile
  patch: {
    fullName?: string;
    course?: string;
    studyYear?: string;
  }
): Promise<void> {
  const supabase = await createClient();
  const userId = await requireUserId(supabase);
  const dbPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.fullName !== undefined) dbPatch.full_name = patch.fullName;
  if (patch.course !== undefined) dbPatch.course = patch.course;
  if (patch.studyYear !== undefined) dbPatch.study_year = patch.studyYear;
  const { error } = await supabase.from("profiles").update(dbPatch).eq("id", userId);
  if (error) throw new Error(error.message);
}

// ── Dietary and accessibility needs ───────────────────────────────────────────
// Special category data under UK GDPR: kept in profile_needs (0011) only with explicit consent,
// readable only by the person, UKSSC staff and their own society's admin.

export type MyNeeds = { dietaryNeeds: string; accessibilityNeeds: string; consentedAt?: string };

export async function getMyNeedsAction(): Promise<MyNeeds> {
  const supabase = await createClient();
  const userId = await requireUserId(supabase);
  const { data } = await supabase
    .from("profile_needs")
    .select("dietary_needs, accessibility_needs, consented_at")
    .eq("profile_id", userId)
    .maybeSingle();
  const row = data as Record<string, unknown> | null;
  return {
    dietaryNeeds: (row?.dietary_needs as string) ?? "",
    accessibilityNeeds: (row?.accessibility_needs as string) ?? "",
    consentedAt: (row?.consented_at as string | null) ?? undefined,
  };
}

/** Saves the caller's needs. Needs are kept only with consent; clearing both removes the record. */
export async function saveMyNeedsAction(input: { dietaryNeeds: string; accessibilityNeeds: string; consent: boolean; policyVersion: string }): Promise<void> {
  const supabase = await createClient();
  const userId = await requireUserId(supabase);
  const dietary = input.dietaryNeeds.trim().slice(0, 500);
  const accessibility = input.accessibilityNeeds.trim().slice(0, 500);

  if (!dietary && !accessibility) {
    const { error } = await supabase.from("profile_needs").delete().eq("profile_id", userId);
    if (error) throw new Error(error.message);
    return;
  }
  if (!input.consent) throw new Error("Tick the box to agree before saving your needs.");

  const { error } = await supabase.from("profile_needs").upsert({
    profile_id: userId,
    dietary_needs: dietary || null,
    accessibility_needs: accessibility || null,
    consented_at: new Date().toISOString(),
    consent_version: input.policyVersion,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
}

// ── Deleting your own account ─────────────────────────────────────────────────

/** Deletes the signed-in person's account (delete_my_account(), 0011), then signs them out. */
export async function deleteMyAccountAction(): Promise<void> {
  const supabase = await createClient();
  await requireUserId(supabase);
  const { error } = await supabase.rpc("delete_my_account");
  if (error) throw new Error(error.message);
  await supabase.auth.signOut();
}

// ── Societies ─────────────────────────────────────────────────────────────────

export async function createSocietyAction(input: {
  name: string;
  universitySlug: string;
  description: string;
  logo: string;
  bio?: string;
  foundedYear?: number;
  tags: string[];
  committee: string[];
  links: string[];
}): Promise<Society> {
  const supabase = await createClient();
  const caller = await getCaller(supabase);
  requireRole(caller, STAFF_ROLES, "Only UKSSC staff can create societies.");

  const { data, error } = await supabase
    .from("societies")
    .insert({
      name: input.name,
      university_slug: input.universitySlug,
      description: input.description,
      logo: input.logo,
      bio: input.bio ?? null,
      founded_year: input.foundedYear ?? null,
      tags: input.tags,
      committee: input.committee,
      links: input.links,
      members: 0,
      status: "active",
    })
    .select()
    .single();

  if (error) throw new Error(error.message);

  const row = data as Record<string, unknown>;
  return {
    id: row.id as string,
    name: row.name as string,
    universityId: (row.university_slug ?? "") as string,
    logo: (row.logo ?? "") as string,
    description: (row.description ?? "") as string,
    bio: row.bio as string | undefined,
    committee: (row.committee as string[]) ?? [],
    links: (row.links as string[]) ?? [],
    members: (row.members ?? 0) as number,
    status: (row.status ?? "active") as Society["status"],
    foundedYear: row.founded_year as number | undefined,
    tags: (row.tags as string[]) ?? [],
    bannerColor: row.banner_color as string | undefined,
    logoUrl: row.logo_url as string | undefined,
    bannerUrl: row.banner_url as string | undefined,
    galleryUrls: (row.gallery_urls as string[]) ?? [],
  };
}

export async function updateSocietyAction(id: string, patch: Partial<Society>): Promise<void> {
  const supabase = await createClient();
  const dbPatch: Record<string, unknown> = {};
  if (patch.name !== undefined) dbPatch.name = patch.name;
  if (patch.description !== undefined) dbPatch.description = patch.description;
  if (patch.bio !== undefined) dbPatch.bio = patch.bio;
  if ("foundedYear" in patch) dbPatch.founded_year = patch.foundedYear ?? null;
  if (patch.committee !== undefined) dbPatch.committee = patch.committee;
  if (patch.links !== undefined) dbPatch.links = patch.links;
  if (patch.tags !== undefined) dbPatch.tags = patch.tags;
  if (patch.bannerColor !== undefined) dbPatch.banner_color = patch.bannerColor;
  if (patch.logoUrl !== undefined) dbPatch.logo_url = patch.logoUrl;
  if (patch.bannerUrl !== undefined) dbPatch.banner_url = patch.bannerUrl;
  if (patch.galleryUrls !== undefined) dbPatch.gallery_urls = patch.galleryUrls;
  if (!Object.keys(dbPatch).length) return;

  const caller = await getCaller(supabase);
  if (!canManageSociety(caller, id)) {
    throw new Error("Only UKSSC staff or this society's admin can edit it.");
  }
  const { data, error } = await supabase.from("societies").update(dbPatch).eq("id", id).select("id");
  if (error) throw new Error(error.message);
  requireChanged(data, "Society not found.");
}

// ── Events ────────────────────────────────────────────────────────────────────

export async function createEventAction(input: {
  title: string;
  type: OrchidEvent["type"];
  startsAt: string;
  location: string;
  capacity: number;
  societyIds: string[];
  description?: string;
}): Promise<OrchidEvent> {
  const supabase = await createClient();
  const caller = await getCaller(supabase);
  if (!hasRole(caller, STAFF_ROLES)) {
    const ownSocietyOnly =
      caller.role === "society_admin" &&
      !!caller.societyId &&
      input.societyIds.length === 1 &&
      input.societyIds[0] === caller.societyId;
    if (!ownSocietyOnly) {
      throw new Error("Only UKSSC staff, or a society admin for their own society, can create events.");
    }
  }

  const { data, error } = await supabase
    .from("events")
    .insert({
      title: input.title,
      event_type: input.type,
      starts_at: input.startsAt,
      location: input.location,
      capacity: input.capacity,
      society_ids: input.societyIds,
      rsvps: 0,
      checked_in: 0,
      status: "open",
      description: input.description ?? "",
    })
    .select()
    .single();

  if (error) throw new Error(error.message);

  const row = data as Record<string, unknown>;
  return {
    id: row.id as string,
    title: row.title as string,
    type: (row.event_type ?? row.type) as OrchidEvent["type"],
    societyIds: (row.society_ids as string[]) ?? [],
    startsAt: row.starts_at as string,
    location: row.location as string,
    capacity: row.capacity as number,
    rsvps: 0,
    checkedIn: 0,
    status: "open",
    description: (row.description ?? "") as string,
  };
}

export async function updateEventAction(
  id: string,
  patch: Partial<Pick<OrchidEvent, "title" | "type" | "startsAt" | "location" | "capacity" | "description">>
): Promise<void> {
  const supabase = await createClient();
  const dbPatch: Record<string, unknown> = {};
  if (patch.title !== undefined) dbPatch.title = patch.title;
  // Supabase column is `event_type`, not `type`
  if (patch.type !== undefined) dbPatch.event_type = patch.type;
  if (patch.startsAt !== undefined) dbPatch.starts_at = patch.startsAt;
  if (patch.location !== undefined) dbPatch.location = patch.location;
  if (patch.capacity !== undefined) dbPatch.capacity = patch.capacity;
  if (patch.description !== undefined) dbPatch.description = patch.description;
  if (!Object.keys(dbPatch).length) return;
  await updateManagedEvent(supabase, id, dbPatch);
}

export async function updateEventStatusAction(
  id: string,
  status: OrchidEvent["status"]
): Promise<void> {
  const supabase = await createClient();
  await updateManagedEvent(supabase, id, { status });
}

/** Staff edit any event; a society admin only events their society runs (scoped by RLS). */
async function updateManagedEvent(
  supabase: ServerClient,
  id: string,
  dbPatch: Record<string, unknown>
): Promise<void> {
  const caller = await getCaller(supabase);
  requireRole(caller, EVENT_MANAGER_ROLES, "Only UKSSC staff or a society admin can edit events.");
  const { data, error } = await supabase.from("events").update(dbPatch).eq("id", id).select("id");
  if (error) throw new Error(error.message);
  requireChanged(data, "Event not found, or your society doesn't run it.");
}

// ── Event RSVPs ───────────────────────────────────────────────────────────────

// events.rsvps and the open/waitlist status are kept by a database trigger on event_rsvps
// (0009), because members can't write to events. This action only adds or removes the RSVP row.
export async function rsvpEventAction(
  eventId: string,
  _userId: string // ignored: you can only RSVP for yourself
): Promise<"added" | "removed" | "waitlisted" | "at_capacity"> {
  const supabase = await createClient();
  const userId = await requireUserId(supabase);

  const { data: existing } = await supabase
    .from("event_rsvps")
    .select("id, waitlisted")
    .eq("event_id", eventId)
    .eq("profile_id", userId)
    .maybeSingle();

  const { data: ev } = await supabase
    .from("events")
    .select("rsvps, capacity, status")
    .eq("id", eventId)
    .single();

  const row = ev as Record<string, unknown> | null;
  const currentRsvps = (row?.rsvps as number) ?? 0;
  const capacity = (row?.capacity as number) ?? 0;

  if (existing) {
    await supabase.from("event_rsvps").delete().eq("event_id", eventId).eq("profile_id", userId);
    return "removed";
  }

  // Capacity check — don't block waitlist additions
  const atCapacity = currentRsvps >= capacity;
  await supabase.from("event_rsvps").insert({
    event_id: eventId,
    profile_id: userId,
    waitlisted: atCapacity,
    status: atCapacity ? "waitlisted" : "confirmed",
  });

  return atCapacity ? "waitlisted" : "added";
}

export async function getEventRsvpsAction(eventId: string): Promise<EventRsvp[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("event_rsvps")
    .select("id, event_id, profile_id, status, checked_in_at, created_at, waitlisted, profiles(full_name, email)")
    .eq("event_id", eventId)
    .order("created_at");

  return (data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    const profile = r.profiles as Record<string, unknown> | null;
    return {
      id: r.id as string,
      eventId: r.event_id as string,
      profileId: r.profile_id as string,
      profileName: (profile?.full_name ?? "Unknown") as string,
      profileEmail: (profile?.email ?? "") as string,
      status: ((r.waitlisted ? "waitlisted" : r.status) ?? "confirmed") as EventRsvp["status"],
      checkedInAt: r.checked_in_at as string | undefined,
      createdAt: r.created_at as string,
    };
  });
}

// ── Resources ─────────────────────────────────────────────────────────────────

export async function createResourceAction(input: {
  title: string;
  category: Resource["category"];
  audience: string;
  body: string;
  filePath?: string;
}): Promise<Resource> {
  const supabase = await createClient();
  const caller = await getCaller(supabase);
  requireRole(caller, STAFF_ROLES, "Only UKSSC staff can publish resources.");
  const today = new Date().toISOString().split("T")[0];

  const { data, error } = await supabase
    .from("resources")
    .insert({
      title: input.title,
      category: input.category,
      audience: input.audience,
      body: input.body,
      published_at: today,
      file_path: input.filePath ?? null,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);

  const row = data as Record<string, unknown>;
  return {
    id: row.id as string,
    title: row.title as string,
    category: row.category as Resource["category"],
    audience: row.audience as string,
    publishedAt: String(row.published_at ?? today).split("T")[0],
    filePath: row.file_path as string | undefined,
    body: row.body as string | undefined,
  };
}

// ── Forum Boards ──────────────────────────────────────────────────────────────

export async function createForumBoardAction(input: {
  name: string;
  visibility: ForumBoard["visibility"];
  societyId?: string;
  pinned?: string;
}): Promise<ForumBoard> {
  const supabase = await createClient();
  const caller = await getCaller(supabase);
  const allowed = hasRole(caller, STAFF_ROLES) || (!!input.societyId && canManageSociety(caller, input.societyId));
  if (!allowed) {
    throw new Error("Only UKSSC staff, or a society admin for their own society, can create forum boards.");
  }

  const { data, error } = await supabase
    .from("forum_boards")
    .insert({
      name: input.name,
      visibility: input.visibility,
      society_id: input.societyId ?? null,
      pinned: input.pinned ?? "",
      locked: false,
      threads: 0,
      replies: 0,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);

  const row = data as Record<string, unknown>;
  return {
    id: row.id as string,
    name: row.name as string,
    visibility: row.visibility as ForumBoard["visibility"],
    societyId: row.society_id as string | undefined,
    threads: 0,
    replies: 0,
    pinned: (row.pinned ?? "") as string,
    locked: false,
  };
}

export async function updateForumBoardAction(
  boardId: string,
  patch: { name?: string; visibility?: ForumBoard["visibility"]; locked?: boolean; pinned?: string }
): Promise<void> {
  const supabase = await createClient();
  const dbPatch: Record<string, unknown> = {};
  if (patch.name !== undefined) dbPatch.name = patch.name;
  if (patch.visibility !== undefined) dbPatch.visibility = patch.visibility;
  if (patch.locked !== undefined) dbPatch.locked = patch.locked;
  if (patch.pinned !== undefined) dbPatch.pinned = patch.pinned;
  if (!Object.keys(dbPatch).length) return;
  const { error } = await supabase.from("forum_boards").update(dbPatch).eq("id", boardId);
  if (error) throw new Error(error.message);
}

// ── Forum Threads ─────────────────────────────────────────────────────────────

export async function getForumThreadsAction(boardId: string): Promise<ForumThread[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("forum_threads")
    .select("*")
    .eq("board_id", boardId)
    .order("pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(50);
  return (data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: r.id as string,
      boardId: r.board_id as string,
      title: r.title as string,
      body: (r.body ?? "") as string,
      authorId: r.author_id as string,
      pinned: (r.pinned ?? false) as boolean,
      locked: (r.locked ?? false) as boolean,
      createdAt: r.created_at as string,
    };
  });
}

export async function createForumThreadAction(input: {
  boardId: string;
  title: string;
  body: string;
  authorId: string;
}): Promise<ForumThread> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("forum_threads")
    .insert({ board_id: input.boardId, author_id: input.authorId, title: input.title, body: input.body })
    .select()
    .single();
  if (error) throw new Error(error.message);
  const r = data as Record<string, unknown>;
  const { data: board } = await supabase.from("forum_boards").select("threads").eq("id", input.boardId).single();
  const currentCount = ((board as Record<string, unknown>)?.threads as number) ?? 0;
  await supabase.from("forum_boards").update({ threads: currentCount + 1 }).eq("id", input.boardId);
  return {
    id: r.id as string,
    boardId: input.boardId,
    title: input.title,
    body: input.body,
    authorId: input.authorId,
    pinned: false,
    locked: false,
    createdAt: r.created_at as string,
  };
}

// ── Society Membership ────────────────────────────────────────────────────────

// Members can't write profiles.society_id or societies.members directly any more, so joining goes
// through the join_society() database function (0009). It writes the membership, the profile's
// society and the member count in one step.
export async function joinSocietyAction(
  societyId: string,
  _userId: string // ignored: you can only join as yourself
): Promise<void> {
  const supabase = await createClient();
  await requireUserId(supabase);
  const { error } = await supabase.rpc("join_society", { p_society_id: societyId });
  if (error) throw new Error(error.message);
}

// ── Member Management (admin) ─────────────────────────────────────────────────

export async function getMembersAction(): Promise<Membership[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("memberships")
    .select("id, profile_id, society_id, membership_role, status, joined_at, left_at, notes, profiles(full_name, email, role), societies(name)")
    .order("joined_at", { ascending: false })
    .limit(200);

  return (data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    const profile = r.profiles as Record<string, unknown> | null;
    const society = r.societies as Record<string, unknown> | null;
    return {
      id: r.id as string,
      profileId: r.profile_id as string,
      profileName: (profile?.full_name ?? "Unknown") as string,
      profileEmail: (profile?.email ?? "") as string,
      profileRole: (profile?.role ?? "student_member") as Role,
      societyId: r.society_id as string,
      societyName: (society?.name ?? "") as string,
      membershipRole: (r.membership_role ?? "member") as Membership["membershipRole"],
      status: (r.status ?? "active") as MembershipStatus,
      joinedAt: r.joined_at as string,
      leftAt: r.left_at as string | undefined,
      notes: r.notes as string | undefined,
    };
  });
}

export async function updateMembershipAction(
  membershipId: string,
  patch: { status?: MembershipStatus; membershipRole?: Membership["membershipRole"]; notes?: string }
): Promise<void> {
  const supabase = await createClient();
  const caller = await getCaller(supabase);
  requireRole(caller, STAFF_ROLES, "Only UKSSC staff can change memberships.");

  const dbPatch: Record<string, unknown> = {};
  if (patch.status !== undefined) {
    dbPatch.status = patch.status;
    if (patch.status === "left" || patch.status === "suspended") {
      dbPatch.left_at = new Date().toISOString();
    }
  }
  if (patch.membershipRole !== undefined) dbPatch.membership_role = patch.membershipRole;
  if (patch.notes !== undefined) dbPatch.notes = patch.notes;

  const { error } = await supabase.from("memberships").update(dbPatch).eq("id", membershipId);
  if (error) throw new Error(error.message);

  await supabase.from("audit_logs").insert({
    actor_id: caller.id,
    action: "membership_updated",
    entity_type: "membership",
    entity_id: membershipId,
    metadata: patch as Record<string, unknown>,
  });
}

export async function updateProfileRoleAction(profileId: string, role: Role): Promise<void> {
  const supabase = await createClient();
  const caller = await setProfileRole(supabase, profileId, role);

  await supabase.from("audit_logs").insert({
    actor_id: caller.id,
    action: "role_changed",
    entity_type: "profile",
    entity_id: profileId,
    metadata: { new_role: role },
  });
}

/** Staff only. Only a super admin can grant or remove super_admin (also enforced in the database). */
async function setProfileRole(supabase: ServerClient, profileId: string, role: Role): Promise<Caller> {
  const caller = await getCaller(supabase);
  requireRole(caller, STAFF_ROLES, "Only UKSSC staff can change a member's role.");
  if (role === "super_admin" && caller.role !== "super_admin") {
    throw new Error("Only a super admin can make someone a super admin.");
  }
  const { data, error } = await supabase.from("profiles").update({ role }).eq("id", profileId).select("id");
  if (error) throw new Error(error.message);
  requireChanged(data, "Member not found.");
  return caller;
}

// ── Audit Logs ────────────────────────────────────────────────────────────────

export async function getAuditLogsAction(limit = 50): Promise<AuditLog[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("audit_logs")
    .select("id, actor_id, action, entity_type, entity_id, metadata, created_at, profiles(full_name)")
    .order("created_at", { ascending: false })
    .limit(limit);

  return (data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    const profile = r.profiles as Record<string, unknown> | null;
    return {
      id: r.id as string,
      actorId: r.actor_id as string | undefined,
      actorName: (profile?.full_name ?? "System") as string,
      action: r.action as string,
      entityType: r.entity_type as string,
      entityId: r.entity_id as string | undefined,
      metadata: (r.metadata ?? {}) as Record<string, unknown>,
      createdAt: r.created_at as string,
    };
  });
}

// ── Forum Replies ─────────────────────────────────────────────────────────────

export async function getForumRepliesAction(threadId: string): Promise<ForumReply[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("forum_replies")
    // author_name() (0011) gives the poster's name without exposing the rest of their profile
    .select("id, thread_id, body, author_id, created_at, author_name")
    .eq("thread_id", threadId)
    .order("created_at", { ascending: true });
  return (data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: r.id as string,
      threadId: r.thread_id as string,
      body: r.body as string,
      authorId: r.author_id as string,
      authorName: (r.author_name as string | null) ?? "Member",
      createdAt: r.created_at as string,
    };
  });
}

export async function createForumReplyAction(input: {
  threadId: string;
  body: string;
  authorId: string;
}): Promise<ForumReply> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("forum_replies")
    .insert({ thread_id: input.threadId, author_id: input.authorId, body: input.body })
    .select("id, thread_id, body, author_id, created_at")
    .single();
  if (error) throw new Error(error.message);
  // Bump thread's board reply counter
  const { data: thread } = await supabase
    .from("forum_threads")
    .select("board_id")
    .eq("id", input.threadId)
    .single();
  if (thread) {
    const { data: board } = await supabase
      .from("forum_boards")
      .select("replies")
      .eq("id", (thread as Record<string, unknown>).board_id as string)
      .single();
    const current = ((board as Record<string, unknown>)?.replies as number) ?? 0;
    await supabase
      .from("forum_boards")
      .update({ replies: current + 1 })
      .eq("id", (thread as Record<string, unknown>).board_id as string);
  }
  const r = data as Record<string, unknown>;
  return {
    id: r.id as string,
    threadId: input.threadId,
    body: input.body,
    authorId: input.authorId,
    authorName: "You",
    createdAt: r.created_at as string,
  };
}

// ── Society Members ───────────────────────────────────────────────────────────

export async function getSocietyMembersAction(societyId: string): Promise<MemberRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("memberships")
    .select("id, profile_id, membership_role, status, joined_at, profiles(id, full_name, email, role, university_id, course, study_year, verified, consent_status)")
    .eq("society_id", societyId)
    .eq("status", "active")
    .order("joined_at", { ascending: false });
  return (data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    const p = r.profiles as Record<string, unknown> | null;
    return {
      id: (p?.id as string) ?? (r.profile_id as string),
      name: (p?.full_name as string) ?? "Member",
      email: (p?.email as string) ?? "",
      role: (p?.role as Role) ?? "student_member",
      universityId: p?.university_id as string | undefined,
      course: p?.course as string | undefined,
      year: p?.study_year as string | undefined,
      verified: (p?.verified as boolean) ?? false,
      consentStatus: (p?.consent_status as "accepted" | "pending") ?? "pending",
      joinedAt: r.joined_at as string | undefined,
      membershipRole: r.membership_role as string | undefined,
    };
  });
}

// ── Profiles (admin list) ─────────────────────────────────────────────────────

export async function getAllProfilesAction(): Promise<MemberRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, university_id, society_id, course, study_year, verified, consent_status, created_at")
    .order("created_at", { ascending: false });
  return (data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: r.id as string,
      name: (r.full_name as string) ?? "Member",
      email: (r.email as string) ?? "",
      role: (r.role as Role) ?? "student_member",
      universityId: r.university_id as string | undefined,
      societyId: r.society_id as string | undefined,
      course: r.course as string | undefined,
      year: r.study_year as string | undefined,
      verified: (r.verified as boolean) ?? false,
      consentStatus: (r.consent_status as "accepted" | "pending") ?? "pending",
      joinedAt: r.created_at as string | undefined,
    };
  });
}

export async function updateMemberRoleAction(profileId: string, role: Role): Promise<void> {
  const supabase = await createClient();
  await setProfileRole(supabase, profileId, role);
}

export async function verifyMemberAction(profileId: string, verified: boolean): Promise<void> {
  const supabase = await createClient();
  const caller = await getCaller(supabase);
  requireRole(caller, STAFF_ROLES, "Only UKSSC staff can verify members.");
  const { data, error } = await supabase
    .from("profiles")
    .update({ verified })
    .eq("id", profileId)
    .select("id");
  if (error) throw new Error(error.message);
  requireChanged(data, "Member not found.");
}

export async function getProfilesAction(limit = 500): Promise<Profile[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .order("full_name")
    .limit(limit);
  return (data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: r.id as string,
      name: (r.full_name ?? "") as string,
      email: (r.email ?? "") as string,
      role: (r.role ?? "student_member") as Role,
      accountType: (r.account_type ?? "student") as Profile["accountType"],
      universityId: r.university_id as string | undefined,
      societyId: r.society_id as string | undefined,
      course: r.course as string | undefined,
      year: (r.study_year ?? r.year) as string | undefined,
      consentStatus: (r.consent_status ?? "pending") as Profile["consentStatus"],
      verified: (r.verified ?? false) as boolean,
    };
  });
}

// ── Event check-in ────────────────────────────────────────────────────────────

// check_in_rsvp() (0009) checks the caller manages this event, marks the RSVP only if it isn't
// checked in yet, and adds 1 to events.checked_in only when it did. Checking someone in twice
// changes nothing.
export async function checkInAction(rsvpId: string, eventId: string): Promise<void> {
  const supabase = await createClient();
  const caller = await getCaller(supabase);
  requireRole(caller, EVENT_MANAGER_ROLES, "Only UKSSC staff or a society admin can check people in.");
  const { error } = await supabase.rpc("check_in_rsvp", { p_event_id: eventId, p_rsvp_id: rsvpId });
  if (error) throw new Error(error.message);
}

// ── Receipt upload ────────────────────────────────────────────────────────────

export async function uploadReceiptAction(formData: FormData): Promise<string> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const file = formData.get("file") as File;
  const claimId = formData.get("claimId") as string;
  if (!file || file.size === 0) throw new Error("No file provided");

  const ext = file.name.split(".").pop() ?? "bin";
  const path = `${user.id}/${claimId ?? Date.now()}.${ext}`;

  const { error } = await supabase.storage.from("receipts").upload(path, file, { upsert: true });
  if (error) throw new Error(error.message);

  // Store path on the claim
  if (claimId) {
    await supabase.from("reimbursement_claims").update({ receipt_path: path, receipt_name: file.name }).eq("id", claimId);
  }

  return path;
}

export async function getReceiptUrlAction(path: string): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from("receipts")
    .createSignedUrl(path, 3600);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}

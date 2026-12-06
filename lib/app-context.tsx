"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { sampleProfiles, type SampleRole } from "@/lib/sample-data";
import type { ClaimStatus, ForumBoard, OrchidEvent, Profile, ReimbursementClaim, Resource, Role, Society } from "@/lib/types";
import { DEFAULT_PERMISSIONS, type FeatureKey, type PermissionsMatrix } from "@/lib/permissions";

export type View = "dashboard" | "societies" | "society-detail" | "society-admin" | "events" | "forums" | "resources" | "admin" | "admin-data" | "claims" | "access-control" | "settings" | "checkin-admin";

export const ADMIN_ROLES: Role[] = ["super_admin", "ukssc_staff"];

export type SocietyAdminTab = "profile" | "events" | "members";

/** Roles that run events and check people in: staff at any event, a society admin at their own. */
export const EVENT_RUNNER_ROLES: Role[] = ["super_admin", "ukssc_staff", "society_admin"];

/** Roles that review claims. They can't submit claims, but they must be able to open the queue. */
export const CLAIM_REVIEWER_ROLES: Role[] = ["finance_reviewer", "ukssc_staff", "super_admin"];

export type ThreadItem = {
  id: string;
  title: string;
  count: string;
  meta: string;
};

const BLANK_USER: Profile = {
  id: "",
  name: "User",
  email: "",
  role: "student_member",
  accountType: "student",
  consentStatus: "pending",
  verified: false,
};

type AppState = {
  /** True when no database is connected and the app is showing sample data. */
  demo: boolean;
  /** Demo mode only: become the sample person for this role. */
  setDemoRole: (role: SampleRole) => void;
  /** The tab Manage society opens on; set by openSocietyAdmin. */
  societyAdminTab: SocietyAdminTab;
  openSocietyAdmin: (tab: SocietyAdminTab) => void;
  /** The event the check-in screen is for, and the screen its back link returns to. */
  checkInEventId: string | null;
  checkInFrom: View;
  openCheckIn: (eventId: string, from: View) => void;
  leaveCheckIn: () => void;
  view: View;
  setView: (view: View) => void;   // raw setter — use navigate() for permission-guarded navigation
  navigate: (view: View) => void;  // guards against unauthorized views before navigating
  toast: string;
  announce: (message: string) => void;
  viewAs: Role | null;
  setViewAs: (role: Role | null) => void;
  rsvpdEventIds: string[];
  setRsvpdEventIds: (ids: string[]) => void;
  joinedSociety: string;
  setJoinedSociety: (society: string) => void;
  claimStatuses: Record<string, ClaimStatus>;
  setClaimStatuses: (value: Record<string, ClaimStatus>) => void;
  localClaims: ReimbursementClaim[];
  setLocalClaims: (value: ReimbursementClaim[]) => void;
  localEvents: OrchidEvent[];
  setLocalEvents: (value: OrchidEvent[]) => void;
  localForums: ForumBoard[];
  setLocalForums: (value: ForumBoard[]) => void;
  localResources: Resource[];
  setLocalResources: (value: Resource[]) => void;
  threads: ThreadItem[];
  setThreads: (threads: ThreadItem[]) => void;
  currentUser: Profile;
  setCurrentUser: (profile: Profile) => void;
  currentSocietyId: string | null;
  viewSociety: (id: string) => void;
  editSociety: (id: string) => void;
  localSocieties: Society[];
  setLocalSocieties: (value: Society[]) => void;
  updateSociety: (id: string, patch: Partial<Society>) => void;
  permissions: PermissionsMatrix;
  setPermission: (role: Role, feature: FeatureKey, value: boolean) => void;
  can: (feature: FeatureKey) => boolean;
  /** Can open the claims view: anyone who submits claims, plus the reviewers. */
  canUseClaims: boolean;
};

const AppContext = createContext<AppState | null>(null);

type AppProviderProps = {
  children: ReactNode;
  demo?: boolean;
  initialUser: Profile | null;
  initialSocieties: Society[];
  initialClaims: ReimbursementClaim[];
  initialEvents: OrchidEvent[];
  initialForums: ForumBoard[];
  initialResources: Resource[];
  initialRsvpIds: string[];
};

export function AppProvider({
  children,
  demo = false,
  initialUser,
  initialSocieties,
  initialClaims,
  initialEvents,
  initialForums,
  initialResources,
  initialRsvpIds,
}: AppProviderProps) {
  const user = initialUser ?? BLANK_USER;

  const [view, setView] = useState<View>("dashboard");
  const [societyAdminTab, setSocietyAdminTab] = useState<SocietyAdminTab>("profile");
  const [checkInEventId, setCheckInEventId] = useState<string | null>(null);
  const [checkInFrom, setCheckInFrom] = useState<View>("events");
  const [viewAs, setViewAsState] = useState<Role | null>(null);
  const [currentSocietyId, setCurrentSocietyId] = useState<string | null>(null);
  const [currentUser, setCurrentUserState] = useState<Profile>(user);
  const [rsvpdEventIds, setRsvpdEventIds] = useState<string[]>(initialRsvpIds);
  const [joinedSociety, setJoinedSociety] = useState(
    initialSocieties.find((s) => s.id === user.societyId)?.name ?? ""
  );
  const [localSocieties, setLocalSocieties] = useState<Society[]>(initialSocieties);
  const [localClaims, setLocalClaims] = useState<ReimbursementClaim[]>(initialClaims);
  const [localEvents, setLocalEvents] = useState<OrchidEvent[]>(initialEvents);
  const [localForums, setLocalForums] = useState<ForumBoard[]>(initialForums);
  const [localResources, setLocalResources] = useState<Resource[]>(initialResources);
  const [permissions, setPermissions] = useState<PermissionsMatrix>(DEFAULT_PERMISSIONS);
  const [claimStatuses, setClaimStatuses] = useState<Record<string, ClaimStatus>>({});
  const [threads, setThreads] = useState<ThreadItem[]>([]);

  // Starts empty: there used to be a "University email verified" message here, but nothing checks the email
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  function announce(message: string) {
    setToast(message);
  }

  function setCurrentUser(profile: Profile) {
    setCurrentUserState(profile);
    const rolePerms = permissions[profile.role];
    const VIEW_FEATURE_MAP: Partial<Record<View, FeatureKey>> = {
      admin: "nav_admin",
      "society-admin": "nav_society_admin",
      forums: "nav_forums",
      resources: "nav_resources",
      events: "nav_events",
      societies: "nav_societies"
    };
    const requiredFeature = VIEW_FEATURE_MAP[view];
    if (requiredFeature && profile.role !== "super_admin" && !rolePerms?.[requiredFeature]) {
      setView("dashboard");
    }
    announce(`Switched to ${profile.name} (${profile.role.replace(/_/g, " ")})`);
  }

  // Mapping from view → required feature key (undefined = always accessible)
  const VIEW_PERMISSION: Partial<Record<View, FeatureKey>> = {
    societies:       "nav_societies",
    events:          "nav_events",
    forums:          "nav_forums",
    resources:       "nav_resources",
    "society-admin": "nav_society_admin",
    admin:           "nav_admin",
    "admin-data":    "nav_admin",
    "access-control":"nav_admin",
    claims:          "submit_claims",
  };

  function guardedSetView(next: View) {
    const feature = VIEW_PERMISSION[next];
    const role = viewAs ?? currentUser.role;
    if (next === "claims") {
      setView(claimsAllowed(role) ? "claims" : "dashboard");
      return;
    }
    // Check-in: the screen itself checks that this person runs the event
    if (next === "checkin-admin") {
      setView(EVENT_RUNNER_ROLES.includes(role) ? "checkin-admin" : "dashboard");
      return;
    }
    if (feature) {
      const allowed = role === "super_admin" || permissions[role]?.[feature] === true;
      // Extra guard: admin-data and access-control are super_admin / ukssc_staff only
      const dataViews: View[] = ["admin-data", "access-control"];
      const dataOnly = dataViews.includes(next) && role !== "super_admin" && role !== "ukssc_staff";
      if (!allowed || dataOnly) {
        setView("dashboard");
        return;
      }
    }
    setView(next);
  }

  function viewSociety(id: string) {
    setCurrentSocietyId(id);
    setView("society-detail");
  }

  function editSociety(id: string) {
    setCurrentSocietyId(id);
    setView("society-admin");
  }

  function updateSociety(id: string, patch: Partial<Society>) {
    setLocalSocieties((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }

  function setPermission(role: Role, feature: FeatureKey, value: boolean) {
    setPermissions((prev) => ({
      ...prev,
      [role]: { ...(prev[role] ?? {}), [feature]: value }
    }));
  }

  function setDemoRole(role: SampleRole) {
    const profile = sampleProfiles[role];
    setCurrentUserState(profile);
    setJoinedSociety(initialSocieties.find((s) => s.id === profile.societyId)?.name ?? "");
    // The sample RSVPs belong to the sample student; everyone else starts with none
    setRsvpdEventIds(role === "student_member" ? initialRsvpIds : []);
    setViewAsState(null);
    setView("dashboard");
  }

  function openSocietyAdmin(tab: SocietyAdminTab) {
    setSocietyAdminTab(tab);
    guardedSetView("society-admin");
  }

  function openCheckIn(eventId: string, from: View) {
    setCheckInEventId(eventId);
    setCheckInFrom(from);
    guardedSetView("checkin-admin");
  }

  function leaveCheckIn() {
    if (checkInFrom === "society-admin") openSocietyAdmin("events");
    else guardedSetView(checkInFrom);
  }

  function setViewAs(role: Role | null) {
    setViewAsState(role);
    setView("dashboard");
  }

  function claimsAllowed(role: Role) {
    return CLAIM_REVIEWER_ROLES.includes(role) || permissions[role]?.submit_claims === true;
  }
  const canUseClaims = claimsAllowed(viewAs ?? currentUser.role);

  function can(feature: FeatureKey): boolean {
    const role = viewAs ?? currentUser.role;
    if (role === "super_admin") return true;
    return permissions[role]?.[feature] ?? false;
  }

  return (
    <AppContext.Provider value={{ demo, setDemoRole, societyAdminTab, openSocietyAdmin, checkInEventId, checkInFrom, openCheckIn, leaveCheckIn, view, setView, navigate: guardedSetView, toast, announce, viewAs, setViewAs, rsvpdEventIds, setRsvpdEventIds, joinedSociety, setJoinedSociety, claimStatuses, setClaimStatuses, localClaims, setLocalClaims, localEvents, setLocalEvents, localForums, setLocalForums, localResources, setLocalResources, threads, setThreads, currentUser, setCurrentUser, currentSocietyId, viewSociety, editSociety, localSocieties, setLocalSocieties, updateSociety, permissions, setPermission, can, canUseClaims }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}

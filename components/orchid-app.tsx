"use client";

import { Suspense, lazy, useEffect } from "react";
import { AppProvider, EVENT_RUNNER_ROLES, useApp } from "@/lib/app-context";
import { ErrorBoundary } from "@/components/error-boundary";
import { Sidebar } from "@/components/layout/sidebar";
import type { ForumBoard, OrchidEvent, Profile, ReimbursementClaim, Resource, Society } from "@/lib/types";

const DashboardView = lazy(() => import("@/components/views/dashboard-view").then((m) => ({ default: m.DashboardView })));
const SocietyDirectory = lazy(() => import("@/components/views/society-directory").then((m) => ({ default: m.SocietyDirectory })));
const SocietyDetail = lazy(() => import("@/components/views/society-detail").then((m) => ({ default: m.SocietyDetail })));
const SocietyAdmin = lazy(() => import("@/components/views/society-admin").then((m) => ({ default: m.SocietyAdmin })));
const AccessControl = lazy(() => import("@/components/views/access-control").then((m) => ({ default: m.AccessControl })));
const EventsHub = lazy(() => import("@/components/views/events-hub").then((m) => ({ default: m.EventsHub })));
const ForumsView = lazy(() => import("@/components/views/forums-view").then((m) => ({ default: m.ForumsView })));
const ResourcesView = lazy(() => import("@/components/views/resources-view").then((m) => ({ default: m.ResourcesView })));
const AdminView = lazy(() => import("@/components/views/admin-view").then((m) => ({ default: m.AdminView })));
const ClaimsView = lazy(() => import("@/components/views/claims-view").then((m) => ({ default: m.ClaimsView })));
const AdminDataView = lazy(() => import("@/components/views/admin-data").then((m) => ({ default: m.AdminDataView })));
const SettingsView = lazy(() => import("@/components/views/settings-view").then((m) => ({ default: m.SettingsView })));
const CheckinView  = lazy(() => import("@/components/views/checkin-view").then((m) => ({ default: m.CheckinView })));

function ViewSkeleton() {
  return <div className="stitch-main" style={{ paddingTop: 40 }} aria-busy="true" aria-label="Loading…" />;
}

const ROLE_LABELS: Record<string, string> = {
  student_member: "a student",
  society_admin: "a society committee",
  ukssc_staff: "UKSSC staff",
  finance_reviewer: "UKSSC finance",
  alumni: "an alum",
  sponsor: "a sponsor",
};

function AppShell() {
  const { view, toast, viewAs, setViewAs, can, canUseClaims, currentUser } = useApp();
  // Roles allowed to reach data-management and access-control sub-views
  const canManageData = currentUser.role === "super_admin" || currentUser.role === "ukssc_staff";
  const runsEvents = EVENT_RUNNER_ROLES.includes(viewAs ?? currentUser.role);
  // Screens change without a page load, so start each one at the top, as a new page would
  useEffect(() => { window.scrollTo(0, 0); }, [view]);
  return (
    <div className="stitch-app">
      <Sidebar />
      <div className="stitch-body">
        {viewAs && (
          <div role="status" className="app-preview-bar">
            <span>You’re previewing Orchid as {ROLE_LABELS[viewAs] ?? viewAs}. The links and home screen are theirs.</span>
            <button type="button" onClick={() => setViewAs(null)}>Stop previewing</button>
          </div>
        )}
        {toast ? <div className="toast" role="status" aria-live="polite">{toast}</div> : null}
        <ErrorBoundary>
          <Suspense fallback={<ViewSkeleton />}>
            {view === "dashboard"     && <DashboardView />}
            {view === "societies"     && can("nav_societies")     && <SocietyDirectory />}
            {view === "society-detail" && <SocietyDetail />}
            {view === "society-admin" && can("nav_society_admin") && <SocietyAdmin />}
            {/* admin-data + access-control: super_admin / ukssc_staff only — not finance_reviewer */}
            {view === "access-control" && canManageData && <AccessControl />}
            {view === "events"        && can("nav_events")        && <EventsHub />}
            {view === "forums"        && can("nav_forums")        && <ForumsView />}
            {view === "resources"     && can("nav_resources")     && <ResourcesView />}
            {view === "admin"         && can("nav_admin")         && <AdminView />}
            {view === "claims"        && canUseClaims             && <ClaimsView />}
            {view === "admin-data"    && canManageData            && <AdminDataView />}
            {view === "settings"      && <SettingsView />}
            {view === "checkin-admin" && runsEvents               && <CheckinView />}
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  );
}

type OrchidAppProps = {
  /** No database connected: the initial data is sample data. */
  demo?: boolean;
  initialUser: Profile | null;
  initialSocieties: Society[];
  initialClaims: ReimbursementClaim[];
  initialEvents: OrchidEvent[];
  initialForums: ForumBoard[];
  initialResources: Resource[];
  initialRsvpIds: string[];
};

export function OrchidApp({
  demo = false,
  initialUser,
  initialSocieties,
  initialClaims,
  initialEvents,
  initialForums,
  initialResources,
  initialRsvpIds,
}: OrchidAppProps) {
  return (
    <AppProvider
      demo={demo}
      initialUser={initialUser}
      initialSocieties={initialSocieties}
      initialClaims={initialClaims}
      initialEvents={initialEvents}
      initialForums={initialForums}
      initialResources={initialResources}
      initialRsvpIds={initialRsvpIds}
    >
      <AppShell />
    </AppProvider>
  );
}

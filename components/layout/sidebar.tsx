"use client";

import { List, X } from "@phosphor-icons/react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { CLAIM_REVIEWER_ROLES, useApp, type View } from "@/lib/app-context";
import { sampleRoleLabels, type SampleRole } from "@/lib/sample-data";
import type { Role } from "@/lib/types";

// The app's one navigation: a slim column from 1024px, and a top bar with a Menu button below
// that, which opens the same column over the page. Each role gets only the links it uses.

const ROLE_LABELS: Record<Role, string> = {
  student_member: "Student",
  society_admin: "Committee",
  ukssc_staff: "UKSSC staff",
  finance_reviewer: "UKSSC finance",
  super_admin: "Super admin",
  alumni: "Alum",
  sponsor: "Sponsor",
};

const PREVIEW_ROLES: { role: Role; label: string }[] = [
  { role: "student_member", label: "Student" },
  { role: "society_admin", label: "Society committee" },
  { role: "ukssc_staff", label: "UKSSC staff" },
  { role: "finance_reviewer", label: "UKSSC finance" },
  { role: "alumni", label: "Alum" },
  { role: "sponsor", label: "Sponsor" },
];

type NavItem = { id: View; label: string };

function useNavItems(): { main: NavItem[]; tools: NavItem[] } {
  const { can, canUseClaims, currentUser, viewAs } = useApp();
  const role = viewAs ?? currentUser.role;

  const main: NavItem[] = [{ id: "dashboard", label: "Home" }];
  if (can("nav_events")) main.push({ id: "events", label: "Events" });
  if (can("nav_forums")) main.push({ id: "forums", label: "Forums" });
  if (can("nav_societies")) main.push({ id: "societies", label: "Societies" });
  if (can("nav_resources")) main.push({ id: "resources", label: "Resources" });

  const tools: NavItem[] = [];
  if (role === "society_admin" && currentUser.societyId && can("nav_society_admin")) tools.push({ id: "society-admin", label: "Manage society" });
  if (canUseClaims && (CLAIM_REVIEWER_ROLES.includes(role) || currentUser.societyId)) tools.push({ id: "claims", label: "Claims" });
  if (can("nav_admin")) tools.push({ id: "admin", label: "Admin" });

  return { main, tools };
}

function initialsOf(name: string) {
  return name.split(" ").filter(Boolean).map((n) => n[0]).join("").slice(0, 2).toUpperCase() || "?";
}

export function Sidebar() {
  const { view, navigate, openSocietyAdmin, currentUser, viewAs, setViewAs, demo, setDemoRole } = useApp();
  const { main, tools } = useNavItems();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  // The phone menu: Escape closes it, focus moves into it on open and back to Menu on close
  useEffect(() => {
    if (open) {
      closeButton.current?.focus();
      const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
      window.addEventListener("keydown", onKey);
      wasOpen.current = true;
      return () => window.removeEventListener("keydown", onKey);
    }
    if (wasOpen.current) menuButton.current?.focus();
  }, [open]);

  function go(id: View) {
    setOpen(false);
    if (id === "society-admin") openSocietyAdmin("profile");
    else navigate(id);
  }

  const link = (item: NavItem) => {
    const active = view === item.id || (item.id === "societies" && view === "society-detail");
    return (
      <li key={item.id}>
        <button type="button" className="app-nav-link" aria-current={active ? "page" : undefined} onClick={() => go(item.id)}>
          {item.label}
        </button>
      </li>
    );
  };

  const role = viewAs ?? currentUser.role;

  return (
    <>
      <header className="app-topbar">
        <button type="button" className="app-brand" onClick={() => go("dashboard")} aria-label="Orchid home">
          <Image src="/media/ukssc/ukssc-crest.png" alt="" width={30} height={28} />
          <span>Orchid</span>
        </button>
        <button ref={menuButton} type="button" className="app-menu-button" aria-expanded={open} aria-controls="app-sidebar" onClick={() => setOpen(true)}>
          <List size={20} aria-hidden /> Menu
        </button>
      </header>

      {open && <div className="app-scrim" onClick={() => setOpen(false)} aria-hidden />}

      <aside id="app-sidebar" className={`app-sidebar${open ? " is-open" : ""}`} aria-label="Orchid">
        <div className="app-sidebar-head">
          <button type="button" className="app-brand" onClick={() => go("dashboard")} aria-label="Orchid home">
            <Image src="/media/ukssc/ukssc-crest.png" alt="" width={30} height={28} />
            <span>Orchid</span>
          </button>
          <button ref={closeButton} type="button" className="app-close-button" onClick={() => setOpen(false)}>
            <X size={18} aria-hidden /> Close
          </button>
        </div>

        <nav aria-label="Primary">
          <ul className="app-nav">{main.map(link)}</ul>
          {tools.length > 0 && <ul className="app-nav app-nav--tools">{tools.map(link)}</ul>}
        </nav>

        <div className="app-sidebar-foot">
          {demo && (
            <div className="app-sample">
              <p className="app-sample-title">Sample data</p>
              <p>No database is connected, so the people, events and claims here are made up and nothing is saved.</p>
              <label htmlFor="sample-role">See Orchid as</label>
              <select id="sample-role" value={currentUser.role} onChange={(e) => { setOpen(false); setDemoRole(e.target.value as SampleRole); }}>
                {sampleRoleLabels.map(({ role: r, label }) => <option key={r} value={r}>{label}</option>)}
              </select>
            </div>
          )}

          {!demo && currentUser.role === "super_admin" && (
            <div className="app-sample">
              <label htmlFor="preview-role">Preview as</label>
              <select id="preview-role" value={viewAs ?? ""} onChange={(e) => { setOpen(false); setViewAs((e.target.value as Role) || null); }}>
                <option value="">Yourself (super admin)</option>
                {PREVIEW_ROLES.map(({ role: r, label }) => <option key={r} value={r}>{label}</option>)}
              </select>
            </div>
          )}

          <div className="app-you">
            <span className="app-avatar" aria-hidden>{initialsOf(currentUser.name)}</span>
            <span className="app-you-text">
              <span className="app-you-name">{currentUser.name}</span>
              <span className="app-you-role">{ROLE_LABELS[role] ?? role}</span>
            </span>
          </div>

          <ul className="app-nav">
            {link({ id: "settings", label: "Settings" })}
            <li>
              {demo ? (
                <a className="app-nav-link" href="/">Log out</a>
              ) : (
                <form action="/api/auth/signout" method="POST">
                  <button className="app-nav-link" type="submit">Log out</button>
                </form>
              )}
            </li>
          </ul>
        </div>
      </aside>
    </>
  );
}

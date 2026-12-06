"use client";

import { useApp } from "@/lib/app-context";
import { CommitteeHome } from "@/components/views/home/committee-home";
import { FinanceHome } from "@/components/views/home/finance-home";
import { GuestHome } from "@/components/views/home/guest-home";
import { StaffHome } from "@/components/views/home/staff-home";
import { StudentHome } from "@/components/views/home/student-home";

// Home: one screen per role, each shaped around that role's main job (see components/views/home).
// A super admin previewing another role sees that role's home.

export function DashboardView() {
  const { currentUser, viewAs } = useApp();
  const role = viewAs ?? currentUser.role;

  switch (role) {
    case "society_admin":
      return <CommitteeHome />;
    case "finance_reviewer":
      return <FinanceHome />;
    case "ukssc_staff":
    case "super_admin":
      return <StaffHome />;
    case "alumni":
    case "sponsor":
      return <GuestHome />;
    default:
      return <StudentHome />;
  }
}

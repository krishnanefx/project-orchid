import { OrchidApp } from "@/components/orchid-app";
import { createClient } from "@/lib/supabase-server";
import { getSocieties, getEvents, getForumBoards, getResources, getClaims, getProfile, getUserRsvpIds } from "@/lib/orchid-service";
import { sampleClaims, sampleEvents, sampleForums, sampleProfiles, sampleResources, sampleRsvpIds, sampleSocieties } from "@/lib/sample-data";

export const metadata = {
  title: "Home | Orchid",
  robots: { index: false, follow: false },
};

export default async function DashboardPage() {
  // No database connected: show made-up sample data, labelled as such in the sidebar,
  // so each role's home screen can be seen
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return (
      <OrchidApp
        demo
        initialUser={sampleProfiles.student_member}
        initialSocieties={sampleSocieties}
        initialClaims={sampleClaims}
        initialEvents={sampleEvents}
        initialForums={sampleForums}
        initialResources={sampleResources}
        initialRsvpIds={sampleRsvpIds}
      />
    );
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const profile = user ? await getProfile(user.id) : null;

  const privilegedRoles = ["super_admin", "ukssc_staff", "finance_reviewer"];
  const isPrivileged = profile?.role && privilegedRoles.includes(profile.role);

  const [societies, events, forums, resources, claims, rsvpIds] = await Promise.all([
    getSocieties(),
    getEvents(),
    getForumBoards(),
    getResources(),
    getClaims(isPrivileged ? undefined : profile?.societyId),
    user ? getUserRsvpIds(user.id) : Promise.resolve([]),
  ]);

  return (
    <OrchidApp
      initialUser={profile}
      initialSocieties={societies}
      initialClaims={claims}
      initialEvents={events}
      initialForums={forums}
      initialResources={resources}
      initialRsvpIds={rsvpIds}
    />
  );
}

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";

export async function POST(request: NextRequest) {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  // First filter only. Which events a society admin may check people in to is decided by
  // check_in_rsvp() in the database (0009): only events their own society runs.
  const role = (profile as Record<string, unknown> | null)?.role as string | undefined;
  const canCheckIn = role && ["super_admin", "ukssc_staff", "society_admin"].includes(role);
  if (!canCheckIn) {
    return NextResponse.json({ error: "Insufficient permissions to check in attendees" }, { status: 403 });
  }

  let eventId: string | undefined;
  let profileId: string | undefined;
  try {
    ({ eventId, profileId } = await request.json() as { eventId?: string; profileId?: string });
  } catch {
    return NextResponse.json({ error: "Request body must be JSON" }, { status: 400 });
  }

  if (!eventId || !profileId) {
    return NextResponse.json({ error: "eventId and profileId are required" }, { status: 400 });
  }

  // Marks the RSVP only if it isn't checked in yet, and bumps events.checked_in only then.
  const { data: checkedInAt, error } = await supabase.rpc("check_in_rsvp", {
    p_event_id: eventId,
    p_profile_id: profileId,
  });

  if (error) {
    const status = error.code === "42501" ? 403 : error.code === "22P02" ? 400 : 500;
    return NextResponse.json({ error: error.message }, { status });
  }

  if (!checkedInAt) {
    return NextResponse.json(
      { error: "Already checked in, or this person hasn't RSVPed to this event." },
      { status: 409 }
    );
  }

  await supabase.from("audit_logs").insert({
    actor_id: user.id,
    action: "check_in",
    entity_type: "event_rsvp",
    entity_id: eventId,
    metadata: { profile_id: profileId, checked_in_at: checkedInAt },
  });

  return NextResponse.json({ success: true, checkedInAt });
}

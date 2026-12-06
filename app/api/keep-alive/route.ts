import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";

// Free Supabase projects pause after about a week with no activity, which would take Orchid
// offline. Vercel calls this once a day (vercel.json "crons"), and the one small read below
// counts as activity. It reads nothing private and answers only "ok", so it's safe to leave open.

export const dynamic = "force-dynamic";

export async function GET() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.json({ ok: false, reason: "not connected" }, { status: 503 });
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("signup_societies");
  return NextResponse.json({ ok: !error }, { status: error ? 502 : 200, headers: { "Cache-Control": "no-store" } });
}

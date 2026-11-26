import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";

const DEFAULT_NEXT = "/dashboard";

/**
 * Only allow redirects to a path on this site. "//evil.example" and "/\evil.example" start with
 * a slash but browsers treat them as another host, and "@evil.example" glued onto the origin
 * turns the origin into a username. Anything else falls back to the dashboard.
 */
function safeNextPath(next: string | null, origin: string): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return DEFAULT_NEXT;
  }
  try {
    // The URL parser also strips tabs and newlines, so check the result really stayed on this origin.
    const url = new URL(next, origin);
    if (url.origin !== origin) return DEFAULT_NEXT;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return DEFAULT_NEXT;
  }
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"), origin);

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(next, origin));
    }
  }

  return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent("Authentication failed. Please try again.")}`);
}

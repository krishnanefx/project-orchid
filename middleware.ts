import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * The Content-Security-Policy: which scripts, connections and frames a page may use. Scripts run
 * only if they carry this request's nonce, or were loaded by one that does ('strict-dynamic'), so
 * an injected <script> can't run. Next.js reads the nonce from the request's CSP header and adds
 * it to its own scripts; the root layout reads headers, so every page is rendered per request
 * and gets a fresh nonce. Connections go only to this site, Supabase and Cloudflare Turnstile.
 */
function contentSecurityPolicy(nonce: string, supabaseUrl: string | undefined): string {
  const production = process.env.NODE_ENV === "production";
  const supabase = supabaseUrl ? new URL(supabaseUrl).origin : "";
  const supabaseSocket = supabase.replace(/^https:/, "wss:");
  const turnstile = "https://challenges.cloudflare.com";
  return [
    "default-src 'self'",
    // 'unsafe-eval' only in development, where React's fast refresh needs it
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${turnstile}${production ? "" : " 'unsafe-eval'"}`,
    // Style attributes (React style={…}) need 'unsafe-inline'; styles can't run code
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src 'self' ${supabase} ${supabaseSocket} ${turnstile}`.replace(/\s+/g, " ").trim(),
    `frame-src ${turnstile}`,
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(production ? ["upgrade-insecure-requests"] : [])
  ].join("; ");
}

export async function middleware(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const nonce = btoa(crypto.randomUUID());
  const csp = contentSecurityPolicy(nonce, supabaseUrl);

  /** Passes the request on with the nonce and CSP (read again each time, so refreshed session
   *  cookies are included), and sets the CSP on the response. */
  const forward = () => {
    const headers = new Headers(request.headers);
    headers.set("x-nonce", nonce);
    headers.set("Content-Security-Policy", csp);
    const response = NextResponse.next({ request: { headers } });
    response.headers.set("Content-Security-Policy", csp);
    return response;
  };

  // Pass through if Supabase is not configured (local demo mode)
  if (!supabaseUrl || !supabaseKey) {
    return forward();
  }

  let supabaseResponse = forward();

  const supabase = createServerClient(
    supabaseUrl,
    supabaseKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = forward();
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        }
      }
    }
  );

  // Refresh session — must not run any logic between createServerClient and getUser
  const { data: { user } } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // Redirect unauthenticated users away from protected routes
  if (!user && pathname.startsWith("/dashboard")) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Redirect authenticated users away from auth pages (not reset-password — needs recovery session)
  if (user && (pathname === "/login" || pathname === "/register")) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"
  ]
};

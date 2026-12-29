import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_ORIGIN, getIdentityConfig } from "@/lib/service-availability";

import { getProfileDisplayConfig } from "@/lib/profile-display.mjs";
import { classifyRequest } from "@/lib/request-policy";

function privateHeaders(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  const policy = classifyRequest(pathname, request.method);
  // Public methods and routes are explicit, never dependent on credentials.
  if (policy === "deny" || (policy === "profile-display-update" && !getProfileDisplayConfig())) {
    return privateHeaders(NextResponse.json({
      success: false, code: "SERVICE_TEMPORARILY_UNAVAILABLE",
      message: "Layanan sementara belum tersedia.",
    }, { status: 503 }));
  }
  if (policy === "not-found") {
    return privateHeaders(new NextResponse("Halaman tidak ditemukan.", { status: 404 }));
  }
  if (policy === "public") return NextResponse.next();
  if (policy === "profile-display-update") return privateHeaders(NextResponse.next());
  // Exact login/callback and reviewed maintenance pages cannot access accounts.
  if (policy === "identity-entry" || policy === "maintenance-page") {
    return privateHeaders(NextResponse.next());
  }

  const config = getIdentityConfig();
  if (!config) {
    // The account page returns honest maintenance UI; do not instantiate
    // an SDK or contact the Auth backend when the identity stage is off.
    return privateHeaders(NextResponse.next());
  }

  let response = NextResponse.next({ request });
  try {
    const supabase = createServerClient(config.url, config.key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: updates => {
          for (const { name, value } of updates) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of updates) {
            response.cookies.set(name, value, { ...options, path: "/", secure: true, sameSite: "lax", domain: undefined });
          }
        },
      },
    });
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user?.id) {
      const denied = NextResponse.redirect(AUTH_ORIGIN + "/login");
      for (const cookie of response.cookies.getAll()) denied.cookies.set(cookie);
      return privateHeaders(denied);
    }
    // /akun revalidates identity and email confirmation on the server;
    // passing this refresh layer grants no data/transaction access.
    return privateHeaders(response);
  } catch {
    return privateHeaders(NextResponse.redirect(AUTH_ORIGIN + "/login"));
  }
}

export const config = {
  // Match all paths, including apparent files on protected surfaces.
  matcher: ["/:path*"],
};

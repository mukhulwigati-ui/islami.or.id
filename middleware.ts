import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_ORIGIN, getIdentityConfig } from "@/lib/service-availability";

function under(pathname: string, path: string) {
  return pathname === path || pathname.startsWith(path + "/");
}

function privateHeaders(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Legacy public editorial URLs redirect independently of sessions. Never
  // invoke account authentication or refresh cookies on these migrated routes.
  if (pathname === "/news" || request.nextUrl.pathname.startsWith("/news/")) {
    return NextResponse.next();
  }

  // Login/callback themselves validate the explicit identity stage.
  if (under(pathname, "/login") || under(pathname, "/auth")) {
    return privateHeaders(NextResponse.next());
  }

  // Public home, campaigns, search, sitemap and info pages never need Auth.
  // Other data/financial routes are closed at their own route entrypoints.
  if (!under(pathname, "/akun")) {
    return NextResponse.next();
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
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|webp|svg|gif|ico|css|js|woff2)$).*)",
  ],
};

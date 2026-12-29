import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { AUTH_ORIGIN, getIdentityConfig } from "@/lib/service-availability";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow" };

function loginFailure() {
  const response = NextResponse.redirect(AUTH_ORIGIN + "/login");
  for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
  return response;
}

export async function GET(request: Request) {
  const config = getIdentityConfig();
  if (!config) return Response.json({ success: false, message: "Layanan akun sementara belum tersedia." }, { status: 503, headers });

  const url = new URL(request.url);
  if (url.origin !== AUTH_ORIGIN) return Response.json({ success: false }, { status: 400, headers });
  const code = url.searchParams.get("code");
  if (!code) return loginFailure();

  const cookieStore = await cookies();
  const response = NextResponse.redirect(AUTH_ORIGIN + "/akun");
  for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
  try {
    const supabase = createServerClient(config.url, config.key, {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: updates => {
          for (const { name, value, options } of updates) {
            response.cookies.set(name, value, { ...options, path: "/", domain: undefined, secure: true, sameSite: "lax" });
          }
        },
      },
    });
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.user?.id || !data.user.email || !data.user.email_confirmed_at) return loginFailure();
    return response;
  } catch {
    return loginFailure();
  }
}

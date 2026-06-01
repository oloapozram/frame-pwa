import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { IS_PLACEHOLDER } from "@/lib/supabase/env";

const PROTECTED_PREFIXES = ["/onboarding", "/api/ai", "/api/admin"];
const PUBLIC_ROUTES = new Set(["/login", "/auth/callback", "/api/health"]);

export async function middleware(request: NextRequest) {
  const response = await updateSession(request);

  // In placeholder mode, skip all auth gating
  if (IS_PLACEHOLDER) return response;

  const path = request.nextUrl.pathname;

  // Always allow public routes
  if (PUBLIC_ROUTES.has(path)) return response;

  // Check if path is protected
  const protectedHit = PROTECTED_PREFIXES.some((p) => path.startsWith(p));
  if (!protectedHit) return response;

  // updateSession already refreshed the session; check user from cookies
  const { getServerSupabase } = await import("@/lib/supabase/server");
  const supabase = await getServerSupabase();
  if (!supabase) return response;

  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.json|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

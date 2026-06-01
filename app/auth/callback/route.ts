import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SUPABASE_URL, SUPABASE_ANON_KEY, IS_PLACEHOLDER } from "@/lib/supabase/env";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/training";

  if (IS_PLACEHOLDER || !code) {
    return NextResponse.redirect(`${origin}/training`);
  }

  const cookieStore = await cookies();
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() { return cookieStore.getAll(); },
      setAll(items) {
        items.forEach(({ name, value, options }) =>
          cookieStore.set(name, value, options)
        );
      },
    },
  });

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.error("auth callback error:", error);
    return NextResponse.redirect(`${origin}/login?error=auth`);
  }

  // Check onboarding state — redirect to /onboarding if not completed
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const { data: onboarding } = await supabase
      .from("onboarding_state")
      .select("step, completed:step")
      .eq("user_id", user.id)
      .maybeSingle();

    // If no onboarding row yet, or step !== 'complete', go to onboarding
    if (!onboarding || (onboarding as { step: string }).step !== "complete") {
      return NextResponse.redirect(`${origin}/onboarding`);
    }
  }

  // next param guards against open-redirect: only allow relative paths
  const redirectPath = next.startsWith("/") ? next : "/training";
  return NextResponse.redirect(`${origin}${redirectPath}`);
}

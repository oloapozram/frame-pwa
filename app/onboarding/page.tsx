import { redirect } from "next/navigation";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import { getServerSupabase } from "@/lib/supabase/server";

export default async function OnboardingIndex() {
  if (IS_PLACEHOLDER) {
    redirect("/onboarding/basic");
  }

  const sb = await getServerSupabase();
  if (!sb) {
    redirect("/onboarding/basic");
  }

  const { data: { user } } = await sb.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  const { data } = await sb
    .from("onboarding_state")
    .select("step")
    .eq("user_id", user.id)
    .maybeSingle();

  const step = data?.step;

  switch (step) {
    case "goals":
      redirect("/onboarding/goals");
    case "constraints":
      redirect("/onboarding/constraints");
    case "photos":
      redirect("/onboarding/photos");
    case "review":
      redirect("/onboarding/review");
    case "plan":
      redirect("/training");
    case "complete":
      redirect("/training");
    default:
      redirect("/onboarding/basic");
  }
}

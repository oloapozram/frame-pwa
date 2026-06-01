import { getServerSupabase } from "@/lib/supabase/server";

export interface RateLimitResult {
  ok: boolean;
  count: number;
}

export async function checkAndRecordLimit(
  userId: string,
  route: string,
  max: number,
  windowHours: number = 24
): Promise<RateLimitResult> {
  const supabase = await getServerSupabase();
  if (!supabase) return { ok: true, count: 0 }; // placeholder mode: no limit

  const since = new Date(
    Date.now() - windowHours * 3600 * 1000
  ).toISOString();

  const { count, error } = await supabase
    .from("ai_usage")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("route", route)
    .gte("created_at", since);

  if (error) {
    // On error, allow (fail open — don't block the user due to our infra issue)
    console.error("rate-limit check error:", error);
    return { ok: true, count: 0 };
  }

  const current = count ?? 0;
  if (current >= max) return { ok: false, count: current };
  return { ok: true, count: current };
}

export async function recordUsage(params: {
  userId: string;
  route: string;
  inputTokens: number;
  outputTokens: number;
  costEstimate: number;
  modelUsed: string;
}): Promise<void> {
  const supabase = await getServerSupabase();
  if (!supabase) return; // placeholder mode: skip

  const { error } = await supabase.from("ai_usage").insert({
    user_id: params.userId,
    route: params.route,
    input_tokens: params.inputTokens,
    output_tokens: params.outputTokens,
    cost_estimate: params.costEstimate,
    model_used: params.modelUsed,
  });

  if (error) {
    // Log but don't throw — usage recording failure should not block the response
    console.error("ai_usage insert error:", error);
  }
}

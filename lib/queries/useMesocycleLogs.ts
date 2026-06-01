"use client";

import { useQuery } from "@tanstack/react-query";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import { getBrowserSupabase } from "@/lib/supabase/client";
import type { CycleLog } from "@/lib/cycle-stats";

/**
 * All set_logs for one mesocycle, keyed by mesocycle_id (added in migration 0013).
 * Powers the CYCLE dashboard aggregations (volume-by-muscle, top-lifts, weekly volume).
 * Returns only the fields cycle-stats needs. RLS scopes rows to the calling user.
 */
async function fetchMesocycleLogs(mesocycleId: string): Promise<CycleLog[]> {
  const supabase = getBrowserSupabase();
  if (!supabase) return [];
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return [];

  const { data, error } = await supabase
    .from("set_logs")
    .select("exercise_id, weight, reps, done, date")
    .eq("user_id", userData.user.id)
    .eq("mesocycle_id", mesocycleId);

  if (error) throw error;

  return (data ?? []).map((r) => ({
    exerciseId: r.exercise_id,
    weight: Number(r.weight),
    reps: r.reps,
    done: r.done,
    date: r.date,
  }));
}

/**
 * Fetch every set_log belonging to a mesocycle.
 * Disabled (and resolves []) when no mesocycleId is available yet, so the
 * dashboard renders a clean empty-state instead of firing a bad query.
 */
export function useMesocycleLogs(mesocycleId: string | null | undefined) {
  return useQuery<CycleLog[]>({
    queryKey: ["mesocycleLogs", mesocycleId],
    queryFn: () =>
      IS_PLACEHOLDER || !mesocycleId
        ? Promise.resolve([])
        : fetchMesocycleLogs(mesocycleId),
    enabled: !!mesocycleId,
    staleTime: 60 * 1000,
  });
}

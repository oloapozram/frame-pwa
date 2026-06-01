"use client";

import { useQuery } from "@tanstack/react-query";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import { getPhaseForWeek } from "@/lib/phases";

export interface Mesocycle {
  id: string;
  userId: string;
  programId: string;
  number: number;
  startedAt: string;
  currentWeek: number;
  phase: "accumulation" | "build" | "peak" | "deload" | "re-test";
  weekStartedAt: string;
  completedAt: string | null;
  rotationsCompleted: { week: number; exerciseId: string; newExerciseId: string }[];
  notes?: string;
}

export interface ProgressionRule {
  id: string;
  userId: string;
  exerciseId: string;
  type: "compound" | "isolation";
  currentBaselineWeight: number;
  currentBaselineReps: number;
  consecutiveStalls: number;
  lastUpdated: string;
}

export interface MesocycleData {
  mesocycle: Mesocycle;
  progressionRules: ProgressionRule[];
}

function deriveWeekStartedAt(startDate: string, currentWeek: number): string {
  const start = new Date(startDate + "T00:00:00Z");
  start.setUTCDate(start.getUTCDate() + (currentWeek - 1) * 7);
  return start.toISOString();
}

async function fetchActiveMesocycle(): Promise<MesocycleData | null> {
  const supabase = getBrowserSupabase();
  if (!supabase) return null;

  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return null;

  // Migration 0013 uses status enum + mc_number/start_date columns (not completed_at/number).
  const { data: meso, error: mesoErr } = await supabase
    .from("mesocycles")
    .select(
      "id, user_id, program_id, mc_number, start_date, current_week, status, length_weeks, pending_program_id, updated_at, completed_at, rotations_completed"
    )
    .eq("user_id", userData.user.id)
    .eq("status", "active")
    .order("start_date", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (mesoErr || !meso) return null;

  // Rules are scoped via mesocycle_id (RLS chains through to user via mesocycles ownership).
  const { data: rules, error: rulesErr } = await supabase
    .from("progression_rules")
    .select(
      "id, mesocycle_id, exercise_id, current_baseline_weight, current_baseline_reps, last_assessed_at"
    )
    .eq("mesocycle_id", meso.id);

  if (rulesErr) return null;

  const phaseRule = getPhaseForWeek(meso.current_week);

  const mesocycle: Mesocycle = {
    id: meso.id,
    userId: meso.user_id,
    programId: meso.program_id,
    number: meso.mc_number,
    startedAt: meso.start_date,
    currentWeek: meso.current_week,
    phase: phaseRule.phase,
    weekStartedAt: deriveWeekStartedAt(meso.start_date, meso.current_week),
    completedAt:
      meso.completed_at ?? (meso.status === "completed" ? meso.updated_at : null),
    rotationsCompleted: Array.isArray(meso.rotations_completed)
      ? (meso.rotations_completed as Mesocycle["rotationsCompleted"])
      : [],
    notes: undefined,
  };

  const progressionRules: ProgressionRule[] = (rules ?? []).map((r) => ({
    id: r.id,
    userId: userData.user!.id,
    exerciseId: r.exercise_id,
    type: "compound",
    currentBaselineWeight: Number(r.current_baseline_weight),
    currentBaselineReps: r.current_baseline_reps,
    consecutiveStalls: 0,
    lastUpdated: r.last_assessed_at,
  }));

  return { mesocycle, progressionRules };
}

/** Fetch active mesocycle + progression rules.
 *  Returns null when user has no active mesocycle.
 *  RLS scopes data to calling user — service role NOT required.
 */
export function useMesocycle() {
  return useQuery<MesocycleData | null>({
    queryKey: ["mesocycle", "active"],
    queryFn: () => (IS_PLACEHOLDER ? Promise.resolve(null) : fetchActiveMesocycle()),
    staleTime: 60 * 1000,
  });
}

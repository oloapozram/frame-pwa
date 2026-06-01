"use client";

import { useQuery } from "@tanstack/react-query";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { PROGRAM_V7, ProgramExercise, todayDayKey } from "@/lib/program-v7";

export type { ProgramExercise };
export { todayDayKey };

type DayKey = "mon" | "tue" | "thu" | "fri";

/** Filter exercises for a given day from any exercises array (DB or static). */
export function exercisesForDay(day: DayKey, exercises?: ProgramExercise[]): ProgramExercise[] {
  return (exercises ?? PROGRAM_V7)
    .filter((e) => e.day === day)
    .sort((a, b) => a.order - b.order);
}

export interface ActiveProgram {
  // null = static demo or RLS-denied; populated = a real DB program (incl.
  // the "error" source case, where the program row exists but has zero
  // program_exercises rows — see fetchActiveProgram below).
  id: string | null;
  name: string;
  // "db"     — DB program with real exercises
  // "static" — demo fallback (PROGRAM_V7); no auth / no supabase / RLS denial / fetch error
  // "error"  — DB program EXISTS but program_exercises is empty (ghost program
  //            from a partial finalize). Consumers MUST show an error UI
  //            instead of silently rendering PROGRAM_V7.
  source: "db" | "static" | "error";
  exercises: ProgramExercise[];
  // Only set when source === "error". Tells the UI WHY the program is empty.
  error?: "no_exercises";
}

// Exported for unit tests — see __tests__/useProgram-fetch-error.test.ts.
// Hook callers should still use useActiveProgram(); this surface is internal.
export async function fetchActiveProgram(): Promise<ActiveProgram> {
  const supabase = getBrowserSupabase();
  if (!supabase) return staticProgram();

  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return staticProgram();

  // Fetch active program from DB
  const { data: program, error: pErr } = await supabase
    .from("programs")
    .select("id, name")
    .eq("user_id", userData.user.id)
    .eq("active", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (pErr || !program) return staticProgram();

  // Fetch exercises for that program
  const { data: exercises, error: eErr } = await supabase
    .from("program_exercises")
    .select("id, day, order, name, sets, reps_target, rir, muscle_group, notes, progression")
    .eq("program_id", program.id)
    .order("order", { ascending: true });

  // A logged-in user with a real program row is NOT a demo. If the
  // exercises fetch fails (network, RLS, transient PostgREST error) we used
  // to silently fall back to PROGRAM_V7 — which made a real failure look
  // exactly like demo mode and masked it from the user. Now we surface the
  // failure as source: "error" so the consumers (training, cycle) render
  // their error UI and offer retry, instead of training the wrong plan.
  //
  // Static demo is reserved for the legitimately-unauthenticated /
  // no-program-row case (handled above).
  if (eErr) {
    return {
      id: program.id,
      name: program.name,
      source: "error",
      exercises: [],
      error: "no_exercises",
    };
  }
  // Zero exercises (the ghost-program case) and a `null` data response
  // collapse to the same error state — both mean we have a program row
  // with no usable exercise data.
  if (!exercises || exercises.length === 0) {
    return {
      id: program.id,
      name: program.name,
      source: "error",
      exercises: [],
      error: "no_exercises",
    };
  }

  // Layer 3 recovery: ensure an active MC1 exists for this program.
  // Heals legacy/preserved users (already have MC1 → RPC returns existing id,
  // no insert) and any pre-fix orphan (program + step=complete + mesocycles=0)
  // on their next /training or /cycle load. Fire-and-forget — non-fatal so
  // a transient RPC failure never breaks the program load path.
  // IS_PLACEHOLDER: supabase is null above → we never reach this branch.
  void supabase
    .rpc("ensure_active_mesocycle", { p_program_id: program.id })
    .then(({ error }) => {
      if (error) console.error("fetchActiveProgram: ensure_active_mesocycle failed:", error.message);
    });

  return {
    id: program.id,
    name: program.name,
    source: "db",
    exercises: exercises.map((r) => ({
      id: r.id,
      day: r.day as "mon" | "tue" | "thu" | "fri",
      order: r.order,
      name: r.name,
      sets: r.sets,
      repsTarget: r.reps_target,
      rir: r.rir,
      muscleGroup: r.muscle_group,
      ...(r.notes ? { notes: r.notes } : {}),
      ...(r.progression ? { progression: r.progression } : {}),
    })),
  };
}

function staticProgram(): ActiveProgram {
  return {
    id: null,
    name: "4-Day Upper/Lower",
    source: "static",
    exercises: PROGRAM_V7,
  };
}

export function useActiveProgram() {
  return useQuery<ActiveProgram>({
    queryKey: ["activeProgram"],
    queryFn: () => (IS_PLACEHOLDER ? Promise.resolve(staticProgram()) : fetchActiveProgram()),
    staleTime: 5 * 60 * 1000, // 5 min — program changes rarely
  });
}

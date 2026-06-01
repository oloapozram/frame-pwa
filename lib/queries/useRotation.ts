"use client";

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { useSubstitute } from "@/lib/queries/useSubstitute";
import type { AlternativeExercise } from "@/lib/exercise-alternatives";
import type { CompletedRotation } from "@/lib/rotation";

/**
 * useRotation — applies a scheduled rotation.
 *
 * A rotation IS a scheduled permanent substitution, so this reuses
 * useSubstitute().swapPermanent (the program_exercises UPDATE) rather than
 * inventing a new endpoint. After the swap lands it appends the rotation to
 * mesocycles.rotations_completed so RotationPrompt won't re-prompt this week.
 */
export function useRotation(date: string, mesocycleId: string, exerciseId: string) {
  const qc = useQueryClient();
  const { swapPermanent } = useSubstitute(date, exerciseId);

  const applyRotation = useCallback(
    async (
      alt: AlternativeExercise,
      weekNumber: number
    ): Promise<{ ok: boolean; message: string }> => {
      // 1. Permanent swap in program_exercises (reuses substitute path).
      const result = await swapPermanent(alt);
      if (!result.ok) return result;

      // 2. Append to mesocycles.rotations_completed (idempotent per week).
      if (!IS_PLACEHOLDER) {
        const supabase = getBrowserSupabase();
        if (supabase) {
          const { data: meso } = await supabase
            .from("mesocycles")
            .select("rotations_completed")
            .eq("id", mesocycleId)
            .maybeSingle();

          const existing: CompletedRotation[] = Array.isArray(meso?.rotations_completed)
            ? (meso!.rotations_completed as CompletedRotation[])
            : [];

          // Guard: don't double-append the same week.
          if (!existing.some((r) => r.week === weekNumber)) {
            const next: CompletedRotation[] = [
              ...existing,
              { week: weekNumber, exerciseId, newExerciseId: alt.id },
            ];
            const { error } = await supabase
              .from("mesocycles")
              .update({ rotations_completed: next })
              .eq("id", mesocycleId);
            if (error) return { ok: false, message: error.message };
          }
        }
      }

      await qc.invalidateQueries({ queryKey: ["mesocycle", "active"] });
      return { ok: true, message: "Rotation applied." };
    },
    [swapPermanent, mesocycleId, exerciseId, qc]
  );

  return { applyRotation };
}

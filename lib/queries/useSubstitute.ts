"use client";

/**
 * useSubstitute — session-local substitution state + permanent swap mutation.
 *
 * Session key: `frame.mock.substitutions.{date}.{exerciseId}`
 * Value stored: JSON-serialised AlternativeExercise
 *
 * Permanent swap: calls Supabase UPDATE on program_exercises and invalidates
 * the ["activeProgram"] query. In placeholder mode logs a warning toast instead.
 */

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import { getBrowserSupabase } from "@/lib/supabase/client";
import type { AlternativeExercise } from "@/lib/exercise-alternatives";

// ── Session-local helpers ──────────────────────────────────────────────────────

function storageKey(date: string, exerciseId: string): string {
  return `frame.mock.substitutions.${date}.${exerciseId}`;
}

export function getSessionSub(date: string, exerciseId: string): AlternativeExercise | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(storageKey(date, exerciseId));
    return raw ? (JSON.parse(raw) as AlternativeExercise) : null;
  } catch {
    return null;
  }
}

export function setSessionSub(date: string, exerciseId: string, alt: AlternativeExercise): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(storageKey(date, exerciseId), JSON.stringify(alt));
}

export function clearSessionSub(date: string, exerciseId: string): void {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(storageKey(date, exerciseId));
}

// ── Permanent swap ─────────────────────────────────────────────────────────────

async function permanentSwap(exerciseId: string, alt: AlternativeExercise): Promise<void> {
  if (IS_PLACEHOLDER) {
    // Placeholder mode: no-op, caller shows warning toast
    return;
  }
  const supabase = getBrowserSupabase();
  if (!supabase) throw new Error("Supabase unavailable");
  const { error } = await supabase
    .from("program_exercises")
    .update({
      name: alt.name,
      muscle_group: alt.muscleGroup,
      sets: alt.sets,
      reps_target: alt.repsTarget,
      rir: alt.rir,
    })
    .eq("id", exerciseId);
  if (error) throw error;
}

// ── Hook ───────────────────────────────────────────────────────────────────────

export function useSubstitute(date: string, exerciseId: string) {
  const qc = useQueryClient();

  const swapToday = useCallback(
    (alt: AlternativeExercise) => {
      setSessionSub(date, exerciseId, alt);
    },
    [date, exerciseId]
  );

  const swapPermanent = useCallback(
    async (alt: AlternativeExercise): Promise<{ ok: boolean; message: string }> => {
      if (IS_PLACEHOLDER) {
        return { ok: false, message: "Permanent swap requires login" };
      }
      try {
        await permanentSwap(exerciseId, alt);
        // Invalidate program cache so next render picks up the new name
        await qc.invalidateQueries({ queryKey: ["activeProgram"] });
        return { ok: true, message: "Exercise swapped permanently." };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Unknown error";
        return { ok: false, message: msg };
      }
    },
    [exerciseId, qc]
  );

  return { swapToday, swapPermanent };
}

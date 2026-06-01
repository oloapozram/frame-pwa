"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

interface StartNextResponse {
  mesocycleId: string;
}

/**
 * useStartNextMesocycle — POSTs to /api/mesocycles/start-next, which calls
 * the `start_next_mesocycle()` Postgres RPC. The RPC reuses the existing
 * program (set_logs.exercise_id cascade-references program_exercises.id,
 * so regenerating the program would destroy historical set_logs lineage)
 * and atomically flips mc1 → 'completed' and inserts mc2 at week 1.
 *
 * On success, invalidates everything mesocycle-derived so the UI flips
 * out of MesocycleCompleteScreen and renders MC2 week 1 immediately.
 */
export function useStartNextMesocycle() {
  const queryClient = useQueryClient();
  return useMutation<StartNextResponse, Error, void>({
    mutationFn: async () => {
      const res = await fetch("/api/mesocycles/start-next", {
        method: "POST",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(body.error ?? "Failed to start next mesocycle");
      }
      return (await res.json()) as StartNextResponse;
    },
    onSuccess: () => {
      // Prefix-match invalidation: ["mesocycle"] also matches
      // ["mesocycle", "active"] under react-query's default key matching.
      queryClient.invalidateQueries({ queryKey: ["mesocycle"] });
      queryClient.invalidateQueries({ queryKey: ["activeProgram"] });
      queryClient.invalidateQueries({ queryKey: ["setLogs"] });
    },
  });
}

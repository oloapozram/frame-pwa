"use client";

import { useQuery } from "@tanstack/react-query";
import { useActiveProgram } from "@/lib/queries/useProgram";
import { useOnboarding } from "@/lib/queries/useOnboarding";
import { fetchLatestAssessment } from "@/lib/queries/useAssessment";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { MOCK_ASSESSMENT } from "@/lib/queries/useAssessment";
import type { PlanExportProps, ExportProgram, ExportMacros, GoalSummary } from "@/components/PlanExport";

// PRIMARY_GOALS label map — mirrors app/onboarding/goals/page.tsx PRIMARY_GOALS.
// Inlined minimal copy to avoid a page-import into lib.
const PRIMARY_GOAL_LABELS: Record<string, string> = {
  "lean-recomp": "Lean Recomp",
  "mass": "Mass",
  "fat-loss": "Fat Loss",
  "athletic": "Athletic",
  "strength": "Strength",
  "general-health": "General Health",
};

// ── Macros fetch (mirrors MacrosPanel.tsx) ────────────────────────────────────

async function fetchProgramMacros(programId: string | null): Promise<ExportMacros | null> {
  if (!programId) return null;

  const sb = getBrowserSupabase();
  if (!sb) return null;

  const { data: macros } = await sb
    .from("program_macros")
    .select(
      "training_calories, training_protein, rest_calories, rest_protein"
    )
    .eq("program_id", programId)
    .maybeSingle();

  if (!macros) return null;

  return {
    trainingDay: {
      calories: macros.training_calories,
      protein: macros.training_protein,
    },
    restDay: {
      calories: macros.rest_calories,
      protein: macros.rest_protein,
    },
  };
}

// ── Hook ──────────────────────────────────────────────────────────────────────

export function usePlanExportData(): PlanExportProps {
  const { data: onboardingState } = useOnboarding();
  const { data: activeProgram } = useActiveProgram();

  // Assessment query
  const { data: assessment = null } = useQuery({
    queryKey: ["latestAssessment"],
    queryFn: () => (IS_PLACEHOLDER ? Promise.resolve(MOCK_ASSESSMENT) : fetchLatestAssessment()),
    staleTime: 5 * 60 * 1000,
  });

  // Macros query — keyed by program id
  const programId = activeProgram?.id ?? null;
  const { data: macros = null } = useQuery({
    queryKey: ["programMacros", programId],
    queryFn: () => (IS_PLACEHOLDER ? Promise.resolve(null) : fetchProgramMacros(programId)),
    enabled: !IS_PLACEHOLDER && programId !== null,
    staleTime: 5 * 60 * 1000,
  });

  // Goal summary from onboarding state
  const goals = onboardingState?.goals;
  const goalSummary: GoalSummary | null = goals
    ? {
        primaryLabel: goals.primary ? (PRIMARY_GOAL_LABELS[goals.primary] ?? goals.primary) : undefined,
        targetWeightKg: goals.targetWeightKg,
        timelineMonths: goals.timelineMonths,
        vision: goals.vision,
      }
    : null;

  // Map active program to ExportProgram shape.
  // The active program stores flat exercises (day/order/name/sets/repsTarget/rir/muscleGroup/notes).
  // Group by day, sort by order, produce sessions.
  let program: ExportProgram | null = null;
  if (activeProgram && activeProgram.source !== "error") {
    const dayOrder: Record<string, number> = { mon: 0, tue: 1, thu: 2, fri: 3 };
    const dayLabels: Record<string, string> = {
      mon: "MON",
      tue: "TUE",
      thu: "THU",
      fri: "FRI",
    };

    const sessionMap = new Map<string, {
      name: string;
      day: string;
      exercises: ExportProgram["sessions"][number]["exercises"];
    }>();

    for (const ex of activeProgram.exercises) {
      const key = ex.day;
      if (!sessionMap.has(key)) {
        sessionMap.set(key, {
          name: dayLabels[key] ?? key.toUpperCase(),
          day: key,
          exercises: [],
        });
      }
      sessionMap.get(key)!.exercises.push({
        order: ex.order,
        name: ex.name,
        sets: ex.sets,
        repsTarget: ex.repsTarget,
        rir: ex.rir,
        muscleGroup: ex.muscleGroup,
        notes: ex.notes,
      });
    }

    // Sort sessions by canonical day order, exercises by order within each
    const sessions = Array.from(sessionMap.values())
      .sort((a, b) => (dayOrder[a.day] ?? 99) - (dayOrder[b.day] ?? 99))
      .map((s) => ({
        ...s,
        exercises: s.exercises.slice().sort((a, b) => a.order - b.order),
      }));

    program = {
      name: activeProgram.name,
      splitType: null,
      sessions,
    };
  }

  return {
    goalSummary,
    assessment,
    program,
    macros,
  };
}

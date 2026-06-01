"use client";

import { IS_PLACEHOLDER } from "@/lib/placeholder";
import { getBrowserSupabase } from "@/lib/supabase/client";
import type { RealisticAssessmentData } from "@/lib/ai/types";

// ── Mock data ─────────────────────────────────────────────────────────────────

export const MOCK_ASSESSMENT: RealisticAssessmentData & { id: string } = {
  id: "mock-assessment-id",
  achievable: {
    weight: 82,
    bodyFat: 14,
    description:
      "With consistent training and a modest caloric deficit, 82 kg at ~14% body fat is achievable within 10 months.",
  },
  gap: {
    weightDelta: -8,
    fatDelta: -6,
    leanMassDelta: 2,
    estimatedMonths: 10,
  },
  flags: {
    timeline:
      "Goal photos suggest a physique requiring roughly 3–4 years of dedicated training. The short timeline indicated is a training-age gap, not a diet problem — sequence a recomp phase before any aggressive cut.",
    frame:
      "Your skeletal frame suggests a natural ceiling around 86 kg at low body fat. The goal photo may depict a larger bone structure — adjust expectations accordingly.",
    coherence:
      "Current stats and stated experience level show some inconsistency. The program will be calibrated to intermediate programming regardless.",
  },
  recommendation:
    "A recalibrated target of 82 kg / 14% BF over 10 months is honest and achievable. Focus on the process — the physique follows.",
  recalibrationPrompt:
    "Would you like to adjust your goal to 82 kg at 14% BF over 10 months?",
};

// ── Types ─────────────────────────────────────────────────────────────────────

export type AssessmentWithId = RealisticAssessmentData & { id: string };

export type AssessmentStatus =
  | { phase: "idle" }
  | { phase: "analyzing-current" }
  | { phase: "analyzing-goal" }
  | { phase: "assessing" }
  | { phase: "done"; assessment: AssessmentWithId }
  | { phase: "error"; message: string; retries: number };

// ── Supabase fetch (for review page — assessment already done by photos page) ──

export async function fetchLatestAssessment(): Promise<AssessmentWithId | null> {
  if (IS_PLACEHOLDER) return MOCK_ASSESSMENT;

  const sb = getBrowserSupabase();
  if (!sb) return null;

  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;

  // Filter to source='assess' explicitly: after the v2 plan-gen route shipped
  // (migration 0016), the same table holds two row kinds per user — the
  // assess-time row (created at /onboarding/review) and the plan-gen-time row
  // (created at /onboarding/plan). The assess-time row is what
  // AssessmentReview / GapCard consume. Without this filter the latest
  // plan-gen row would occlude it.
  const { data, error } = await sb
    .from("realistic_assessments")
    .select(
      "id, achievable, gap, flags, recommendation, recalibration_prompt"
    )
    .eq("user_id", user.id)
    .eq("source", "assess")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;

  return {
    id: data.id,
    achievable: data.achievable as RealisticAssessmentData["achievable"],
    gap: data.gap as RealisticAssessmentData["gap"],
    flags: (data.flags as RealisticAssessmentData["flags"]) ?? undefined,
    recommendation: data.recommendation as string,
    recalibrationPrompt: data.recalibration_prompt as string,
  };
}

// ── Mark assessment accepted ──────────────────────────────────────────────────

export async function markAssessmentAccepted(assessmentId: string): Promise<void> {
  if (IS_PLACEHOLDER) return;

  const sb = getBrowserSupabase();
  if (!sb) return;

  await sb
    .from("realistic_assessments")
    .update({ accepted: true })
    .eq("id", assessmentId);
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useOnboarding, useSaveOnboarding } from "@/lib/queries/useOnboarding";
import {
  callGeneratePlan,
  fetchActiveProgramForUser,
  finalizeProgram,
  GeneratePlanTimeoutError,
  type GeneratedPlanResult,
} from "@/lib/queries/useGeneratedPlan";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import type { GeneratedProgramData } from "@/lib/ai/types";
import type { AlternativeExercise } from "@/lib/exercise-alternatives";
import StepNav from "@/components/onboarding/StepNav";
import PlanPreview from "@/components/onboarding/PlanPreview";
import AIWaitIndicator from "@/components/onboarding/AIWaitIndicator";
import RealisticAssessmentPanel from "@/components/onboarding/RealisticAssessmentPanel";
import MacrosCard from "@/components/onboarding/MacrosCard";
import PlanExport, { DownloadPlanButton } from "@/components/PlanExport";
import type { ExportProgram } from "@/components/PlanExport";

const PLAN_WAIT_MESSAGES = [
  "Reviewing your assessment…",
  "Picking exercises that match your constraints…",
  "Sequencing volume and intensity across the week…",
  "Programming Week 1 (re-test) and Weeks 2–4…",
  "Finalizing your plan…",
];

type Phase = "loading" | "recovering" | "done" | "error";

export default function OnboardingPlan() {
  const router = useRouter();
  const { data: state } = useOnboarding();
  const save = useSaveOnboarding();

  const [phase, setPhase] = useState<Phase>("loading");
  const [result, setResult] = useState<GeneratedPlanResult | null>(null);
  // In-progress edits (substitutions) before final accept
  const [editedProgram, setEditedProgram] = useState<GeneratedProgramData | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [accepting, setAccepting] = useState(false);

  const assessmentId = state?.assessmentId ?? "mock-assessment-id";

  // Idempotency guard: generate-plan must fire AT MOST ONCE per mount lifecycle.
  // Strict Mode (and any remount) double-invokes effects; a `cancelled` flag only
  // suppresses the second setState, not the second network call — which would burn
  // the 1/24h rate limit and surface a spurious failure.
  const hasFired = useRef(false);

  // ── Generate plan on mount ───────────────────────────────────────────────────

  useEffect(() => {
    if (hasFired.current) return;
    hasFired.current = true;

    let cancelled = false;

    async function generate() {
      setPhase("loading");
      try {
        const res = await callGeneratePlan(assessmentId);
        if (cancelled) return;
        setResult(res);
        setEditedProgram(res.program);
        setPhase("done");
      } catch (err) {
        if (cancelled) return;
        // Timeout / network-lost recovery: the server may have already persisted
        // the program (generate-plan writes program+exercises+MC1 before the
        // client ever sees the response). Poll for up to ~60s before giving up.
        if (err instanceof GeneratePlanTimeoutError || (err instanceof Error && err.name === "AbortError")) {
          setPhase("recovering");
          const POLL_INTERVAL_MS = 5_000;
          const POLL_LIMIT = 12; // 12 × 5s = 60s
          let found = false;
          for (let i = 0; i < POLL_LIMIT; i++) {
            await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
            if (cancelled) return;
            try {
              const prog = await fetchActiveProgramForUser();
              if (prog) {
                found = true;
                // Route already created MC1 + set step=complete.
                // Navigate directly — no finalizeProgram needed.
                router.push("/training");
                return;
              }
            } catch {
              // Swallow poll errors — keep trying until window expires.
            }
          }
          if (!found) {
            setErrorMsg("Plan generation timed out. Please try again.");
            setPhase("error");
          }
          return;
        }
        setErrorMsg(err instanceof Error ? err.message : "Plan generation failed.");
        setPhase("error");
      }
    }

    generate();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Substitution handler ─────────────────────────────────────────────────────

  const handleExerciseSwap = useCallback(
    (sessionId: string, exerciseOrder: number, alt: AlternativeExercise) => {
      setEditedProgram((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          sessions: prev.sessions.map((session) => {
            if (session.id !== sessionId) return session;
            return {
              ...session,
              exercises: session.exercises.map((ex) => {
                if (ex.order !== exerciseOrder) return ex;
                return {
                  ...ex,
                  name: alt.name,
                  sets: alt.sets,
                  repsTarget: alt.repsTarget,
                  rir: alt.rir,
                  muscleGroup: alt.muscleGroup,
                };
              }),
            };
          }),
        };
      });
    },
    []
  );

  // ── Accept plan ─────────────────────────────────────────────────────────────

  async function handleAccept() {
    if (!result) return;
    setAccepting(true);
    try {
      await finalizeProgram(result.programId);
      await save.mutateAsync({ field: "step", value: "complete" });
      router.push("/training");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to finalize plan.");
      setAccepting(false);
    }
  }

  // ── Regenerate ───────────────────────────────────────────────────────────────

  async function handleRegenerate() {
    if (regenerating) return;
    const confirmed =
      IS_PLACEHOLDER ||
      window.confirm(
        "Regenerating will use another AI call (approx. $0.05). Continue?"
      );
    if (!confirmed) return;

    setRegenerating(true);
    try {
      const res = await callGeneratePlan(assessmentId);
      setResult(res);
      setEditedProgram(res.program);
      setPhase("done");
      toast.success("Plan regenerated.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Regeneration failed.";
      if (msg.includes("Rate limit")) {
        toast.error("Rate limit: max 1 plan per day. Try again tomorrow.");
      } else {
        toast.error(msg);
      }
    } finally {
      setRegenerating(false);
    }
  }

  function handleBack() {
    router.push("/onboarding/review");
  }

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-stone-950">
      <StepNav
        current={6}
        onBack={handleBack}
        showBack
      />

      <div className="max-w-lg mx-auto pt-4">
        {/* Loading */}
        {phase === "loading" && (
          <AIWaitIndicator
            messages={PLAN_WAIT_MESSAGES}
            expectedMinSeconds={90}
            expectedMaxSeconds={180}
          />
        )}

        {/* Recovering — response was slow/lost; polling for persisted program */}
        {phase === "recovering" && (
          <AIWaitIndicator
            messages={[
              "Response took longer than expected…",
              "Checking if your plan was already saved…",
              "Almost there — hang tight…",
            ]}
            expectedMinSeconds={10}
            expectedMaxSeconds={60}
          />
        )}

        {/* Error */}
        {phase === "error" && (
          <div className="px-4 pt-6 space-y-4">
            <div className="bg-stone-900 border-l-4 border-amber-500 p-4">
              <p className="font-display tracking-widest text-xs text-amber-500 uppercase mb-1">
                Error
              </p>
              <p className="font-mono text-sm text-stone-300 leading-relaxed">
                {errorMsg}
              </p>
            </div>
            <button
              type="button"
              onClick={handleRegenerate}
              disabled={regenerating}
              data-testid="plan-retry"
              className="w-full bg-stone-800 text-stone-200 font-display tracking-widest text-xs uppercase py-3 disabled:opacity-40"
            >
              {regenerating ? "Retrying..." : "Try Again"}
            </button>
            <button
              type="button"
              onClick={handleBack}
              data-testid="plan-back"
              className="w-full bg-transparent text-stone-500 font-display tracking-widest text-xs uppercase py-2"
            >
              Go Back
            </button>
          </div>
        )}

        {/* Done */}
        {phase === "done" && editedProgram && (
          <>
            {IS_PLACEHOLDER && (
              <div className="mx-4 mb-4 bg-stone-800 border border-stone-700 px-3 py-2">
                <p className="font-mono text-xs text-stone-500">
                  Placeholder mode — showing PROGRAM_V7 as mock generated plan.
                </p>
              </div>
            )}

            {/* Section order: RealisticAssessmentPanel → MacrosCard → PlanPreview. */}
            {result?.realisticAssessment && (
              <RealisticAssessmentPanel
                assessment={result.realisticAssessment}
              />
            )}

            {result?.macros && <MacrosCard macros={result.macros} />}

            <div className="px-4 pb-2">
              <p className="font-display tracking-widest text-xs text-stone-500 uppercase mb-1">
                Your Program
              </p>
              <p className="font-display tracking-widest text-2xl text-stone-100 uppercase">
                {editedProgram.name}
              </p>
            </div>

            <PlanPreview
              program={editedProgram}
              onExerciseSwap={handleExerciseSwap}
            />

            {/* Action buttons */}
            <div className="px-4 pb-8 space-y-3">
              <button
                type="button"
                onClick={handleAccept}
                disabled={accepting || regenerating}
                data-testid="plan-accept"
                className="w-full bg-brand text-stone-950 font-display tracking-widest text-sm uppercase py-3 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {accepting ? "Saving..." : "Accept Plan"}
              </button>
              <button
                type="button"
                onClick={handleRegenerate}
                disabled={accepting || regenerating}
                data-testid="plan-regenerate"
                className="w-full bg-stone-800 text-stone-200 font-display tracking-widest text-sm uppercase py-3 disabled:opacity-40"
              >
                {regenerating ? "Generating..." : "Regenerate"}
              </button>
              <div className="flex justify-center">
                <DownloadPlanButton />
              </div>
              <button
                type="button"
                onClick={handleBack}
                disabled={accepting || regenerating}
                data-testid="plan-back"
                className="w-full bg-transparent text-stone-500 font-display tracking-widest text-xs uppercase py-2 disabled:opacity-40"
              >
                Go Back
              </button>
            </div>

            {/* Print region — off-screen on-screen, shown only via @media print */}
            <PlanExport
              goalSummary={
                state?.goals
                  ? {
                      primaryLabel: state.goals.primary,
                      targetWeightKg: state.goals.targetWeightKg,
                      timelineMonths: state.goals.timelineMonths,
                      vision: state.goals.vision,
                    }
                  : null
              }
              assessment={result?.realisticAssessment ?? null}
              program={
                editedProgram
                  ? ({
                      name: editedProgram.name,
                      splitType: editedProgram.splitType,
                      sessions: editedProgram.sessions.map((s) => ({
                        name: s.name,
                        day: s.day,
                        exercises: s.exercises.map((ex) => ({
                          order: ex.order,
                          name: ex.name,
                          sets: ex.sets,
                          repsTarget: ex.repsTarget,
                          rir: ex.rir,
                          muscleGroup: ex.muscleGroup,
                          notes: ex.notes,
                        })),
                      })),
                    } satisfies ExportProgram)
                  : null
              }
              macros={
                result?.macros
                  ? {
                      trainingDay: {
                        calories: result.macros.trainingDay.calories,
                        protein: result.macros.trainingDay.protein,
                      },
                      restDay: {
                        calories: result.macros.restDay.calories,
                        protein: result.macros.restDay.protein,
                      },
                    }
                  : null
              }
            />
          </>
        )}
      </div>
    </div>
  );
}

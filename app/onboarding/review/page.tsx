"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useOnboarding } from "@/lib/queries/useOnboarding";
import {
  fetchLatestAssessment,
  markAssessmentAccepted,
  type AssessmentWithId,
} from "@/lib/queries/useAssessment";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import StepNav from "@/components/onboarding/StepNav";
import AssessmentReview from "@/components/onboarding/AssessmentReview";

type Phase =
  | "loading"
  | "done"
  | "error";

export default function OnboardingReview() {
  const router = useRouter();
  useOnboarding(); // ensures onboarding cache is populated (assessmentId read via fetchLatestAssessment)

  const [phase, setPhase] = useState<Phase>("loading");
  const [loadingMsg, setLoadingMsg] = useState("Loading assessment...");
  const [assessment, setAssessment] = useState<AssessmentWithId | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retries, setRetries] = useState(0);
  const [accepting, setAccepting] = useState(false);

  // Load assessment on mount (photos page already ran the AI; we just fetch the result)
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setPhase("loading");
      setLoadingMsg("Loading your assessment...");
      try {
        const result = await fetchLatestAssessment();
        if (cancelled) return;
        if (!result) {
          setErrorMsg("No assessment found. Please go back and re-upload your photos.");
          setPhase("error");
          return;
        }
        setAssessment(result);
        setPhase("done");
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(err instanceof Error ? err.message : "Failed to load assessment.");
        setPhase("error");
      }
    }

    load();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retries]);

  // ── Handlers ────────────────────────────────────────────────────────────────

  async function handleAccept() {
    if (!assessment) return;
    setAccepting(true);
    try {
      await markAssessmentAccepted(assessment.id);
      router.push("/onboarding/plan");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to accept assessment.");
      setAccepting(false);
    }
  }

  function handleAdjust() {
    router.push("/onboarding/photos");
  }

  function handleSaveForLater() {
    toast.success("Progress saved. Resume anytime from Settings -> Continue setup.");
    router.push("/training");
  }

  function handleRetry() {
    if (retries >= 2) return;
    setRetries((r) => r + 1);
  }

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-stone-950">
      <StepNav
        current={5}
        onBack={handleAdjust}
        showBack
      />

      <div className="max-w-lg mx-auto pt-4">
        {/* Loading */}
        {phase === "loading" && (
          <div className="flex flex-col items-center justify-center min-h-[40vh] px-8 gap-4">
            <div className="w-8 h-8 border-2 border-brand border-t-transparent rounded-full animate-spin" />
            <p className="font-mono text-xs text-stone-400 text-center">{loadingMsg}</p>
          </div>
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
            {retries < 2 ? (
              <button
                type="button"
                onClick={handleRetry}
                className="w-full bg-stone-800 text-stone-200 font-display tracking-widest text-xs uppercase py-3"
              >
                Retry ({2 - retries} left)
              </button>
            ) : (
              <div className="space-y-3">
                <p className="font-mono text-xs text-stone-500 text-center">
                  AI analysis unavailable. Go back to re-upload photos, or return to
                  training.
                </p>
                <button
                  type="button"
                  onClick={handleAdjust}
                  className="w-full bg-stone-800 text-stone-200 font-display tracking-widest text-xs uppercase py-3"
                >
                  Back to Photos
                </button>
                <button
                  type="button"
                  onClick={() => router.push("/training")}
                  className="w-full bg-stone-800 text-stone-400 font-display tracking-widest text-xs uppercase py-3"
                >
                  Go to Training
                </button>
              </div>
            )}
          </div>
        )}

        {/* Done */}
        {phase === "done" && assessment && (
          <>
            {IS_PLACEHOLDER && (
              <div className="mx-4 mb-4 bg-stone-800 border border-stone-700 px-3 py-2">
                <p className="font-mono text-xs text-stone-500">
                  Placeholder mode — showing mock assessment data.
                </p>
              </div>
            )}

            <AssessmentReview assessment={assessment} />

            {/* Action buttons */}
            <div className="px-4 pb-8 space-y-3">
              <button
                type="button"
                onClick={handleAccept}
                disabled={accepting}
                className="w-full bg-brand text-stone-950 font-display tracking-widest text-sm uppercase py-3 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {accepting ? "Saving..." : "Accept"}
              </button>
              <button
                type="button"
                onClick={handleAdjust}
                disabled={accepting}
                className="w-full bg-stone-800 text-stone-200 font-display tracking-widest text-sm uppercase py-3 disabled:opacity-40"
              >
                Adjust Photos
              </button>
              <button
                type="button"
                onClick={handleSaveForLater}
                disabled={accepting}
                className="w-full bg-transparent text-stone-500 font-display tracking-widest text-xs uppercase py-2 disabled:opacity-40"
              >
                Save for Later
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

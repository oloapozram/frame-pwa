"use client";
import { useState, useMemo } from "react";
import { useFrameData } from "@/lib/queries/useFrameData";
import { usePhotos } from "@/lib/queries/usePhotos";
import { computeVerdict } from "@/lib/frame-verdict";
import GoalFrame from "@/components/GoalFrame";
import CompositionReadout from "@/components/CompositionReadout";
import GapCard from "@/components/GapCard";
import TrajectoryChart from "@/components/TrajectoryChart";
import TimeMachineCompare from "@/components/TimeMachineCompare";
import PhotoGallery from "@/components/PhotoGallery";
import PhotoUploader from "@/components/PhotoUploader";
import { differenceInWeeks } from "date-fns";

export default function PhotosPage() {
  const { data: frame, isLoading: frameLoading } = useFrameData();
  const { data: photos = [] } = usePhotos();

  const [uploaderOpen, setUploaderOpen] = useState(false);
  const [uploaderKind, setUploaderKind] = useState<"progress" | "goal">("progress");
  const [showLog, setShowLog] = useState(false);

  function openUploader(kind: "progress" | "goal") {
    setUploaderKind(kind);
    setUploaderOpen(true);
  }

  // Compute weeksElapsed from onboarding or assessment created_at
  const weeksElapsed = useMemo(() => {
    const anchor = frame?.onboardingCreatedAt;
    if (!anchor) return 0;
    return Math.max(0, differenceInWeeks(new Date(), new Date(anchor)));
  }, [frame?.onboardingCreatedAt]);

  // Compute verdict
  const verdict = useMemo(() => {
    if (!frame?.assessmentGap) return null;
    return computeVerdict({
      weights: frame.weights,
      bfRanges: frame.bfRanges,
      gap: frame.assessmentGap,
      weeksElapsed,
    });
  }, [frame, weeksElapsed]);

  // Latest weight for CompositionReadout
  const latestWeight = useMemo(() => {
    if (!frame?.weights.length) return null;
    return [...frame.weights].sort((a, b) => b.date.localeCompare(a.date))[0];
  }, [frame?.weights]);

  // Goal weight and BF for TrajectoryChart goal lines
  const goalWeight = useMemo(() => {
    if (!frame?.assessmentGap || !latestWeight) return null;
    return latestWeight.weight + (frame.assessmentGap.weightDelta ?? 0);
  }, [frame?.assessmentGap, latestWeight]);

  const goalBf = useMemo(() => {
    if (!frame?.currentAnalysis?.bfRange || !frame?.assessmentGap) return null;
    const currentMid =
      (frame.currentAnalysis.bfRange[0] + frame.currentAnalysis.bfRange[1]) / 2;
    return currentMid + (frame.assessmentGap.fatDelta ?? 0);
  }, [frame?.currentAnalysis, frame?.assessmentGap]);

  const hasGoal = Boolean(frame?.goalPhoto);

  return (
    <div className="max-w-md mx-auto pb-24">
      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-6 pb-4">
        <h1 className="font-display text-3xl tracking-widest text-stone-100">
          FRAME
        </h1>
        <button
          onClick={() => setShowLog((v) => !v)}
          className="font-mono text-xs text-stone-500 tracking-widest hover:text-stone-300"
        >
          {showLog ? "hide log" : "log"}
        </button>
      </div>

      {frameLoading ? (
        <div className="text-center py-16 text-stone-600 font-mono text-sm tracking-widest">
          loading
        </div>
      ) : (
        <>
          {/* 1:2 current vs goal grid */}
          <GoalFrame
            currentPhoto={frame?.currentPhoto}
            goalPhoto={frame?.goalPhoto}
            onOpenUploader={openUploader}
          />

          {/* Composition readout */}
          <CompositionReadout
            currentAnalysis={frame?.currentAnalysis}
            goalAnalysis={frame?.goalAnalysis}
            currentPhotoId={frame?.currentPhoto?.id}
            goalPhotoId={frame?.goalPhoto?.id}
            latestWeight={latestWeight}
          />

          {/* Gap card + verdict */}
          <GapCard
            verdict={verdict}
            hasGoal={hasGoal}
            estimatedMonths={frame?.assessmentGap?.estimatedMonths}
            weeksElapsed={weeksElapsed}
          />

          {/* Trajectory sparkline */}
          <TrajectoryChart
            weights={frame?.weights ?? []}
            bfRanges={frame?.bfRanges ?? []}
            goalWeight={goalWeight}
            goalBf={goalBf}
            divergentRange={verdict?.divergentRange}
          />

          {/* Time machine compare — progress photos only, goal is not part of the journey log */}
          <TimeMachineCompare photos={photos.filter((p) => p.kind === "progress")} />

          {/* Photo log (collapsible) — progress photos only */}
          {showLog && (
            <div className="mt-2">
              <PhotoGallery photos={photos.filter((p) => p.kind === "progress")} compareMode={false} />
            </div>
          )}
        </>
      )}

      {/* FAB */}
      <button
        onClick={() => openUploader("progress")}
        className="fixed bottom-24 right-4 w-14 h-14 bg-brand text-stone-950 font-display text-2xl flex items-center justify-center shadow-lg z-40"
        aria-label="Add photo"
      >
        +
      </button>

      {/* Uploader modal */}
      {uploaderOpen && (
        <PhotoUploader
          kind={uploaderKind}
          onClose={() => setUploaderOpen(false)}
        />
      )}
    </div>
  );
}

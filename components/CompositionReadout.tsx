"use client";
import type { PhysiqueAnalysisSummary } from "@/lib/queries/useFrameData";
import type { WeightEntry } from "@/lib/queries/useWeight";

interface Props {
  currentAnalysis?: PhysiqueAnalysisSummary | null;
  goalAnalysis?: PhysiqueAnalysisSummary | null;
  currentPhotoId?: string | null;
  goalPhotoId?: string | null;
  latestWeight?: WeightEntry | null;
  onReanalyze?: (photoId: string) => void;
}

function bfMidpoint(range: [number, number] | null): string {
  if (!range) return "—";
  const mid = (range[0] + range[1]) / 2;
  return mid.toFixed(1) + "% BF";
}

function AnalysisColumn({
  label,
  analysis,
  photoId,
  weightKg,
  onReanalyze,
}: {
  label: string;
  analysis?: PhysiqueAnalysisSummary | null;
  photoId?: string | null;
  weightKg?: number | null;
  onReanalyze?: (photoId: string) => void;
}) {
  const hasBf = analysis?.bfRange != null;

  return (
    <div className="flex-1 px-3 py-2 border border-stone-800 bg-stone-900">
      <p className="font-mono text-[10px] text-stone-500 tracking-widest uppercase mb-2">
        {label}
      </p>

      <p className="font-mono text-sm text-stone-100 tabular-nums">
        {hasBf ? bfMidpoint(analysis!.bfRange) : "—"}
      </p>

      {weightKg != null && (
        <p className="font-mono text-xs text-stone-400 tabular-nums mt-1">
          {weightKg.toFixed(1)} kg
        </p>
      )}

      {!hasBf && photoId && onReanalyze && (
        <button
          onClick={() => onReanalyze(photoId)}
          className="mt-1 font-mono text-[10px] text-stone-500 tracking-widest underline underline-offset-2 hover:text-stone-300"
        >
          (re-analyze)
        </button>
      )}
    </div>
  );
}

export default function CompositionReadout({
  currentAnalysis,
  goalAnalysis,
  currentPhotoId,
  goalPhotoId,
  latestWeight,
  onReanalyze,
}: Props) {
  return (
    <div className="px-4 mb-4">
      <p className="font-mono text-[10px] text-stone-500 tracking-widest uppercase mb-2">
        composition
      </p>
      <div className="flex gap-2">
        <AnalysisColumn
          label="current"
          analysis={currentAnalysis}
          photoId={currentPhotoId}
          weightKg={latestWeight?.weight ?? null}
          onReanalyze={onReanalyze}
        />
        <AnalysisColumn
          label="goal"
          analysis={goalAnalysis}
          photoId={goalPhotoId}
          onReanalyze={onReanalyze}
        />
      </div>
    </div>
  );
}

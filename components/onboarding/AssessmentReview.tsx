"use client";

import type { RealisticAssessmentData } from "@/lib/ai/types";

interface AssessmentReviewProps {
  assessment: RealisticAssessmentData & { id: string };
}

const FLAG_ORDER: Array<keyof NonNullable<RealisticAssessmentData["flags"]>> = [
  "frame",
  "skin",
  "timeline",
  "coherence",
];

const FLAG_LABELS: Record<string, string> = {
  frame: "FRAME CEILING",
  skin: "SKIN ELASTICITY",
  timeline: "TIMELINE REALITY CHECK",
  coherence: "DATA COHERENCE",
};

export default function AssessmentReview({ assessment }: AssessmentReviewProps) {
  const { achievable, gap, flags, recommendation } = assessment;

  const kgDelta = gap.weightDelta;
  const fatDelta = gap.fatDelta;
  const months = gap.estimatedMonths;

  const activeFlags = FLAG_ORDER.filter(
    (k) => flags && flags[k]
  );

  return (
    <div className="space-y-6 px-4 pb-8">
      {/* Recalibrated Peak */}
      <div className="bg-stone-900 border border-stone-800 p-6">
        <p className="font-display tracking-widest text-xs text-stone-500 uppercase mb-2">
          Recalibrated Peak
        </p>
        <p className="font-display tracking-widest text-5xl text-stone-100 leading-none">
          {achievable.weight}
          <span className="text-2xl text-stone-400 ml-1">kg</span>
        </p>
        <p className="font-display tracking-widest text-2xl text-brand mt-1">
          {achievable.bodyFat}
          <span className="text-base text-stone-400 ml-1">% BF</span>
        </p>
        <p className="font-mono text-xs text-stone-400 mt-3 leading-relaxed">
          {achievable.description}
        </p>
      </div>

      {/* Gap Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-stone-900 border border-stone-800 p-4 flex flex-col items-center">
          <p className="font-display tracking-widest text-xs text-stone-500 uppercase mb-1">
            Weight
          </p>
          <p
            className={`font-display tracking-widest text-2xl leading-none ${
              kgDelta < 0 ? "text-amber-400" : "text-brand"
            }`}
          >
            {kgDelta > 0 ? "+" : ""}
            {kgDelta}
            <span className="text-sm ml-0.5">kg</span>
          </p>
        </div>

        <div className="bg-stone-900 border border-stone-800 p-4 flex flex-col items-center">
          <p className="font-display tracking-widest text-xs text-stone-500 uppercase mb-1">
            Body Fat
          </p>
          <p
            className={`font-display tracking-widest text-2xl leading-none ${
              fatDelta < 0 ? "text-amber-400" : "text-brand"
            }`}
          >
            {fatDelta > 0 ? "+" : ""}
            {fatDelta}
            <span className="text-sm ml-0.5">%</span>
          </p>
        </div>

        <div className="bg-stone-900 border border-stone-800 p-4 flex flex-col items-center">
          <p className="font-display tracking-widest text-xs text-stone-500 uppercase mb-1">
            Est.
          </p>
          <p className="font-display tracking-widest text-2xl leading-none text-stone-100">
            {months}
            <span className="text-sm text-stone-400 ml-0.5">mo</span>
          </p>
        </div>
      </div>

      {/* Flag Cards */}
      {activeFlags.length > 0 && (
        <div className="space-y-3">
          <p className="font-display tracking-widest text-xs text-stone-500 uppercase">
            Flags
          </p>
          {activeFlags.map((key) => (
            <div
              key={key}
              className="bg-stone-900 border-l-4 border-amber-500 p-4"
            >
              <p className="font-display tracking-widest text-xs text-amber-500 uppercase mb-1">
                {FLAG_LABELS[key] ?? key.toUpperCase()}
              </p>
              <p className="font-mono text-sm text-stone-300 leading-relaxed">
                {flags![key]}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Recommendation */}
      <div className="bg-stone-900 border border-stone-800 p-6">
        <p className="font-display tracking-widest text-xs text-stone-500 uppercase mb-2">
          Recommendation
        </p>
        <p className="font-display text-lg text-stone-100 leading-snug">
          {recommendation}
        </p>
      </div>
    </div>
  );
}

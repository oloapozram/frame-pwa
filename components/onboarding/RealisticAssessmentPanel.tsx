"use client";

import type { RealisticAssessmentData } from "@/lib/ai/types";

interface RealisticAssessmentPanelProps {
  assessment: RealisticAssessmentData;
}

const FLAG_ORDER: Array<keyof NonNullable<RealisticAssessmentData["flags"]>> = [
  "frame",
  "skin",
  "timeline",
  "coherence",
];

const FLAG_LABELS: Record<string, string> = {
  frame: "FRAME",
  skin: "SKIN",
  timeline: "TIMELINE",
  coherence: "COHERENCE",
};

// Flags are split into HARD (amber) and SOFT (stone). Heuristic: the model
// surfaces hard flags as imperatives or limit-language ("not", "can't",
// "won't", "unrealistic", "hard-block"). Soft flags are qualifiers. Cheap
// heuristic on the prose; the model's recommendation field carries the
// authoritative read.
function isHardFlag(message: string): boolean {
  return /\b(not|can'?t|won'?t|never|unrealistic|hard|block|impossible)\b/i.test(
    message
  );
}

export default function RealisticAssessmentPanel({
  assessment,
}: RealisticAssessmentPanelProps) {
  const { achievable, gap, flags, recommendation } = assessment;

  const activeFlags = FLAG_ORDER.filter((k) => flags && flags[k]);

  return (
    <div className="space-y-6 px-4 pb-4">
      {/* Achievable peak — prose-led */}
      <div className="bg-stone-900 border border-stone-800 p-6">
        <p className="font-display tracking-widest text-xs text-stone-500 uppercase mb-2">
          Realistic Assessment
        </p>
        {achievable.description && (
          <p className="font-mono text-sm text-stone-300 leading-relaxed">
            {achievable.description}
          </p>
        )}
      </div>

      {/* Gap delta row — single line, three cells */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-stone-900 border border-stone-800 p-4 flex flex-col items-center">
          <p className="font-display tracking-widest text-xs text-stone-500 uppercase mb-1">
            Δ Weight
          </p>
          <p
            className={`font-display tracking-widest text-xl leading-none ${
              gap.weightDelta < 0 ? "text-amber-400" : "text-brand"
            }`}
          >
            {gap.weightDelta > 0 ? "+" : ""}
            {gap.weightDelta}
            <span className="text-xs ml-0.5">kg</span>
          </p>
        </div>

        <div className="bg-stone-900 border border-stone-800 p-4 flex flex-col items-center">
          <p className="font-display tracking-widest text-xs text-stone-500 uppercase mb-1">
            Δ Body Fat
          </p>
          <p
            className={`font-display tracking-widest text-xl leading-none ${
              gap.fatDelta < 0 ? "text-amber-400" : "text-brand"
            }`}
          >
            {gap.fatDelta > 0 ? "+" : ""}
            {gap.fatDelta}
            <span className="text-xs ml-0.5">%</span>
          </p>
        </div>

        <div className="bg-stone-900 border border-stone-800 p-4 flex flex-col items-center">
          <p className="font-display tracking-widest text-xs text-stone-500 uppercase mb-1">
            Est. Months
          </p>
          <p className="font-display tracking-widest text-xl leading-none text-stone-100">
            {gap.estimatedMonths}
          </p>
        </div>
      </div>

      {/* Flag chips */}
      {activeFlags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {activeFlags.map((key) => {
            const message = flags![key]!;
            const hard = isHardFlag(message);
            return (
              <span
                key={key}
                className={`inline-flex flex-col px-3 py-2 border ${
                  hard
                    ? "bg-stone-900 border-amber-500 text-amber-400"
                    : "bg-stone-900 border-stone-700 text-stone-300"
                }`}
              >
                <span className="font-display tracking-widest text-[10px] uppercase mb-1">
                  {FLAG_LABELS[key]}
                </span>
                <span className="font-mono text-xs leading-relaxed">
                  {message}
                </span>
              </span>
            );
          })}
        </div>
      )}

      {/* Recommendation */}
      {recommendation && (
        <div className="bg-stone-900 border-l-4 border-brand p-4">
          <p className="font-display tracking-widest text-xs text-brand uppercase mb-1">
            Recommendation
          </p>
          <p className="font-mono text-sm text-stone-200 leading-relaxed">
            {recommendation}
          </p>
        </div>
      )}

      {/* Achievable numerics — small footer row */}
      {(achievable.weight || achievable.bodyFat) && (
        <div className="flex items-center justify-between bg-stone-900 border border-stone-800 px-4 py-3">
          <p className="font-display tracking-widest text-xs text-stone-500 uppercase">
            Achievable Peak
          </p>
          <p className="font-mono text-sm text-stone-200">
            {achievable.weight}kg · {achievable.bodyFat}% BF
          </p>
        </div>
      )}
    </div>
  );
}

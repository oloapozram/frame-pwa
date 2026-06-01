"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { RealisticAssessmentData } from "@/lib/ai/types";

// ── Prop types ────────────────────────────────────────────────────────────────

export interface GoalSummary {
  primaryLabel?: string;
  targetWeightKg?: number;
  timelineMonths?: number;
  vision?: string;
}

export interface ExportSession {
  name: string;
  day?: string;
  exercises: Array<{
    order: number;
    name: string;
    sets: number;
    repsTarget: string;
    rir: string;
    muscleGroup?: string;
    notes?: string;
  }>;
}

export interface ExportProgram {
  name: string;
  splitType?: string | null;
  sessions: ExportSession[];
}

export interface ExportMacros {
  trainingDay?: { calories: number; protein: number };
  restDay?: { calories: number; protein: number };
}

export interface PlanExportProps {
  goalSummary?: GoalSummary | null;
  assessment?: RealisticAssessmentData | null;
  program?: ExportProgram | null;
  macros?: ExportMacros | null;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatGoalLine(g: GoalSummary): string {
  const parts: string[] = [];
  if (g.primaryLabel) parts.push(g.primaryLabel.toUpperCase());
  if (g.targetWeightKg) parts.push(`${g.targetWeightKg} kg`);
  if (g.timelineMonths) parts.push(`${g.timelineMonths} mo`);
  if (g.vision) parts.push(g.vision);
  return parts.join("  ·  ");
}

// ── Scoped print styles ───────────────────────────────────────────────────────
// Kept inside the component (NOT in shared app/globals.css) to avoid leaking
// print rules into every page. Reveal pattern uses `visibility`, not `display`,
// so it cannot be collapsed by an ancestor's display:none — and the root is
// portaled to <body> (direct child) so nesting never matters.
const PRINT_STYLES = `
@media screen {
  #plan-export-root { display: none; }
}
@media print {
  /* White page, no dark app chrome */
  html, body { background: #ffffff !important; }
  /* Hide the grain overlay the app paints on body */
  body::before { display: none !important; }
  /* Hide everything, then reveal only the print region + its descendants */
  body * { visibility: hidden !important; }
  #plan-export-root,
  #plan-export-root * { visibility: visible !important; }
  #plan-export-root {
    display: block !important;
    position: absolute;
    inset: 0;
    width: 100%;
    background: #ffffff;
    color: #1c1917;
  }
}
`;

// ── PlanExport (presentational, props-driven) ─────────────────────────────────

export default function PlanExport({ goalSummary, assessment, program, macros }: PlanExportProps) {
  const date = new Date().toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Portal target: <body>. Direct-child-of-body means the print reveal works
  // regardless of how deeply the page nests this component. Resolved post-mount
  // so SSR emits nothing and hydration stays clean.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const content = (
    <div
      id="plan-export-root"
      className="bg-white text-stone-900"
      style={{ fontFamily: "'JetBrains Mono', ui-monospace, monospace" }}
    >
      <style dangerouslySetInnerHTML={{ __html: PRINT_STYLES }} />
      <div className="max-w-2xl mx-auto p-8 space-y-6">

        {/* ── Header ── */}
        <div className="border-b-2 border-brand pb-4">
          <div className="flex items-baseline justify-between">
            <span
              className="text-brand font-display tracking-widest text-2xl uppercase"
              style={{ letterSpacing: "0.2em" }}
            >
              FRAME
            </span>
            <span className="font-mono text-xs text-stone-500">{date}</span>
          </div>
          {goalSummary && (
            <p className="font-mono text-xs text-stone-600 mt-1 leading-relaxed">
              {formatGoalLine(goalSummary)}
            </p>
          )}
        </div>

        {/* ── Findings ── */}
        {assessment && (
          <div className="break-inside-avoid space-y-3">
            <h2 className="font-display tracking-widest text-xs text-brand uppercase border-b border-brand pb-1">
              Assessment
            </h2>

            {/* Achievable */}
            <div className="grid grid-cols-3 gap-3">
              <div className="border border-stone-300 p-3">
                <p className="font-display tracking-widest text-[10px] text-stone-500 uppercase mb-1">
                  Target Weight
                </p>
                <p className="font-mono text-lg text-stone-900 leading-none">
                  {assessment.achievable.weight}
                  <span className="text-xs text-stone-500 ml-1">kg</span>
                </p>
              </div>
              <div className="border border-stone-300 p-3">
                <p className="font-display tracking-widest text-[10px] text-stone-500 uppercase mb-1">
                  Target BF%
                </p>
                <p className="font-mono text-lg text-stone-900 leading-none">
                  {assessment.achievable.bodyFat}
                  <span className="text-xs text-stone-500 ml-1">%</span>
                </p>
              </div>
              <div className="border border-stone-300 p-3">
                <p className="font-display tracking-widest text-[10px] text-stone-500 uppercase mb-1">
                  Timeline
                </p>
                <p className="font-mono text-lg text-stone-900 leading-none">
                  {assessment.gap.estimatedMonths}
                  <span className="text-xs text-stone-500 ml-1">mo</span>
                </p>
              </div>
            </div>

            {/* Description */}
            {assessment.achievable.description && (
              <p className="font-mono text-xs text-stone-700 leading-relaxed">
                {assessment.achievable.description}
              </p>
            )}

            {/* Gap deltas */}
            <div className="grid grid-cols-3 gap-3">
              <div className="border border-stone-200 p-2">
                <p className="font-display tracking-widest text-[10px] text-stone-500 uppercase">Weight delta</p>
                <p className="font-mono text-sm text-stone-800">{assessment.gap.weightDelta} kg</p>
              </div>
              <div className="border border-stone-200 p-2">
                <p className="font-display tracking-widest text-[10px] text-stone-500 uppercase">Fat delta</p>
                <p className="font-mono text-sm text-stone-800">{assessment.gap.fatDelta}%</p>
              </div>
              <div className="border border-stone-200 p-2">
                <p className="font-display tracking-widest text-[10px] text-stone-500 uppercase">Lean mass</p>
                <p className="font-mono text-sm text-stone-800">+{assessment.gap.leanMassDelta} kg</p>
              </div>
            </div>

            {/* Flags */}
            {assessment.flags && (
              <div className="space-y-2">
                {assessment.flags.frame && (
                  <div className="border-l-2 border-stone-400 pl-3">
                    <p className="font-display tracking-widest text-[10px] text-stone-500 uppercase mb-0.5">Frame</p>
                    <p className="font-mono text-xs text-stone-700 leading-relaxed">{assessment.flags.frame}</p>
                  </div>
                )}
                {assessment.flags.skin && (
                  <div className="border-l-2 border-stone-400 pl-3">
                    <p className="font-display tracking-widest text-[10px] text-stone-500 uppercase mb-0.5">Skin</p>
                    <p className="font-mono text-xs text-stone-700 leading-relaxed">{assessment.flags.skin}</p>
                  </div>
                )}
                {assessment.flags.timeline && (
                  <div className="border-l-2 border-stone-400 pl-3">
                    <p className="font-display tracking-widest text-[10px] text-stone-500 uppercase mb-0.5">Timeline</p>
                    <p className="font-mono text-xs text-stone-700 leading-relaxed">{assessment.flags.timeline}</p>
                  </div>
                )}
                {assessment.flags.coherence && (
                  <div className="border-l-2 border-stone-400 pl-3">
                    <p className="font-display tracking-widest text-[10px] text-stone-500 uppercase mb-0.5">Coherence</p>
                    <p className="font-mono text-xs text-stone-700 leading-relaxed">{assessment.flags.coherence}</p>
                  </div>
                )}
              </div>
            )}

            {/* Recommendation */}
            {assessment.recommendation && (
              <div className="border border-brand p-3">
                <p className="font-display tracking-widest text-[10px] text-brand uppercase mb-1">Recommendation</p>
                <p className="font-mono text-xs text-stone-800 leading-relaxed">{assessment.recommendation}</p>
              </div>
            )}

            {/* Recalibration prompt */}
            {assessment.recalibrationPrompt && (
              <p className="font-mono text-xs text-stone-500 italic leading-relaxed">
                {assessment.recalibrationPrompt}
              </p>
            )}
          </div>
        )}

        {/* ── Plan ── */}
        {program && (
          <div className="space-y-4">
            <div className="border-b border-brand pb-1">
              <h2 className="font-display tracking-widest text-xs text-brand uppercase">
                Program
              </h2>
            </div>

            <div className="flex items-baseline gap-4">
              <p className="font-display tracking-widest text-xl text-stone-900 uppercase">
                {program.name}
              </p>
              {program.splitType && (
                <p className="font-mono text-xs text-stone-500">{program.splitType}</p>
              )}
            </div>

            {program.sessions.map((session, si) => (
              <div key={si} className="break-inside-avoid border border-stone-200 p-3 space-y-2">
                <p className="font-display tracking-widest text-xs text-stone-700 uppercase border-b border-stone-200 pb-1">
                  {session.name}
                </p>
                <table className="w-full text-xs font-mono">
                  <thead>
                    <tr className="text-stone-500 border-b border-stone-100">
                      <th className="text-left py-1 font-normal">Exercise</th>
                      <th className="text-center py-1 font-normal w-16">Sets</th>
                      <th className="text-center py-1 font-normal w-16">Reps</th>
                      <th className="text-center py-1 font-normal w-12">RIR</th>
                      <th className="text-left py-1 font-normal w-24">Muscle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {session.exercises
                      .slice()
                      .sort((a, b) => a.order - b.order)
                      .map((ex, ei) => (
                        <tr key={ei} className="border-b border-stone-50 last:border-0">
                          <td className="py-1 text-stone-800">{ex.name}</td>
                          <td className="py-1 text-center text-stone-700">{ex.sets}</td>
                          <td className="py-1 text-center text-stone-700">{ex.repsTarget}</td>
                          <td className="py-1 text-center text-stone-700">{ex.rir}</td>
                          <td className="py-1 text-stone-500 text-[10px]">{ex.muscleGroup ?? ""}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
                {session.exercises.some((ex) => ex.notes) && (
                  <div className="pt-1 space-y-0.5">
                    {session.exercises
                      .filter((ex) => ex.notes)
                      .map((ex, ni) => (
                        <p key={ni} className="font-mono text-[10px] text-stone-500 leading-relaxed">
                          <span className="text-stone-700">{ex.name}:</span> {ex.notes}
                        </p>
                      ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* ── Macros ── */}
        {macros && (macros.trainingDay || macros.restDay) && (
          <div className="break-inside-avoid space-y-3">
            <h2 className="font-display tracking-widest text-xs text-brand uppercase border-b border-brand pb-1">
              Macros
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {macros.trainingDay && (
                <div className="border border-stone-200 p-3">
                  <p className="font-display tracking-widest text-[10px] text-stone-500 uppercase mb-2">
                    Training Day
                  </p>
                  <p className="font-mono text-lg text-stone-900 leading-none">
                    {macros.trainingDay.calories}
                    <span className="text-xs text-stone-500 ml-1">kcal</span>
                  </p>
                  <p className="font-mono text-xs text-stone-700 mt-1">
                    <span className="text-brand">P</span> {macros.trainingDay.protein}g
                  </p>
                </div>
              )}
              {macros.restDay && (
                <div className="border border-stone-200 p-3">
                  <p className="font-display tracking-widest text-[10px] text-stone-500 uppercase mb-2">
                    Rest Day
                  </p>
                  <p className="font-mono text-lg text-stone-900 leading-none">
                    {macros.restDay.calories}
                    <span className="text-xs text-stone-500 ml-1">kcal</span>
                  </p>
                  <p className="font-mono text-xs text-stone-700 mt-1">
                    <span className="text-brand">P</span> {macros.restDay.protein}g
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );

  // Portal to <body> so the print region is a direct child of <body> — the
  // visibility-based @media print reveal then works regardless of page nesting.
  if (!mounted || typeof document === "undefined") return null;
  return createPortal(content, document.body);
}

// ── DownloadPlanButton ────────────────────────────────────────────────────────

export function DownloadPlanButton({ onBeforePrint }: { onBeforePrint?: () => void }) {
  function handleClick() {
    if (typeof window === "undefined") return;
    onBeforePrint?.();
    window.print();
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      data-testid="download-plan"
      className="print:hidden font-display tracking-widest text-xs uppercase bg-stone-800 text-stone-300 px-4 py-2 border border-stone-700 hover:bg-stone-700 hover:text-stone-100 transition-colors"
    >
      Download PDF
    </button>
  );
}

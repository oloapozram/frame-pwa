"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useMesocycle } from "@/lib/queries/useMesocycle";
import { useActiveProgram } from "@/lib/queries/useProgram";
import { useMesocycleLogs } from "@/lib/queries/useMesocycleLogs";
import { getPhaseForWeek } from "@/lib/phases";
import CycleTimeline from "@/components/CycleTimeline";
import VolumeByMuscle from "@/components/VolumeByMuscle";
import ProgramErrorPanel from "@/components/training/ProgramErrorPanel";
import type { CycleExercise } from "@/lib/cycle-stats";

// Recharts requires the browser — dynamic, no SSR (mirrors WeightChart usage).
const TopLiftsTrend = dynamic(() => import("@/components/TopLiftsTrend"), {
  ssr: false,
  loading: () => (
    <div className="mx-4 mb-4 border border-stone-800 bg-stone-900 h-[140px] flex items-center justify-center text-stone-500 font-mono text-[10px] tracking-widest">
      LOADING...
    </div>
  ),
});

export default function CyclePage() {
  const router = useRouter();
  const { data: mesocycleData } = useMesocycle();
  const { data: activeProgram } = useActiveProgram();

  const meso = mesocycleData?.mesocycle ?? null;
  const { data: logs = [] } = useMesocycleLogs(meso?.id);

  const exercises: CycleExercise[] = useMemo(
    () =>
      (activeProgram?.exercises ?? []).map((e) => ({
        id: e.id,
        name: e.name,
        muscleGroup: e.muscleGroup,
      })),
    [activeProgram]
  );

  const currentWeek = meso?.currentWeek ?? null;
  const phaseLabel = currentWeek ? getPhaseForWeek(currentWeek).label : "—";

  // Ghost-program error state — see app/training/page.tsx for context.
  if (activeProgram?.source === "error") {
    return (
      <div className="max-w-md mx-auto p-4 pb-24">
        <ProgramErrorPanel
          title="Program Error"
          message="Your program saved without any exercises. This happens when the AI plan fails to write to the database. Retry plan generation to fix it."
          onRetry={() => router.push("/onboarding/plan")}
          retryLabel="Retry Plan Generation"
        />
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto pb-24">
      {/* Header */}
      <div className="px-4 pt-4 pb-2">
        <p className="font-mono text-[10px] text-stone-600 tracking-widest">
          cycle
        </p>
        <div className="flex items-end gap-3 mt-1">
          <span className="font-mono text-4xl text-white leading-none tabular-nums">
            {meso ? `MC${meso.number}` : "—"}
          </span>
          <span className="font-mono text-xs text-stone-400 mb-1 tracking-widest uppercase">
            {currentWeek ? `wk ${currentWeek} · ${phaseLabel}` : "no active mesocycle"}
          </span>
        </div>
      </div>

      <CycleTimeline currentWeek={currentWeek} />
      <VolumeByMuscle logs={logs} exercises={exercises} />
      <TopLiftsTrend logs={logs} exercises={exercises} startDate={meso?.startedAt} />
    </div>
  );
}

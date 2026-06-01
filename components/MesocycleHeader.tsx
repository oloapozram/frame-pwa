"use client";

import { getPhaseForWeek } from "@/lib/phases";
import type { Mesocycle } from "@/lib/queries/useMesocycle";

interface MesocycleHeaderProps {
  mesocycle: Mesocycle;
  sessionsDone: number;
}

/** Total prescribed sessions per week — v7 plan has 4 training days */
const SESSIONS_PER_WEEK = 4;

export default function MesocycleHeader({
  mesocycle,
  sessionsDone,
}: MesocycleHeaderProps) {
  const phase = getPhaseForWeek(mesocycle.currentWeek);
  const rir = phase.compoundRir;

  return (
    <div className="bg-stone-900 border border-stone-800 px-4 py-3 mb-3">
      {/* Primary readout — instrument register */}
      <p className="font-mono text-xs text-stone-400 tracking-wide uppercase">
        WEEK {mesocycle.currentWeek} · {phase.label.toUpperCase()} · RIR {rir} ·{" "}
        {sessionsDone} of {SESSIONS_PER_WEEK} sessions done
      </p>
    </div>
  );
}

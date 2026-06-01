"use client";

import { volumeByMuscle, type CycleLog, type CycleExercise } from "@/lib/cycle-stats";

interface Props {
  logs: CycleLog[];
  exercises: CycleExercise[];
}

/**
 * Total volume (Σ weight×reps of done sets) per muscle group across the active
 * mesocycle, rendered as proportional bars. Thin — all math in cycle-stats.
 */
export default function VolumeByMuscle({ logs, exercises }: Props) {
  const data = volumeByMuscle(logs, exercises);

  return (
    <div className="mx-4 mb-4 border border-stone-800 bg-stone-900 px-3 py-2">
      <p className="font-mono text-[10px] text-stone-600 tracking-widest mb-2">
        volume by muscle
      </p>
      {data.length === 0 ? (
        <p className="font-mono text-[10px] text-stone-600 tracking-widest py-2">
          no logged sets yet
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {data.map((row) => {
            const max = data[0].volume || 1;
            const pct = (row.volume / max) * 100;
            return (
              <div key={row.muscleGroup}>
                <div className="flex justify-between mb-0.5">
                  <span className="font-mono text-[10px] text-stone-400 tracking-widest uppercase">
                    {row.muscleGroup}
                  </span>
                  <span className="font-mono text-[10px] text-stone-300 tabular-nums">
                    {Math.round(row.volume).toLocaleString()}
                  </span>
                </div>
                <div className="h-1.5 bg-stone-800 w-full">
                  <div className="h-full bg-stone-500" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

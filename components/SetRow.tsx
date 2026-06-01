"use client";

import { useState, useEffect } from "react";
import { SetLog } from "@/lib/queries/useSetLogs";

interface SetRowProps {
  setNumber: number;
  log: SetLog | undefined;
  lastLog: SetLog | undefined; // same set from last session
  onConfirm: (weight: number, reps: number, done: boolean) => void;
  /** Pre-fill weight (from suggested load tap or auto-reg accept) */
  prefillWeight?: number;
  /** Pre-fill reps (from suggested load tap) */
  prefillReps?: number;
}

export default function SetRow({ setNumber, log, lastLog, onConfirm, prefillWeight, prefillReps }: SetRowProps) {
  const done = log?.done ?? false;

  const [weight, setWeight] = useState(
    log?.weight !== undefined ? String(log.weight) : ""
  );
  const [reps, setReps] = useState(
    log?.reps !== undefined ? String(log.reps) : ""
  );

  // sync inputs when log changes externally (e.g., reset)
  useEffect(() => {
    setWeight(log?.weight !== undefined ? String(log.weight) : "");
    setReps(log?.reps !== undefined ? String(log.reps) : "");
  }, [log?.weight, log?.reps, log?.done]);

  // Apply prefill when provided (suggested load or auto-reg)
  useEffect(() => {
    if (prefillWeight !== undefined && !done && log?.weight === undefined) {
      setWeight(String(prefillWeight));
    }
  }, [prefillWeight, done, log?.weight]);

  useEffect(() => {
    if (prefillReps !== undefined && !done && log?.reps === undefined) {
      setReps(String(prefillReps));
    }
  }, [prefillReps, done, log?.reps]);

  function handleToggle() {
    const w = parseFloat(weight) || 0;
    const r = parseInt(reps, 10) || 0;
    onConfirm(w, r, !done);
  }

  return (
    <div className={`flex items-center gap-2 py-2 border-b border-stone-800 last:border-b-0 ${done ? "opacity-50" : ""}`}>
      <span className="font-mono text-xs text-stone-500 w-5 text-right shrink-0">
        {setNumber}
      </span>
      <input
        type="number"
        inputMode="decimal"
        placeholder={lastLog ? String(lastLog.weight) : ""}
        disabled={done}
        value={weight}
        onChange={(e) => setWeight(e.target.value)}
        className="w-16 bg-stone-800 border border-stone-700 px-2 py-1 font-mono text-sm text-white text-center placeholder:text-stone-600 disabled:cursor-not-allowed focus:outline-none focus:border-brand"
      />
      <span className="font-mono text-xs text-stone-600">×</span>
      <input
        type="number"
        inputMode="numeric"
        placeholder={lastLog ? String(lastLog.reps) : ""}
        disabled={done}
        value={reps}
        onChange={(e) => setReps(e.target.value)}
        className="w-14 bg-stone-800 border border-stone-700 px-2 py-1 font-mono text-sm text-white text-center placeholder:text-stone-600 disabled:cursor-not-allowed focus:outline-none focus:border-brand"
      />
      <span className="font-mono text-xs text-stone-600 ml-1">kg</span>
      <button
        onClick={handleToggle}
        className={`ml-auto w-8 h-8 flex items-center justify-center border text-sm font-bold ${
          done
            ? "bg-brand border-brand text-stone-950"
            : "bg-stone-800 border-stone-700 text-stone-500"
        }`}
        aria-label={done ? "Undo set" : "Complete set"}
      >
        ✓
      </button>
    </div>
  );
}

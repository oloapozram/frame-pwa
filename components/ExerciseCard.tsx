"use client";

import { useCallback, useState } from "react";
import type { ProgramExercise } from "@/lib/program-v7";
import { SetLog, useUpsertSetLog } from "@/lib/queries/useSetLogs";
import SetRow from "./SetRow";
import { useTrainingUI } from "@/lib/stores/useTrainingUI";
import SubstituteModal from "./SubstituteModal";
import { useSubstitute, getSessionSub } from "@/lib/queries/useSubstitute";
import type { AlternativeExercise } from "@/lib/exercise-alternatives";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import SuggestedLoadRow from "./SuggestedLoadRow";
import AutoRegBanner from "./AutoRegBanner";
import { detectAutoRegulation } from "@/lib/progression";
import { getPhaseForWeek } from "@/lib/phases";
import { resolvePhaseTargets } from "@/lib/progression-display";
import type { Mesocycle, ProgressionRule } from "@/lib/queries/useMesocycle";
import type { ProgressionSetLog, ProgressionBaseline } from "@/lib/progression";

interface ExerciseCardProps {
  exercise: ProgramExercise;
  logs: SetLog[];       // today's logs for this exercise
  lastLogs: SetLog[];   // last session logs for this exercise
  date: string;         // ISO date string
  /** Optional: override the displayed exercise (e.g. from a parent substitution state). */
  substitutedWith?: AlternativeExercise;
  /** Optional: called when this card's substitution changes so Training page can re-render. */
  onSubstituted?: (exerciseId: string, alt: AlternativeExercise | null) => void;
  /** Active mesocycle passed down from training page. */
  mesocycle?: Mesocycle | null;
  /** Progression rules passed down from training page. */
  progressionRules?: ProgressionRule[];
  /** True during deload week (meso week 9) — renders the muted palette. */
  deload?: boolean;
  /** True when a scheduled rotation is due for THIS exercise today. */
  rotationActive?: boolean;
}

export default function ExerciseCard({
  exercise,
  logs,
  lastLogs,
  date,
  substitutedWith,
  onSubstituted,
  mesocycle,
  progressionRules,
  deload,
  rotationActive,
}: ExerciseCardProps) {
  const { expandedId, toggle } = useTrainingUI();
  const expanded = expandedId === exercise.id;

  // Session-local sub: check on mount via prop; internal state tracks runtime changes
  const sessionSub = getSessionSub(date, exercise.id);
  // Effective substitution: prop wins (parent controls it), then session storage, then none
  const effectiveSub: AlternativeExercise | null = substitutedWith ?? sessionSub;

  const [modalOpen, setModalOpen] = useState(false);
  const [localSub, setLocalSub] = useState<AlternativeExercise | null>(effectiveSub);

  const { swapToday, swapPermanent } = useSubstitute(date, exercise.id);

  const upsert = useUpsertSetLog(date);

  // currentWeek must be resolved before display targets (resolvePhaseTargets needs it)
  const currentWeek = mesocycle?.currentWeek ?? 1;

  // Resolved display targets: week-aware progression when available, static fallback otherwise.
  // localSub (substitution) still wins over resolved targets — sub has no phase data.
  const resolved = resolvePhaseTargets(exercise, currentWeek);
  const displayName = localSub?.name ?? exercise.name;
  const displaySets = localSub?.sets ?? resolved.sets;
  const displayReps = localSub?.repsTarget ?? resolved.repsTarget;
  const displayRir = localSub?.rir ?? resolved.rir;

  const doneSets = logs.filter((l) => l.done).length;

  // Auto-reg banner state
  const [autoRegDismissed, setAutoRegDismissed] = useState(false);
  const [autoRegWeight, setAutoRegWeight] = useState<number | null>(null);

  // Pre-fill state for suggested load
  const [prefillWeight, setPrefillWeight] = useState<number | null>(null);
  const [prefillReps, setPrefillReps] = useState<number | null>(null);

  // Compute phase + suggested-load context from mesocycle prop
  const phase = getPhaseForWeek(currentWeek);

  // Find this exercise's progression rule
  const rule = progressionRules?.find((r) => r.exerciseId === exercise.id);

  // Build baseline: from progression rule, or derive from lastLogs
  const baseline: ProgressionBaseline = rule
    ? {
        currentBaselineWeight: rule.currentBaselineWeight,
        currentBaselineReps: rule.currentBaselineReps,
      }
    : {
        currentBaselineWeight:
          lastLogs.length > 0
            ? Math.max(...lastLogs.filter((l) => l.done).map((l) => l.weight), 0)
            : 0,
        currentBaselineReps:
          lastLogs.length > 0
            ? lastLogs.find((l) => l.done)?.reps ?? 0
            : 0,
      };

  // Best last-session set (highest weight done set)
  const lastBestSet: ProgressionSetLog | null =
    lastLogs.filter((l) => l.done).length > 0
      ? (() => {
          const best = lastLogs
            .filter((l) => l.done)
            .reduce((a, b) => (a.weight >= b.weight ? a : b));
          return {
            weight: best.weight,
            reps: best.reps,
            rir: 0, // rir not stored in current SetLog — treat as satisfied
            setNumber: best.setNumber,
            done: true,
          };
        })()
      : null;

  // Prescribed load for auto-reg detection (suggested weight from computation)
  const prescribedWeight = (() => {
    if (!lastBestSet && baseline.currentBaselineWeight === 0) return 0;
    if (phase.phase === "deload") return baseline.currentBaselineWeight * 0.5;
    if (lastBestSet && lastBestSet.rir <= phase.compoundRir) {
      return baseline.currentBaselineWeight + 2.5;
    }
    return baseline.currentBaselineWeight;
  })();

  // Check auto-reg after set 1 is logged
  const firstSetLog = logs.find((l) => l.setNumber === 1 && l.done);
  const autoRegResult =
    firstSetLog && prescribedWeight > 0 && !autoRegDismissed
      ? detectAutoRegulation(
          {
            weight: firstSetLog.weight,
            reps: firstSetLog.reps,
            rir: 0,
            setNumber: 1,
            done: true,
          },
          prescribedWeight
        )
      : null;
  const showAutoReg = autoRegResult?.shouldFire === true && autoRegWeight === null;

  function handleAutoRegAccept(dropWeight: number) {
    setAutoRegWeight(dropWeight);
    // Pre-fill remaining set inputs with the drop weight
    setPrefillWeight(dropWeight);
  }

  function handleSuggestedFill(w: number, r: number) {
    setPrefillWeight(w);
    setPrefillReps(r);
  }

  const handleConfirm = useCallback(
    (setNumber: number, weight: number, reps: number, done: boolean) => {
      const existing = logs.find((l) => l.setNumber === setNumber);
      // set_logs.id is uuid in Postgres — hand-built strings (e.g.
      // ${programUuid}-mon-1-...) get rejected with 22P02. Use a real UUID.
      const log: SetLog = {
        id: existing?.id ?? crypto.randomUUID(),
        exerciseId: exercise.id,
        date,
        setNumber,
        weight,
        reps,
        done,
        mesocycleId: mesocycle?.id ?? undefined,
      };
      upsert.mutate(log);
    },
    [logs, exercise.id, date, upsert, mesocycle?.id]
  );

  function handleSwapToday(alt: AlternativeExercise) {
    swapToday(alt);
    setLocalSub(alt);
    onSubstituted?.(exercise.id, alt);
  }

  async function handleSwapPermanent(alt: AlternativeExercise): Promise<void> {
    const result = await swapPermanent(alt);
    if (!result.ok) {
      // Placeholder mode: show warning via console (toast system out of scope for this workstream)
      if (IS_PLACEHOLDER) {
        console.warn("[frame] Permanent swap requires login");
        // Surface in UI via a short alert — no toast lib added
        window.alert("Permanent swap requires login");
      }
    } else {
      // Permanent swap went through; clear session sub (program data is now updated)
      setLocalSub(null);
      onSubstituted?.(exercise.id, null);
    }
  }

  return (
    <div
      className="relative bg-stone-900 border border-stone-800 mb-2"
      data-deload={deload ? "true" : undefined}
      data-testid="exercise-card"
      data-exercise-name={displayName}
      data-exercise-order={exercise.order}
      data-exercise-day={exercise.day}
      data-exercise-id={exercise.id}
    >
      {/* SUB pill — shown when exercise is substituted for today */}
      {localSub && (
        <span className="absolute top-2 right-2 z-10 px-1.5 py-0.5 bg-orange-500 text-black font-mono text-[10px] tracking-widest uppercase leading-none pointer-events-none">
          SUB
        </span>
      )}

      {/* header row */}
      <div className="flex items-stretch">
        <button
          onClick={() => toggle(exercise.id)}
          data-testid="exercise-card-cta"
          className="flex-1 flex items-center justify-between px-4 py-3 text-left"
        >
          <div className="pr-2">
            <p className="font-display text-base tracking-wide text-white uppercase leading-tight">
              {displayName}
            </p>
            <p className="font-mono text-xs text-stone-500 mt-0.5">
              {displaySets} sets · {displayReps} reps
              {displayRir !== "0" ? ` · RIR ${displayRir}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="font-mono text-xs text-stone-500">
              {doneSets}/{displaySets}
            </span>
            <span
              className={`text-stone-400 text-xs transition-transform ${expanded ? "rotate-90" : ""}`}
            >
              ▶
            </span>
          </div>
        </button>

        {/* Overflow button: opens SubstituteModal */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            setModalOpen(true);
          }}
          className="px-3 flex items-center justify-center text-stone-600 hover:text-stone-400 active:text-orange-500 border-l border-stone-800 shrink-0"
          aria-label="Substitute exercise"
          title="Substitute"
        >
          <span className="text-base leading-none select-none">&#8942;</span>
        </button>
      </div>

      {/* expanded set rows */}
      {expanded && (
        <div className="pb-3">
          {/* Suggested load row — above set rows */}
          <SuggestedLoadRow
            lastSetLog={lastBestSet}
            baseline={baseline}
            phase={phase}
            onFill={handleSuggestedFill}
          />

          {/* Auto-reg banner — after set 1 if triggered */}
          {showAutoReg && autoRegResult?.suggestedDrop !== undefined && (
            <div className="px-4">
              <AutoRegBanner
                suggestedDrop={autoRegResult.suggestedDrop}
                onAccept={handleAutoRegAccept}
                onDismiss={() => setAutoRegDismissed(true)}
              />
            </div>
          )}

          <div className="px-4">
            {Array.from({ length: displaySets }, (_, i) => i + 1).map((n) => {
              // For remaining sets after auto-reg accept, prefill with drop weight
              const applyPrefill =
                n > 1 && autoRegWeight !== null
                  ? { prefillWeight: autoRegWeight }
                  : n === 1 && prefillWeight !== null
                  ? { prefillWeight, prefillReps: prefillReps ?? undefined }
                  : {};
              return (
                <SetRow
                  key={n}
                  setNumber={n}
                  log={logs.find((l) => l.setNumber === n)}
                  lastLog={lastLogs.find((l) => l.setNumber === n)}
                  onConfirm={(w, r, done) => handleConfirm(n, w, r, done)}
                  {...applyPrefill}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Substitute modal */}
      {modalOpen && (
        <SubstituteModal
          exercise={exercise}
          mode="both"
          date={date}
          offSchedule={!!mesocycle && !rotationActive}
          onClose={() => setModalOpen(false)}
          onSwapToday={handleSwapToday}
          onSwapPermanent={handleSwapPermanent}
        />
      )}
    </div>
  );
}

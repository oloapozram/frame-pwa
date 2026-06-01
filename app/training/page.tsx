"use client";

import { useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useActiveProgram, exercisesForDay, todayDayKey } from "@/lib/queries/useProgram";
import { useSetLogs, useResetDay, useLastLoggedDate } from "@/lib/queries/useSetLogs";
import DayTabs from "@/components/DayTabs";
import ExerciseCard from "@/components/ExerciseCard";
import MesocycleHeader from "@/components/MesocycleHeader";
import RotationPrompt from "@/components/RotationPrompt";
import DeloadBanner from "@/components/DeloadBanner";
import MissedWeekPrompt from "@/components/MissedWeekPrompt";
import MesocycleCompleteScreen from "@/components/MesocycleCompleteScreen";
import ProgramErrorPanel from "@/components/training/ProgramErrorPanel";
import { useMesocycle } from "@/lib/queries/useMesocycle";
import { useRotation } from "@/lib/queries/useRotation";
import { useStartNextMesocycle } from "@/lib/queries/useStartNextMesocycle";
import PlanExport, { DownloadPlanButton } from "@/components/PlanExport";
import { usePlanExportData } from "@/lib/queries/usePlanExportData";
import { nextRotationDue, type RotationExercise } from "@/lib/rotation";
import type { AlternativeExercise } from "@/lib/exercise-alternatives";
import { toast } from "sonner";

type DayKey = "mon" | "tue" | "thu" | "fri";

const SESSIONS_PER_WEEK = 4;
const DELOAD_WEEK = 9;

function toIsoDate(d: Date) {
  return d.toISOString().split("T")[0];
}

/** Previous week's same weekday ISO date */
function lastWeekDate(day: DayKey): string {
  const today = new Date();
  const todayDow = today.getDay(); // 0=Sun
  const targetDow = { mon: 1, tue: 2, thu: 4, fri: 5 }[day];
  // days since last occurrence of targetDow
  let diff = todayDow - targetDow;
  if (diff <= 0) diff += 7;
  // go one more week back
  diff += 7;
  const d = new Date(today);
  d.setDate(today.getDate() - diff);
  return toIsoDate(d);
}

export default function TrainingPage() {
  const router = useRouter();
  const [activeDay, setActiveDay] = useState<DayKey>(
    () => todayDayKey() ?? "mon"
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [rotationDismissed, setRotationDismissed] = useState(false);
  const [missedWeekDismissed, setMissedWeekDismissed] = useState(false);
  // Map of exerciseId -> AlternativeExercise for today's session-local swaps
  const [substitutions, setSubstitutions] = useState<Record<string, AlternativeExercise>>({});

  const handleSubstituted = useCallback(
    (exerciseId: string, alt: AlternativeExercise | null) => {
      setSubstitutions((prev) => {
        if (alt === null) {
          const next = { ...prev };
          delete next[exerciseId];
          return next;
        }
        return { ...prev, [exerciseId]: alt };
      });
    },
    []
  );

  const today = toIsoDate(new Date());
  const lastWeek = lastWeekDate(activeDay);

  const { data: activeProgram } = useActiveProgram();
  const { data: mesocycleData } = useMesocycle();
  const planExportData = usePlanExportData();
  const exercises = useMemo(
    () => exercisesForDay(activeDay, activeProgram?.exercises),
    [activeDay, activeProgram]
  );

  const { data: todayLogs = [] } = useSetLogs(today);
  const { data: lastLogs = [] } = useSetLogs(lastWeek);
  const { data: lastLoggedDate = null } = useLastLoggedDate();

  const exerciseIds = useMemo(() => exercises.map((e) => e.id), [exercises]);
  const resetDay = useResetDay(today, exerciseIds);

  // progress counts — only count sets belonging to today's day exercises
  const exerciseIdSet = new Set(exerciseIds);
  const todayDayLogs = todayLogs.filter((l) => exerciseIdSet.has(l.exerciseId));
  const doneSets = todayDayLogs.filter((l) => l.done).length;

  // Sessions done this week — count distinct dates with at least one done set_log
  // within the current mesocycle. Simple proxy: count days this week with done sets.
  const sessionsDoneThisWeek = useMemo(() => {
    if (!mesocycleData) return 0;
    const weekStart = new Date(mesocycleData.mesocycle.weekStartedAt);
    weekStart.setHours(0, 0, 0, 0);
    const datesWithDoneSets = new Set(
      todayLogs
        .filter((l) => l.done && new Date(l.date) >= weekStart)
        .map((l) => l.date)
    );
    return datesWithDoneSets.size;
  }, [mesocycleData, todayLogs]);
  const totalSets = exercises.reduce((s, e) => {
    const sub = substitutions[e.id];
    return s + (sub ? sub.sets : e.sets);
  }, 0);
  const progress = totalSets > 0 ? doneSets / totalSets : 0;

  const meso = mesocycleData?.mesocycle ?? null;
  const isDeloadWeek = meso?.currentWeek === DELOAD_WEEK;

  // ── Rotation due (T16/T17) ────────────────────────────────────────────────
  const rotationExercises: RotationExercise[] = useMemo(
    () => exercises.map((e) => ({ id: e.id, muscleGroup: e.muscleGroup, order: e.order })),
    [exercises]
  );
  const rotationDue = useMemo(() => {
    if (!meso) return null;
    return nextRotationDue(
      { id: meso.id, currentWeek: meso.currentWeek, rotationsCompleted: meso.rotationsCompleted },
      activeDay,
      rotationExercises
    );
  }, [meso, activeDay, rotationExercises]);

  const rotationTargetEx = rotationDue
    ? exercises.find((e) => e.id === rotationDue.exerciseId)
    : undefined;

  // Hooks must run unconditionally — pass a safe fallback id when no rotation due.
  const { applyRotation } = useRotation(today, meso?.id ?? "", rotationDue?.exerciseId ?? "");

  const handleRotationSelect = useCallback(
    async (alt: AlternativeExercise) => {
      if (!rotationDue) return;
      const result = await applyRotation(alt, rotationDue.weekNumber);
      if (result.ok) {
        // Reflect the swap in the current session view immediately.
        handleSubstituted(rotationDue.exerciseId, alt);
      }
      setRotationDismissed(true);
    },
    [rotationDue, applyRotation, handleSubstituted]
  );

  // ── Missed-week (T20): last logged set > 7 days ago ───────────────────────
  // Uses the true most-recent done set across all dates (via useLastLoggedDate),
  // not just today / same-weekday-last-week — so a gap is detected regardless of
  // which weekday the user last trained.
  const daysSinceLastLog = useMemo(() => {
    if (!lastLoggedDate) return 0;
    const latest = new Date(lastLoggedDate).getTime();
    return Math.floor((Date.now() - latest) / (24 * 60 * 60 * 1000));
  }, [lastLoggedDate]);
  const showMissedWeek = daysSinceLastLog > 7 && !missedWeekDismissed;

  // ── Mesocycle complete (T19) ──────────────────────────────────────────────
  // completed_at IS NULL AND current_week === 9 AND all week-9 sessions done.
  const mesocycleComplete =
    !!meso &&
    meso.completedAt === null &&
    meso.currentWeek === DELOAD_WEEK &&
    sessionsDoneThisWeek >= SESSIONS_PER_WEEK;

  const startNextMeso = useStartNextMesocycle();
  const [startNextError, setStartNextError] = useState<string | null>(null);

  function handleStartNextMesocycle() {
    setStartNextError(null);
    startNextMeso.mutate(undefined, {
      onError: (err) => {
        const msg = err instanceof Error ? err.message : "Failed to start next mesocycle.";
        setStartNextError(msg);
        toast.error(msg);
      },
    });
  }

  function handleReset() {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    resetDay.mutate();
    setConfirmReset(false);
  }

  function handleDaySelect(day: DayKey) {
    setActiveDay(day);
    setConfirmReset(false);
    setRotationDismissed(false);
  }

  // Mesocycle complete replaces the normal training view.
  if (mesocycleComplete && meso) {
    return (
      <MesocycleCompleteScreen
        mesocycleNumber={meso.number}
        lengthWeeks={DELOAD_WEEK}
        onStartNext={handleStartNextMesocycle}
        isPending={startNextMeso.isPending}
        errorMessage={startNextError ?? undefined}
      />
    );
  }

  // Ghost-program / exercises-fetch-error state: a real program row exists
  // but program_exercises is empty or unreadable. Historically the hook
  // silently substituted PROGRAM_V7 here; now we surface the failure so the
  // user can retry instead of training the wrong plan. Shared component
  // mirrors app/onboarding/plan/page.tsx phase === "error".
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
    <div className="max-w-md mx-auto p-4 pb-24">
      {/* Download PDF action — only when a valid program is loaded */}
      {activeProgram && (
        <div className="flex justify-end mb-3 print:hidden">
          <DownloadPlanButton />
        </div>
      )}

      {/* Print region */}
      <PlanExport {...planExportData} />

      {/* confirm banner */}
      {confirmReset && (
        <div className="mb-3 flex items-center justify-between bg-stone-800 border border-stone-700 px-4 py-2">
          <span className="font-mono text-xs text-stone-300">
            Delete today&apos;s logs for {activeDay.toUpperCase()}?
          </span>
          <div className="flex gap-2">
            <button
              onClick={handleReset}
              className="px-3 py-1 bg-brand text-stone-950 font-display text-xs tracking-widest"
            >
              YES
            </button>
            <button
              onClick={() => setConfirmReset(false)}
              className="px-3 py-1 bg-stone-700 text-stone-300 font-display text-xs tracking-widest"
            >
              NO
            </button>
          </div>
        </div>
      )}

      {/* Mesocycle header — shown when active mesocycle exists */}
      {mesocycleData && (
        <MesocycleHeader
          mesocycle={mesocycleData.mesocycle}
          sessionsDone={sessionsDoneThisWeek}
        />
      )}

      {/* Deload banner — week 9 */}
      {isDeloadWeek && meso && <DeloadBanner weekNumber={meso.currentWeek} />}

      {/* Missed-week prompt — last logged set > 7 days ago */}
      {showMissedWeek && (
        <MissedWeekPrompt
          daysSinceLastLog={daysSinceLastLog}
          onResume={() => setMissedWeekDismissed(true)}
          onRestartWeek={() => {
            resetDay.mutate();
            setMissedWeekDismissed(true);
          }}
          onDismiss={() => setMissedWeekDismissed(true)}
        />
      )}

      {/* Rotation prompt — scheduled rotation week/day, not yet completed/dismissed */}
      {rotationDue && rotationTargetEx && !rotationDismissed && (
        <RotationPrompt
          weekNumber={rotationDue.weekNumber}
          dayKey={rotationDue.dayKey}
          exerciseName={rotationTargetEx.name}
          muscleGroup={rotationTargetEx.muscleGroup}
          onSelect={handleRotationSelect}
          onDismiss={() => setRotationDismissed(true)}
        />
      )}

      <DayTabs
        activeDay={activeDay}
        onSelect={handleDaySelect}
        onReset={handleReset}
      />

      {/* exercise list */}
      <div>
        {exercises.map((ex) => (
          <ExerciseCard
            key={ex.id}
            exercise={ex}
            logs={todayLogs.filter((l) => l.exerciseId === ex.id)}
            lastLogs={lastLogs.filter((l) => l.exerciseId === ex.id)}
            date={today}
            substitutedWith={substitutions[ex.id]}
            onSubstituted={handleSubstituted}
            mesocycle={mesocycleData?.mesocycle}
            progressionRules={mesocycleData?.progressionRules}
            deload={isDeloadWeek}
            rotationActive={rotationDue?.exerciseId === ex.id && !rotationDismissed}
          />
        ))}
      </div>

      {/* progress bar */}
      <div className="fixed bottom-16 inset-x-0 z-40 bg-stone-950 border-t border-stone-800 px-4 py-2">
        <div className="max-w-md mx-auto">
          <div className="flex justify-between mb-1">
            <span className="font-mono text-xs text-stone-400">SETS DONE</span>
            <span className="font-mono text-xs text-stone-300">
              {doneSets} / {totalSets}
            </span>
          </div>
          <div className="h-1.5 bg-stone-800 w-full">
            <div
              className="h-full bg-brand transition-all"
              style={{ width: `${progress * 100}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { IS_PLACEHOLDER } from "@/lib/placeholder";
import { getBrowserSupabase } from "@/lib/supabase/client";
import type {
  GeneratedProgramData,
  MacrosData,
  RealisticAssessmentData,
} from "@/lib/ai/types";
import { PROGRAM_V7, type ProgramExercise } from "@/lib/program-v7";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface GeneratedPlanResult {
  programId: string;
  program: GeneratedProgramData;
  // v2 additions — emitted by the new wrapper-shape generate-plan response.
  // Optional so placeholder mode and any legacy stored response keeps
  // typing without forcing a mock-extension everywhere.
  realisticAssessment?: RealisticAssessmentData;
  macros?: MacrosData;
}

// ── Mock: shape PROGRAM_V7 into GeneratedProgramData ─────────────────────────

function buildMockProgram(): GeneratedProgramData {
  const days: Array<"mon" | "tue" | "thu" | "fri"> = ["mon", "tue", "thu", "fri"];
  const dayLabels: Record<string, string> = {
    mon: "MON · UPPER · PRESS LEAN",
    tue: "TUE · LOWER · SQUAT",
    thu: "THU · UPPER · PULL LEAN",
    fri: "FRI · LOWER · HINGE",
  };

  const sessions = days.map((day) => {
    const exs: ProgramExercise[] = PROGRAM_V7.filter((e) => e.day === day).sort(
      (a, b) => a.order - b.order
    );
    return {
      id: `session-${day}`,
      name: dayLabels[day] ?? day.toUpperCase(),
      day,
      exercises: exs.map((e) => ({
        order: e.order,
        name: e.name,
        sets: e.sets,
        repsTarget: e.repsTarget,
        rir: e.rir,
        muscleGroup: e.muscleGroup,
        notes: e.notes,
      })),
    };
  });

  return {
    name: "AI Strong v8",
    splitType: "Upper / Lower",
    schedule: days.map((d) => ({ day: d, sessionId: `session-${d}` })),
    sessions,
  };
}

export const MOCK_PROGRAM: GeneratedProgramData = buildMockProgram();
export const MOCK_PROGRAM_ID = "mock-program-id";

// ── Call generate-plan API ────────────────────────────────────────────────────

// Measured p95 for the current prompt (post-#44 progression payload,
// PLAN_MAX_TOKENS=16384): ~90-180s server-side. The client timeout must be
// above that so a slow-but-successful response isn't aborted. 210s gives
// ~15% headroom above the 180s p95. On abort the caller should poll
// fetchActiveProgramForUser — the program may already exist server-side.
const GENERATE_PLAN_TIMEOUT_MS = 210_000;

export class GeneratePlanTimeoutError extends Error {
  readonly isTimeout = true;
  constructor() {
    super("generate-plan timed out — server may still be processing");
    this.name = "GeneratePlanTimeoutError";
  }
}

export async function callGeneratePlan(
  assessmentId: string
): Promise<GeneratedPlanResult> {
  if (IS_PLACEHOLDER) {
    // Simulate network latency in placeholder mode
    await new Promise((r) => setTimeout(r, 800));
    return { programId: MOCK_PROGRAM_ID, program: MOCK_PROGRAM };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GENERATE_PLAN_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch("/api/ai/generate-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assessmentId }),
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    // AbortController fires a DOMException with name 'AbortError'.
    if (err instanceof Error && err.name === "AbortError") {
      throw new GeneratePlanTimeoutError();
    }
    throw err;
  }
  clearTimeout(timer);

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      (body as { error?: string }).error ?? `generate-plan failed (${res.status})`
    );
  }

  const data = await res.json();
  return {
    programId: data.programId,
    program: data.program,
    realisticAssessment: data.realisticAssessment,
    macros: data.macros,
  };
}

// ── Fetch active program (for plan page re-load) ──────────────────────────────

export interface StoredProgram {
  id: string;
  name: string;
  splitType: string | null;
  schedule: unknown;
  sessions: GeneratedProgramData["sessions"];
}

export async function fetchStoredProgram(
  programId: string
): Promise<StoredProgram | null> {
  if (IS_PLACEHOLDER) {
    return {
      id: MOCK_PROGRAM_ID,
      name: MOCK_PROGRAM.name,
      splitType: MOCK_PROGRAM.splitType,
      schedule: MOCK_PROGRAM.schedule,
      sessions: MOCK_PROGRAM.sessions,
    };
  }

  const sb = getBrowserSupabase();
  if (!sb) return null;

  const { data: prog } = await sb
    .from("programs")
    .select("id, name, split_type, schedule")
    .eq("id", programId)
    .maybeSingle();

  if (!prog) return null;

  const { data: exercises } = await sb
    .from("program_exercises")
    .select("id, day, order, name, sets, reps_target, rir, muscle_group, notes")
    .eq("program_id", programId)
    .order("order", { ascending: true });

  if (!exercises) return null;

  // Reconstruct sessions from flat exercise rows
  const sessionMap = new Map<
    string,
    { id: string; name: string; day: string; exercises: GeneratedProgramData["sessions"][number]["exercises"] }
  >();

  for (const ex of exercises) {
    const key = ex.day as string;
    if (!sessionMap.has(key)) {
      sessionMap.set(key, {
        id: `session-${key}`,
        name: key.toUpperCase(),
        day: key,
        exercises: [],
      });
    }
    sessionMap.get(key)!.exercises.push({
      order: ex.order,
      name: ex.name,
      sets: ex.sets,
      repsTarget: ex.reps_target,
      rir: ex.rir,
      muscleGroup: ex.muscle_group,
      notes: ex.notes ?? undefined,
    });
  }

  return {
    id: prog.id,
    name: prog.name,
    splitType: prog.split_type,
    schedule: prog.schedule,
    sessions: Array.from(sessionMap.values()),
  };
}

// ── Fetch active program by user (recovery path after timeout/lost response) ──
//
// The plan page calls this after a GeneratePlanTimeoutError: the route may
// have already persisted the program server-side even though the client never
// received the response. If this returns a program with exercises, the route
// also already called ensure_active_mesocycle and set step='complete', so the
// client can navigate to /training directly (no finalizeProgram needed).
//
// Keyed on user_id (not programId) because the client doesn't have the
// programId after a lost response.

export interface RecoveredProgram {
  id: string;
  name: string;
}

export async function fetchActiveProgramForUser(): Promise<RecoveredProgram | null> {
  if (IS_PLACEHOLDER) {
    return { id: MOCK_PROGRAM_ID, name: MOCK_PROGRAM.name };
  }

  const sb = getBrowserSupabase();
  if (!sb) return null;

  const { data: prog, error: progErr } = await sb
    .from("programs")
    .select("id, name")
    .eq("active", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (progErr || !prog) return null;

  // Confirm exercises exist — a program row without exercises is a ghost
  // (partial route failure) and shouldn't trigger the recovery redirect.
  const { data: exercises, error: exErr } = await sb
    .from("program_exercises")
    .select("id")
    .eq("program_id", prog.id)
    .limit(1);

  if (exErr || !exercises || exercises.length === 0) return null;

  return { id: prog.id, name: prog.name };
}

// ── Finalize program (mark active, set onboarding complete) ──────────────────

export async function finalizeProgram(programId: string): Promise<void> {
  if (IS_PLACEHOLDER) return;

  const sb = getBrowserSupabase();
  if (!sb) return;

  const { data: { user } } = await sb.auth.getUser();
  if (!user) return;

  // Mark active
  await sb
    .from("programs")
    .update({ active: true })
    .eq("id", programId)
    .eq("user_id", user.id);

  // Create MC1 (week 1, active) for the new program so the smart-tracker
  // activates: training week/phase context, rotation/deload prompts, and the
  // CYCLE dashboard all read the active mesocycle, and set_logs get a real
  // mesocycle_id. Mirrors the 0013 backfill shape (length_weeks 8, current_week
  // 1). Idempotent — skip if an active mesocycle already exists for this program
  // (also guarded by the uq_meso_user_program_active partial unique index).
  const { data: existingMeso } = await sb
    .from("mesocycles")
    .select("id")
    .eq("user_id", user.id)
    .eq("program_id", programId)
    .eq("status", "active")
    .maybeSingle();
  if (!existingMeso) {
    const { error: mesoErr } = await sb.from("mesocycles").insert({
      user_id: user.id,
      program_id: programId,
      mc_number: 1,
      length_weeks: 8,
      current_week: 1,
      status: "active",
      // start_date defaults to current_date (DB default) — avoids client TZ skew.
    });
    // Non-fatal: onboarding still completes even if MC1 insert fails.
    if (mesoErr) console.error("MC1 creation failed:", mesoErr.message);
  }

  // Mark onboarding complete
  await sb
    .from("onboarding_state")
    .upsert(
      {
        user_id: user.id,
        step: "complete",
        program_id: programId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );
}

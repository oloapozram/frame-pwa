import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSupabase } from "@/lib/supabase/server";
import { getAnthropic } from "@/lib/ai/client";
import { MODEL, estimateCost } from "@/lib/ai/config";
import { checkAndRecordLimit, recordUsage } from "@/lib/ai/rate-limit";
import { GENERATE_PLAN_SYSTEM, buildGeneratePlanUserPrompt } from "@/lib/ai/prompts/generate-plan";
import { GeneratedPlanResponseSchema } from "@/lib/ai/types";
import { normalizeGeneratedPlanResponse, isEmptyProgram } from "@/lib/ai/normalize";

const RATE_LIMIT = 1; // per 24h

// The full program is the largest AI output in onboarding; the per-exercise
// `progression` object (5 phases × {sets,repsTarget,rir} per exercise, #44)
// roughly doubled the payload and truncated the 8192 budget on first attempt
// (live e2e 2026-05-30: first call 502 stopReason=max_tokens, retry recovered).
// 16384 gives headroom so a new user doesn't eat a wasted ~60-90s first attempt.
const PLAN_MAX_TOKENS = 16384;

// Defensive: strip a leading/trailing ```json fence if the model adds one,
// so JSON.parse doesn't choke on backticks.
function extractJson(text: string): string {
  return text
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/i, "")
    .trim();
}

const BodySchema = z.object({
  assessmentId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  try {
    // Auth check
    const supabase = await getServerSupabase();
    if (!supabase) {
      return NextResponse.json({ error: "Not available in placeholder mode" }, { status: 503 });
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Rate limit
    const limit = await checkAndRecordLimit(user.id, "generate-plan", RATE_LIMIT);
    if (!limit.ok) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Max 1 plan generation per 24h." },
        { status: 429 }
      );
    }

    // Validate body
    const raw = await request.json();
    const parsed = BodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Bad request", details: parsed.error.flatten() }, { status: 400 });
    }
    const { assessmentId } = parsed.data;

    // Fetch assessment (RLS ensures ownership)
    const { data: assessment } = await supabase
      .from("realistic_assessments")
      .select("achievable, gap, flags, recommendation")
      .eq("id", assessmentId)
      .eq("user_id", user.id)
      .single();

    if (!assessment) {
      return NextResponse.json({ error: "Assessment not found" }, { status: 404 });
    }

    // Fetch onboarding state
    const { data: onboarding } = await supabase
      .from("onboarding_state")
      .select("basic_info, goals, constraints")
      .eq("user_id", user.id)
      .single();

    const userPrompt = buildGeneratePlanUserPrompt({
      assessment: assessment as object,
      basicInfo: (onboarding?.basic_info as object) ?? {},
      goals: (onboarding?.goals as object) ?? {},
      constraints: (onboarding?.constraints as object) ?? {},
    });

    // Call Anthropic
    const anthropic = getAnthropic();
    let response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: PLAN_MAX_TOKENS,
      system: GENERATE_PLAN_SYSTEM,
      messages: [{ role: "user", content: userPrompt }],
    });

    const rawText = response.content[0].type === "text" ? response.content[0].text : "";

    // Parse JSON with one retry
    let planData: unknown;
    try {
      planData = JSON.parse(extractJson(rawText));
    } catch {
      response = await anthropic.messages.create({
        model: MODEL,
        max_tokens: PLAN_MAX_TOKENS,
        system: GENERATE_PLAN_SYSTEM + "\n\nIMPORTANT: Return ONLY the JSON object, no markdown, no prose.",
        messages: [{ role: "user", content: userPrompt }],
      });
      const retryText = response.content[0].type === "text" ? response.content[0].text : "";
      try {
        planData = JSON.parse(extractJson(retryText));
      } catch {
        // Surface the receipt so a recurrence is diagnosable without a deploy:
        // stop_reason "max_tokens" => still truncating; snippet shows fences/prose.
        return NextResponse.json(
          {
            error: "AI returned invalid JSON after retry",
            stopReason: response.stop_reason,
            snippet: retryText.slice(0, 200),
          },
          { status: 502 }
        );
      }
    }

    // Normalize day-field phrasing variance ("Monday" / "MON" / "upper-a-mon"
    // -> "mon") BEFORE schema validation. Schema stays strict on structural
    // identifiers per feedback_ai_schema_tolerance_policy.md; this step
    // rewrites the raw response so well-formed-but-cased days don't slip
    // through to the program_exercises CHECK constraint as the wrong value.
    // Unknown days pass through unchanged → schema accepts → DB rejects →
    // route hard-fails atomically (see exercise-insert path below). The
    // normalizer detects the v2 wrapper shape and recurses into raw.program.
    planData = normalizeGeneratedPlanResponse(planData);

    // Zod validate against the v2 wrapper schema (4 top-level keys:
    // realisticAssessment, program, macros, periodization).
    const validated = GeneratedPlanResponseSchema.safeParse(planData);
    if (!validated.success) {
      return NextResponse.json(
        { error: "AI response schema mismatch", details: validated.error.flatten() },
        { status: 400 }
      );
    }

    // Derive session.day from schedule[].sessionId → id join. The v2 prompt's
    // strict JSON spec omits `day` from each session (day-binding lives only
    // on schedule), but our exercise-row insert + UI both need session.day.
    // If the model emitted session.day too (legacy / extra), prefer the
    // schedule-derived value to keep schedule the single source of truth.
    const dayBySessionId = new Map<string, string>();
    for (const slot of validated.data.program.schedule) {
      dayBySessionId.set(slot.sessionId, slot.day);
    }
    for (const session of validated.data.program.sessions) {
      const derived = dayBySessionId.get(session.id);
      if (derived) session.day = derived;
    }

    // Hard-fail on empty-exercise programs BEFORE writing the programs row.
    // The schema (lib/ai/types.ts) intentionally does NOT enforce .min(1) on
    // exercises per feedback_ai_schema_tolerance_policy.md — rejection happens
    // at the route layer so the schema stays a structural contract, not a
    // content gate. If we let an empty-exercises payload through, the programs
    // row writes but program_exercises gets zero rows, and the UI sees a
    // ghost program (real id, no exercises). Catching it here means no
    // programs row exists yet → no rollback required → naturally atomic.
    if (isEmptyProgram(validated.data.program)) {
      console.error("generate-plan: AI returned program with zero exercises");
      return NextResponse.json(
        { error: "AI returned a program with no exercises", reason: "empty_program" },
        { status: 500 }
      );
    }

    const inputTokens = response.usage.input_tokens;
    const outputTokens = response.usage.output_tokens;
    const costEstimate = estimateCost(MODEL, inputTokens, outputTokens);

    // Mark previous active programs inactive
    await supabase
      .from("programs")
      .update({ active: false })
      .eq("user_id", user.id)
      .eq("active", true);

    // Insert new program — persist v2 periodization at the top level
    // (NOT validated.data.program.periodization, which is the legacy slot
    // and unused by the v2 prompt).
    const { data: program, error: progErr } = await supabase
      .from("programs")
      .insert({
        user_id: user.id,
        name: validated.data.program.name,
        version: 8, // AI-generated programs start at v8
        active: true,
        split_type: validated.data.program.splitType,
        schedule: validated.data.program.schedule,
        periodization: validated.data.periodization,
        source: "ai",
      })
      .select("id")
      .single();

    if (progErr || !program) {
      return NextResponse.json({ error: "Failed to save program" }, { status: 500 });
    }

    // Insert program_exercises (flat rows derived from sessions). session.day
    // is populated above by the schedule-join — undefined means a session
    // wasn't referenced in schedule[], which is a schema-valid response we
    // can't reasonably persist. Fail atomically.
    const exerciseRows = validated.data.program.sessions.flatMap((session) => {
      if (!session.day) return [];
      return session.exercises.map((ex) => ({
        id: `${program.id}-${session.day}-${ex.order}`,
        program_id: program.id,
        day: session.day,
        order: ex.order,
        name: ex.name,
        sets: ex.sets,
        reps_target: ex.repsTarget,
        rir: ex.rir,
        muscle_group: ex.muscleGroup,
        notes: ex.notes ?? null,
        progression: ex.progression ?? null,
      }));
    });

    if (exerciseRows.length === 0) {
      // No exercise had a derivable day → all sessions orphaned from schedule.
      // Roll back the programs row so the next attempt is a clean retry.
      console.error(
        "generate-plan: sessions had no day-binding via schedule.sessionId join"
      );
      await supabase.from("programs").delete().eq("id", program.id);
      return NextResponse.json(
        {
          error: "AI program sessions had no schedule binding",
          reason: "session_schedule_mismatch",
        },
        { status: 500 }
      );
    }

    {
      const { error: exErr } = await supabase
        .from("program_exercises")
        .insert(exerciseRows);
      if (exErr) {
        // Atomic failure: the program row without its exercises is a "ghost
        // program" — the UI hook (lib/queries/useProgram.ts) sees a real
        // program.id but zero exercises and historically fell back to
        // PROGRAM_V7, silently substituting v7 for the user's actual plan.
        // Roll back the programs row so the next attempt is a clean retry.
        // ON DELETE CASCADE handles any partial program_exercises rows for
        // free (per migration 0001_init.sql).
        console.error("program_exercises insert error:", exErr);
        await supabase.from("programs").delete().eq("id", program.id);
        return NextResponse.json(
          {
            error: "Failed to save program exercises",
            reason: "exercise_insert_failed",
            details: exErr.message ?? null,
          },
          { status: 500 }
        );
      }
    }

    // Persist plan-gen-time realistic_assessments row (NEW source). The
    // assess-time row stays in place untouched; this is an audit-trail
    // row that captures what the model emitted alongside the program.
    // recalibration_prompt='' (column NULLABLE in 0009; we explicitly write
    // empty-string to preserve "no recalibration ran").
    const ra = validated.data.realisticAssessment;
    const { error: raErr } = await supabase
      .from("realistic_assessments")
      .insert({
        user_id: user.id,
        achievable: ra.achievable,
        gap: ra.gap,
        flags: ra.flags ?? null,
        recommendation: ra.recommendation,
        recalibration_prompt: "",
        source: "generate-plan",
        program_id: program.id,
      });

    if (raErr) {
      // Atomic rollback: delete the programs row. ON DELETE CASCADE wipes
      // program_exercises and program_macros (if any). The
      // realistic_assessments row never persisted (insert failed), so no
      // orphan there. realistic_assessments.program_id is SET NULL on
      // program delete, but that's irrelevant here — the row didn't write.
      console.error("realistic_assessments insert error:", raErr);
      await supabase.from("programs").delete().eq("id", program.id);
      return NextResponse.json(
        {
          error: "Failed to save realistic assessment",
          reason: "assessment_insert_failed",
          details: raErr.message ?? null,
        },
        { status: 500 }
      );
    }

    // Persist macros (1:1 child of programs).
    const m = validated.data.macros;
    const { error: macErr } = await supabase.from("program_macros").insert({
      program_id: program.id,
      training_calories: m.trainingDay.calories,
      training_protein: m.trainingDay.protein,
      training_carbs: m.trainingDay.carbs,
      training_fat: m.trainingDay.fat,
      rest_calories: m.restDay.calories,
      rest_protein: m.restDay.protein,
      rest_carbs: m.restDay.carbs,
      rest_fat: m.restDay.fat,
      anchors: m.anchors,
    });

    if (macErr) {
      // Atomic rollback: deleting the programs row CASCADES to
      // program_exercises AND program_macros (if any partial row landed).
      // realistic_assessments.program_id SET NULL leaves that row in place
      // as an audit-trail orphan (intentional per architect spec — proves
      // the model emitted an assessment even on the failed attempt).
      console.error("program_macros insert error:", macErr);
      await supabase.from("programs").delete().eq("id", program.id);
      return NextResponse.json(
        {
          error: "Failed to save program macros",
          reason: "macros_insert_failed",
          details: macErr.message ?? null,
        },
        { status: 500 }
      );
    }

    // Create MC1 atomically before marking onboarding complete.
    // The program must NEVER reach step='complete' without an active mesocycle —
    // that decoupling is the bug that caused DORMANT-tracker orphans (2026-05-30).
    // ensure_active_mesocycle is idempotent (uq_meso_user_program_active partial
    // unique index + exception-when-unique_violation re-select), so accept-time
    // finalizeProgram (useGeneratedPlan.ts:200-220) becomes a verified no-op.
    {
      const { error: mesoErr } = await supabase.rpc("ensure_active_mesocycle", {
        p_program_id: program.id,
      });
      if (mesoErr) {
        // Roll back: no program without MC1. ON DELETE CASCADE wipes exercises,
        // macros. realistic_assessments.program_id SET NULL (audit-trail orphan,
        // intentional per existing rollback pattern in this route).
        console.error("ensure_active_mesocycle error:", mesoErr);
        await supabase.from("programs").delete().eq("id", program.id);
        return NextResponse.json(
          {
            error: "Failed to create active mesocycle",
            reason: "mc1_create_failed",
            details: mesoErr.message ?? null,
          },
          { status: 500 }
        );
      }
    }

    // Update onboarding_state
    await supabase
      .from("onboarding_state")
      .upsert({
        user_id: user.id,
        program_id: program.id,
        step: "complete",
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });

    // Record usage
    await recordUsage({
      userId: user.id,
      route: "generate-plan",
      inputTokens,
      outputTokens,
      costEstimate,
      modelUsed: MODEL,
    });

    return NextResponse.json({
      programId: program.id,
      program: validated.data.program,
      realisticAssessment: validated.data.realisticAssessment,
      macros: validated.data.macros,
    });
  } catch (err) {
    console.error("generate-plan error:", err);
    const message = err instanceof Error ? err.message : "Internal error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

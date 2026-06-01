import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSupabase } from "@/lib/supabase/server";
import { getAnthropic } from "@/lib/ai/client";
import { MODEL, MAX_TOKENS, estimateCost } from "@/lib/ai/config";
import { checkAndRecordLimit, recordUsage } from "@/lib/ai/rate-limit";
import { ASSESS_SYSTEM, buildAssessUserPrompt } from "@/lib/ai/prompts/assess";
import { RealisticAssessmentSchema } from "@/lib/ai/types";

const RATE_LIMIT = 5; // per 24h

// Defensive: strip a leading/trailing ```json fence if the model adds one,
// so JSON.parse doesn't choke on backticks. Ported from generate-plan (PR #20),
// which hit the identical "invalid JSON after retry" 502 from raw JSON.parse —
// the retry's "no markdown" instruction is not reliably honored by the model.
function extractJson(text: string): string {
  return text
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/i, "")
    .trim();
}

const BodySchema = z.object({
  currentAnalysisId: z.string().uuid(),
  goalAnalysisId: z.string().uuid(),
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
    const limit = await checkAndRecordLimit(user.id, "assess", RATE_LIMIT);
    if (!limit.ok) {
      return NextResponse.json(
        { error: `Rate limit exceeded. Max ${RATE_LIMIT} assessments per 24h.` },
        { status: 429 }
      );
    }

    // Validate body
    const raw = await request.json();
    const parsed = BodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Bad request", details: parsed.error.flatten() }, { status: 400 });
    }
    const { currentAnalysisId, goalAnalysisId } = parsed.data;

    // Fetch both analyses (RLS ensures they belong to this user)
    const [{ data: currentAnalysis }, { data: goalAnalysis }] = await Promise.all([
      supabase.from("physique_analyses").select("analysis").eq("id", currentAnalysisId).eq("user_id", user.id).single(),
      supabase.from("physique_analyses").select("analysis").eq("id", goalAnalysisId).eq("user_id", user.id).single(),
    ]);

    if (!currentAnalysis || !goalAnalysis) {
      return NextResponse.json({ error: "Analysis not found" }, { status: 404 });
    }

    // Fetch onboarding state for user inputs
    const { data: onboarding } = await supabase
      .from("onboarding_state")
      .select("basic_info, goals, constraints")
      .eq("user_id", user.id)
      .single();

    const userPrompt = buildAssessUserPrompt({
      currentAnalysis: currentAnalysis.analysis as object,
      goalAnalysis: goalAnalysis.analysis as object,
      userBasicInfo: (onboarding?.basic_info as object) ?? {},
      userGoals: (onboarding?.goals as object) ?? {},
      userConstraints: (onboarding?.constraints as object) ?? {},
    });

    // Call Anthropic
    const anthropic = getAnthropic();
    let response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: ASSESS_SYSTEM,
      messages: [{ role: "user", content: userPrompt }],
    });

    const rawText = response.content[0].type === "text" ? response.content[0].text : "";

    // Parse JSON with one retry
    let assessmentData: unknown;
    try {
      assessmentData = JSON.parse(extractJson(rawText));
    } catch {
      response = await anthropic.messages.create({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        system: ASSESS_SYSTEM + "\n\nIMPORTANT: Return ONLY the JSON object, no markdown, no prose.",
        messages: [{ role: "user", content: userPrompt }],
      });
      const retryText = response.content[0].type === "text" ? response.content[0].text : "";
      try {
        assessmentData = JSON.parse(extractJson(retryText));
      } catch {
        // Surface the receipt so a recurrence is diagnosable without a deploy:
        // stop_reason "max_tokens" => bump MAX_TOKENS (truncation); snippet shows
        // any fences/prose the stripper missed.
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

    // Zod validate
    const validated = RealisticAssessmentSchema.safeParse(assessmentData);
    if (!validated.success) {
      return NextResponse.json(
        { error: "AI response schema mismatch", details: validated.error.flatten() },
        { status: 400 }
      );
    }

    const inputTokens = response.usage.input_tokens;
    const outputTokens = response.usage.output_tokens;
    const costEstimate = estimateCost(MODEL, inputTokens, outputTokens);

    // Persist to realistic_assessments
    const { data: inserted, error: insertErr } = await supabase
      .from("realistic_assessments")
      .insert({
        user_id: user.id,
        current_analysis_id: currentAnalysisId,
        goal_analysis_id: goalAnalysisId,
        achievable: validated.data.achievable,
        gap: validated.data.gap,
        flags: validated.data.flags ?? null,
        recommendation: validated.data.recommendation,
        recalibration_prompt: validated.data.recalibrationPrompt,
      })
      .select("id")
      .single();

    if (insertErr || !inserted) {
      return NextResponse.json({ error: "Failed to save assessment" }, { status: 500 });
    }

    // Update onboarding_state with assessment_id
    await supabase
      .from("onboarding_state")
      .upsert({
        user_id: user.id,
        assessment_id: inserted.id,
        step: "review",
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });

    // Record usage
    await recordUsage({
      userId: user.id,
      route: "assess",
      inputTokens,
      outputTokens,
      costEstimate,
      modelUsed: MODEL,
    });

    return NextResponse.json({
      assessmentId: inserted.id,
      assessment: { ...validated.data, id: inserted.id },
    });
  } catch (err) {
    console.error("assess error:", err);
    const message = err instanceof Error ? err.message : "Internal error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

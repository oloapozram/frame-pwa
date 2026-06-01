import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSupabase } from "@/lib/supabase/server";
import { getAnthropic } from "@/lib/ai/client";
import { MODEL, MAX_TOKENS, estimateCost } from "@/lib/ai/config";
import { photoIdToBase64 } from "@/lib/ai/photo";
import { checkAndRecordLimit, recordUsage } from "@/lib/ai/rate-limit";
import { ANALYZE_CURRENT_SYSTEM, ANALYZE_CURRENT_USER } from "@/lib/ai/prompts/analyze-current";
import { ANALYZE_GOAL_SYSTEM, ANALYZE_GOAL_USER } from "@/lib/ai/prompts/analyze-goal";
import { PhysiqueAnalysisSchema, GoalPhysiqueAnalysisSchema } from "@/lib/ai/types";

const RATE_LIMIT = 3; // per 24h

// Defensive: strip a leading/trailing ```json fence if the model adds one, so
// JSON.parse doesn't choke on backticks. Ported from generate-plan (PR #20) /
// assess (PR #32) — same raw-JSON.parse 502 risk; multi-image inputs make the
// model likelier to wrap its output in prose/fences.
function extractJson(text: string): string {
  return text
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/i, "")
    .trim();
}

const BodySchema = z.object({
  photoIds: z.array(z.string().uuid()).min(1).max(3),
  type: z.enum(["current", "goal"]),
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
    const limit = await checkAndRecordLimit(user.id, "analyze-photo", RATE_LIMIT);
    if (!limit.ok) {
      return NextResponse.json(
        { error: `Rate limit exceeded. Max ${RATE_LIMIT} analyses per 24h. Current: ${limit.count}` },
        { status: 429 }
      );
    }

    // Validate body
    const raw = await request.json();
    const parsed = BodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Bad request", details: parsed.error.flatten() }, { status: 400 });
    }
    const { photoIds, type } = parsed.data;

    // Fetch all photos as base64 (multiple = additional angles, one analysis)
    const photos = await Promise.all(photoIds.map((id) => photoIdToBase64(id)));
    const imageBlocks = photos.map((p) => ({
      type: "image" as const,
      source: { type: "base64" as const, media_type: p.mediaType, data: p.base64 },
    }));

    // Call Anthropic
    const anthropic = getAnthropic();
    const systemPrompt = type === "current" ? ANALYZE_CURRENT_SYSTEM : ANALYZE_GOAL_SYSTEM;
    const userPrompt = type === "current" ? ANALYZE_CURRENT_USER : ANALYZE_GOAL_USER;

    let response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: systemPrompt,
      messages: [
        {
          role: "user",
          content: [
            ...imageBlocks,
            { type: "text", text: userPrompt },
          ],
        },
      ],
    });

    const rawText = response.content[0].type === "text" ? response.content[0].text : "";

    // Parse JSON with one retry on failure
    let analysisData: unknown;
    try {
      analysisData = JSON.parse(extractJson(rawText));
    } catch {
      // Retry once
      response = await anthropic.messages.create({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        system: systemPrompt + "\n\nIMPORTANT: Return ONLY the JSON object, no markdown, no prose.",
        messages: [
          {
            role: "user",
            content: [
              ...imageBlocks,
              { type: "text", text: userPrompt },
            ],
          },
        ],
      });
      const retryText = response.content[0].type === "text" ? response.content[0].text : "";
      try {
        analysisData = JSON.parse(extractJson(retryText));
      } catch {
        // Surface the receipt so a recurrence self-diagnoses without a deploy:
        // stop_reason "max_tokens" => truncation; snippet => residual fences/prose.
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
    const schema = type === "current" ? PhysiqueAnalysisSchema : GoalPhysiqueAnalysisSchema;
    const validated = schema.safeParse(analysisData);
    if (!validated.success) {
      return NextResponse.json(
        { error: "AI response schema mismatch", details: validated.error.flatten() },
        { status: 400 }
      );
    }

    // Calculate cost
    const inputTokens = response.usage.input_tokens;
    const outputTokens = response.usage.output_tokens;
    const costEstimate = estimateCost(MODEL, inputTokens, outputTokens);

    // Persist to physique_analyses
    const { data: inserted, error: insertErr } = await supabase
      .from("physique_analyses")
      .insert({
        user_id: user.id,
        photo_id: photoIds[0],
        type,
        analysis: validated.data,
        model_used: MODEL,
        cost_estimate: costEstimate,
      })
      .select("id")
      .single();

    if (insertErr || !inserted) {
      return NextResponse.json({ error: "Failed to save analysis" }, { status: 500 });
    }

    // Record usage
    await recordUsage({
      userId: user.id,
      route: "analyze-photo",
      inputTokens,
      outputTokens,
      costEstimate,
      modelUsed: MODEL,
    });

    return NextResponse.json({ analysisId: inserted.id, analysis: validated.data });
  } catch (err) {
    console.error("analyze-photo error:", err);
    const message = err instanceof Error ? err.message : "Internal error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

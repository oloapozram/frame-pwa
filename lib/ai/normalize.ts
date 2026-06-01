// Pre-Zod normalization for AI-generated program payloads.
//
// Why this exists (not part of the Zod schema):
// `lib/ai/types.ts` is intentionally STRICT on structural identifiers per
// `feedback_ai_schema_tolerance_policy.md` — `day` stays bare `z.string()`.
// We do NOT default unknown days to "mon" or null them out, because either
// silently substitutes structure and reintroduces the ghost-program failure
// mode (program row written, exercises rejected by the `day in
// ('mon','tue','thu','fri')` CHECK constraint, UI falls back to PROGRAM_V7).
//
// What this DOES: walks the raw AI JSON and rewrites common day phrasings
// ("Monday", "Mon", "MON", "tuesday", session-prefixed forms like
// "upper-a-mon") to the canonical 3-char lowercase code the DB expects.
//
// What this DOES NOT do: invent a day. Unknown values pass through unchanged
// so the schema accepts them as strings, the insert hits the CHECK constraint,
// and the route's hard-fail path surfaces the error atomically.

const DAY_MAP: Record<string, "mon" | "tue" | "thu" | "fri"> = {
  mon: "mon",
  monday: "mon",
  tue: "tue",
  tues: "tue",
  tuesday: "tue",
  thu: "thu",
  thur: "thu",
  thurs: "thu",
  thursday: "thu",
  fri: "fri",
  friday: "fri",
};

/**
 * Normalize a single `day` value to the canonical 3-char lowercase code, or
 * return the input unchanged when no known day suffix is found.
 *
 * Examples:
 *   normalizeDay("Monday")       -> "mon"
 *   normalizeDay("MON")          -> "mon"
 *   normalizeDay("upper-a-mon")  -> "mon"   (strips session prefix)
 *   normalizeDay("Tues")         -> "tue"
 *   normalizeDay("wed")          -> "wed"   (pass-through; CHECK rejects)
 *   normalizeDay("")             -> ""
 *   normalizeDay(null)           -> "null"  (String(null), still rejected)
 */
export function normalizeDay(s: unknown): string {
  if (typeof s !== "string") return String(s);
  // Match a day phrasing at the END of the string so session-prefixed forms
  // like "upper-a-monday" or "lower-b-fri" collapse to the canonical code.
  const m = s
    .toLowerCase()
    .match(
      /(monday|tuesday|wednesday|thursday|tues|thur|thurs|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun)$/
    );
  if (!m) return s;
  return DAY_MAP[m[1]] ?? s;
}

/**
 * Walk a parsed AI plan response and rewrite every `day` field in place.
 * Mutates and returns the same object — we own this parsed JSON between
 * `JSON.parse` and the schema `.parse`, so mutation is safe.
 *
 * Touches (legacy / no-wrapper shape):
 *   - raw.schedule[].day
 *   - raw.sessions[].day
 *
 * Touches (v2 wrapper shape, detected by presence of `raw.program`):
 *   - raw.program.schedule[].day
 *   - raw.program.sessions[].day
 *
 * Either or both arrays may be absent on a malformed response; we simply
 * skip what isn't there and let the schema fail downstream.
 *
 * NOTE on shape: this function accepts EITHER the AI's raw plan payload
 * directly (top-level `name`, `splitType`, `schedule`, `sessions` —
 * matching `GeneratedProgramSchema`), OR the new v2 wrapper that nests the
 * program under `program` (matching `GeneratedPlanResponseSchema`). It
 * does NOT need to know which the caller will parse it as.
 */
export function normalizeGeneratedPlanResponse(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const root = raw as Record<string, unknown>;

  // v2 wrapper: `raw.program` is the inner program. Recurse there. The
  // shape detection is deliberately permissive — if `program` is present
  // and object-shaped, treat as v2 (whether or not realisticAssessment/
  // macros/periodization are also present; those don't need normalizing).
  const target =
    root.program && typeof root.program === "object"
      ? (root.program as Record<string, unknown>)
      : root;

  if (Array.isArray(target.schedule)) {
    for (const slot of target.schedule as Array<Record<string, unknown>>) {
      if (slot && typeof slot.day === "string") {
        slot.day = normalizeDay(slot.day);
      }
    }
  }

  if (Array.isArray(target.sessions)) {
    for (const session of target.sessions as Array<Record<string, unknown>>) {
      if (session && typeof session.day === "string") {
        session.day = normalizeDay(session.day);
      }
    }
  }

  return raw;
}

/**
 * True when a schema-valid program has zero exercises across every session.
 * Used by `app/api/ai/generate-plan/route.ts` to hard-fail (500 + atomic
 * rollback) before persisting a ghost program. Schema stays strict per
 * `feedback_ai_schema_tolerance_policy.md` — the `exercises` array is NOT
 * `.min(1)` at the Zod level; rejection happens here, at the route layer.
 *
 * Accepts the validated program (post-Zod) shape, but is defensive about
 * missing/malformed fields so it can also be called on partially-typed
 * inputs in tests.
 */
export function isEmptyProgram(program: {
  sessions?: Array<Record<string, unknown>>;
}): boolean {
  const sessions = program.sessions ?? [];
  if (sessions.length === 0) return true;
  return sessions.every((s) => {
    const exercises = s?.exercises;
    return !Array.isArray(exercises) || exercises.length === 0;
  });
}

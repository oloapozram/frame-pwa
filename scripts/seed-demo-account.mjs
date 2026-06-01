/**
 * seed-demo-account.mjs
 *
 * Seeds a complete demo account (program + assessment + onboarding state) for a
 * synthetic user so you can explore a fully-populated app without going through
 * the AI onboarding flow. Uses the SUPABASE_SERVICE_ROLE_KEY, which bypasses RLS.
 *
 * Usage:
 *   node scripts/seed-demo-account.mjs                     # default email below
 *   node scripts/seed-demo-account.mjs --email=you@example.com
 *
 * Requires in .env.local:
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *
 * The target email must already exist in auth.users (sign in via /login once).
 * Idempotent: deactivates any prior active program for the user, inserts a
 * fresh one, inserts assessment, upserts onboarding_state (user_id is unique).
 */

import { readFileSync } from "fs";
import { createClient } from "@supabase/supabase-js";

if (typeof globalThis.WebSocket === "undefined") {
  globalThis.WebSocket = class NoOpWebSocket {};
}

function loadEnv() {
  try {
    const raw = readFileSync(".env.local", "utf-8");
    return Object.fromEntries(
      raw
        .split("\n")
        .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
        .map((l) => {
          const [k, ...v] = l.split("=");
          return [k.trim(), v.join("=").trim()];
        })
    );
  } catch {
    return {};
  }
}

const DEFAULT_EMAIL = "alex@example.com";

const PROGRAM_EXERCISES = [
  // MON · Upper · Press lean
  { day: "mon", order: 1, name: "Unilateral Smith Bench · 15°", sets: 4, reps_target: "6-10/side", rir: "0-1", muscle_group: "chest", notes: "Work to weaker side rep count first" },
  { day: "mon", order: 2, name: "Wide-Grip Lat Pulldown", sets: 4, reps_target: "6-10", rir: "0-1", muscle_group: "back", notes: "Width emphasis" },
  { day: "mon", order: 3, name: "Incline Chest Press Machine", sets: 3, reps_target: "8-10", rir: "0-1", muscle_group: "chest", notes: null },
  { day: "mon", order: 4, name: "Chest-Supported Row", sets: 3, reps_target: "8-12", rir: "0", muscle_group: "back", notes: null },
  { day: "mon", order: 5, name: "Cable Lateral Raise", sets: 3, reps_target: "12-20", rir: "0-1", muscle_group: "shoulders-side", notes: null },
  { day: "mon", order: 6, name: "Face Pull", sets: 3, reps_target: "15-20", rir: "0", muscle_group: "shoulders-rear", notes: null },
  { day: "mon", order: 7, name: "Incline DB Curl", sets: 3, reps_target: "8-12", rir: "0", muscle_group: "biceps", notes: null },
  { day: "mon", order: 8, name: "Cable Triceps Pushdown", sets: 3, reps_target: "10-15", rir: "0", muscle_group: "triceps", notes: null },
  // TUE · Lower · Quad
  { day: "tue", order: 1, name: "Pendulum Squat", sets: 5, reps_target: "4-6", rir: "1-2", muscle_group: "quads", notes: "Heavy compound · arc-based · deep ROM" },
  { day: "tue", order: 2, name: "Leg Press", sets: 4, reps_target: "8-12", rir: "0-1", muscle_group: "quads", notes: null },
  { day: "tue", order: 3, name: "Cable RDL", sets: 3, reps_target: "6-8", rir: "1-2", muscle_group: "hamstrings", notes: "Straight bar, low pulley · hip hinge" },
  { day: "tue", order: 4, name: "Leg Extension", sets: 3, reps_target: "12-15", rir: "0", muscle_group: "quads", notes: null },
  { day: "tue", order: 5, name: "Standing Calf Raise", sets: 4, reps_target: "6-10", rir: "0", muscle_group: "calves", notes: null },
  // THU · Upper · Pull lean
  { day: "thu", order: 1, name: "Incline Machine · 30°", sets: 4, reps_target: "8-12", rir: "0-1", muscle_group: "chest", notes: null },
  { day: "thu", order: 2, name: "T-bar / Chest-Supported Row", sets: 4, reps_target: "8-12", rir: "0-1", muscle_group: "back", notes: null },
  { day: "thu", order: 3, name: "Cable Pullover", sets: 3, reps_target: "10-15", rir: "0", muscle_group: "back", notes: "Lat width isolation" },
  { day: "thu", order: 4, name: "Rope Hammer Curl", sets: 3, reps_target: "10-12", rir: "0", muscle_group: "biceps", notes: "Brachialis emphasis" },
  { day: "thu", order: 5, name: "Cable Lateral Raise", sets: 3, reps_target: "15-20", rir: "0-1", muscle_group: "shoulders-side", notes: null },
  { day: "thu", order: 6, name: "Dip Machine · forward lean", sets: 3, reps_target: "8-12", rir: "0-1", muscle_group: "chest", notes: "Chest emphasis, not triceps" },
  { day: "thu", order: 7, name: "Rear Delt Fly", sets: 3, reps_target: "12-15", rir: "0", muscle_group: "shoulders-rear", notes: null },
  { day: "thu", order: 8, name: "EZ Skullcrusher", sets: 3, reps_target: "10-12", rir: "0", muscle_group: "triceps", notes: null },
  { day: "thu", order: 9, name: "Preacher / EZ Curl", sets: 3, reps_target: "8-12", rir: "0", muscle_group: "biceps", notes: null },
  // FRI · Lower · Posterior
  { day: "fri", order: 1, name: "Trap Deadlift Machine", sets: 4, reps_target: "6-8", rir: "1", muscle_group: "posterior-chain", notes: "Heavy compound · neutral grip" },
  { day: "fri", order: 2, name: "Hack Squat", sets: 3, reps_target: "8-12", rir: "0-1", muscle_group: "quads", notes: null },
  { day: "fri", order: 3, name: "Standing Hip Thrust Machine", sets: 4, reps_target: "6-10", rir: "0-1", muscle_group: "glutes", notes: null },
  { day: "fri", order: 4, name: "Donkey Kick Machine", sets: 3, reps_target: "10-15/side", rir: "0", muscle_group: "glutes", notes: null },
  { day: "fri", order: 5, name: "Lying / Seated Leg Curl", sets: 4, reps_target: "10-12", rir: "0", muscle_group: "hamstrings", notes: null },
  { day: "fri", order: 6, name: "Seated Calf Raise", sets: 4, reps_target: "12-15", rir: "0", muscle_group: "calves", notes: null },
  { day: "fri", order: 7, name: "Hanging Leg Raise", sets: 3, reps_target: "10-15", rir: "—", muscle_group: "core", notes: null },
];

async function main() {
  const env = { ...loadEnv(), ...process.env };
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url) throw new Error("NEXT_PUBLIC_SUPABASE_URL missing in .env.local");
  if (!serviceKey) throw new Error("SUPABASE_SERVICE_ROLE_KEY missing in .env.local");

  const emailArg = process.argv.find((a) => a.startsWith("--email="));
  const email = emailArg ? emailArg.split("=")[1] : DEFAULT_EMAIL;

  const sb = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. lookup user_id via admin
  let user = null;
  let page = 1;
  while (!user) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    user = (data?.users || []).find((u) => u.email === email);
    if (user) break;
    if (!data?.users || data.users.length < 200) break;
    page++;
  }
  if (!user) throw new Error(`User ${email} not found in auth.users. Sign in via /login first.`);
  console.log(`✓ user_id = ${user.id} (${email})`);

  // 2. deactivate prior active programs
  const { error: deactErr } = await sb
    .from("programs")
    .update({ active: false })
    .eq("user_id", user.id)
    .eq("active", true);
  if (deactErr) throw deactErr;
  console.log(`✓ deactivated prior active programs`);

  // 3. insert new program
  const { data: prog, error: progErr } = await sb
    .from("programs")
    .insert({
      user_id: user.id,
      name: "4-Day Upper/Lower",
      version: 7,
      active: true,
      split_type: "4-day-UL",
      schedule: [
        { day: "mon", sessionId: "mon-upper-press" },
        { day: "tue", sessionId: "tue-lower-quad" },
        { day: "thu", sessionId: "thu-upper-pull" },
        { day: "fri", sessionId: "fri-lower-posterior" },
      ],
      source: "seed",
    })
    .select()
    .single();
  if (progErr) throw progErr;
  console.log(`✓ program created: ${prog.id}`);

  // 4. insert 29 program_exercises
  const exerciseRows = PROGRAM_EXERCISES.map((e) => ({
    id: `${prog.id}-${e.day}-${e.order}`,
    program_id: prog.id,
    day: e.day,
    order: e.order,
    name: e.name,
    sets: e.sets,
    reps_target: e.reps_target,
    rir: e.rir,
    muscle_group: e.muscle_group,
    notes: e.notes,
  }));
  const { error: exErr } = await sb.from("program_exercises").insert(exerciseRows);
  if (exErr) throw exErr;
  console.log(`✓ inserted ${exerciseRows.length} program_exercises`);

  // 5. insert realistic_assessment
  const { data: assess, error: assessErr } = await sb
    .from("realistic_assessments")
    .insert({
      user_id: user.id,
      current_analysis_id: null,
      goal_analysis_id: null,
      achievable: {
        weight: 82,
        bodyFat: 14,
        description:
          "Muscular male, ~5'10\", ~82 kg, capped side delts, defined arms, visible upper abs at conditioned body fat, balanced quad and upper development. A strong, athletic look reachable with consistent training over 12-18 months.",
      },
      gap: {
        weightDelta: -8,
        fatDelta: -6,
        leanMassDelta: 2,
        estimatedMonths: 14,
      },
      flags: {
        timeline:
          "14-month realistic version preferred over an aggressive short-term chase. Slow recomp at a modest deficit preserves muscle while fat comes off.",
        coherence:
          "Lean base + wider upper resolves via V-taper geometry (smaller waist makes upper look wider) rather than added mass — compatible with the shoulder constraint.",
      },
      recommendation:
        "Lean recomp at a modest deficit — lose ~8 kg of fat while slowly adding muscle over 12-18 months. Width comes from V-taper geometry (smaller waist + lat and side-delt development) rather than added upper mass given the shoulder constraint. Keep recovery high (sleep, protein) and push to the higher end of each muscle group's volume target by mid-mesocycle.",
      recalibration_prompt:
        "Accept the 82 kg / 14% BF endpoint + V-taper width strategy over chasing extreme leanness. Prioritize the shoulder rehab and a single primary goal before adding volume.",
      accepted: true,
    })
    .select()
    .single();
  if (assessErr) throw assessErr;
  console.log(`✓ assessment created: ${assess.id}`);

  // 6. upsert onboarding_state
  const { error: onbErr } = await sb.from("onboarding_state").upsert(
    {
      user_id: user.id,
      step: "complete",
      basic_info: {
        name: "Alex Rivera",
        sex: "male",
        heightCm: 178,
        currentWeightKg: 90,
        age: 32,
        experience: "intermediate",
      },
      goals: {
        primary: "lean-recomp",
        targetWeightKg: 82,
        timelineMonths: 14,
        vision:
          "Lose 8 kg of fat and build visible muscle. Lean, athletic look with a V-taper from a smaller waist — width comes from lat development + side delts + lean waist, not added upper mass.",
      },
      constraints: {
        injuries: ["shoulder issue"],
        movementRestrictions: ["no-ohp"],
        sportCommitments: [{ name: "5-a-side football", daysPerWeek: 1, days: ["sat"] }],
        weightHistory: { significant: false, details: "" },
        medications: "creatine 5g/day",
        equipmentCategory: "full-gym",
        equipmentDetails:
          "barbell, dumbbells, cable stack, leg press, hack squat, lat pulldown",
      },
      photos: null,
      assessment_id: assess.id,
      program_id: prog.id,
      disclaimer_accepted_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );
  if (onbErr) throw onbErr;
  console.log(`✓ onboarding_state upserted`);

  console.log(`\nSeed complete for ${email}`);
  console.log(`  program_id    = ${prog.id}`);
  console.log(`  assessment_id = ${assess.id}`);
}

main().catch((e) => {
  console.error("SEED FAILED:", e.message || e);
  if (e?.details) console.error("  details:", e.details);
  if (e?.hint) console.error("  hint:", e.hint);
  process.exit(1);
});

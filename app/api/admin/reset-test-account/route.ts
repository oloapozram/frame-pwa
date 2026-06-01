import { NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";

const TEST_EMAIL = "test@frame.local";

const TEST_BASIC_INFO = {
  name: "Alex Rivera",
  sex: "male",
  heightCm: 178,
  currentWeightKg: 90,
  age: 32,
  experience: "intermediate",
};

const TEST_GOALS = {
  primary: "lean-recomp",
  targetWeightKg: 82,
  vision: "Lose 8 kg of fat and build visible muscle over the next year",
};

const TEST_CONSTRAINTS = {
  injuries: [],
  movementRestrictions: ["no overhead press"],
  sportCommitments: [
    {
      name: "5-a-side football",
      daysPerWeek: 1,
      days: ["Saturday"],
    },
  ],
  weightHistory: {
    significant: false,
    details: "",
  },
  medications: "creatine 5g/day",
  equipmentCategory: "full-gym",
  equipmentDetails:
    "barbell, dumbbells, cable stack, leg press, hack squat, lat pulldown",
};

export async function POST() {
  const supabase = await getServerSupabase();
  if (!supabase) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  // Auth check — must be test account
  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();

  if (authErr || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (user.email !== TEST_EMAIL) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const userId = user.id;
  const wiped: Record<string, number> = {};

  // ── Delete in FK-safe order ───────────────────────────────────────────────

  // set_logs (references program_exercises)
  const { count: setLogsCount } = await supabase
    .from("set_logs")
    .delete({ count: "exact" })
    .eq("user_id", userId);
  wiped.set_logs = setLogsCount ?? 0;

  // protein_entries
  const { count: proteinCount } = await supabase
    .from("protein_entries")
    .delete({ count: "exact" })
    .eq("user_id", userId);
  wiped.protein_entries = proteinCount ?? 0;

  // weight_entries
  const { count: weightCount } = await supabase
    .from("weight_entries")
    .delete({ count: "exact" })
    .eq("user_id", userId);
  wiped.weight_entries = weightCount ?? 0;

  // photo_entries
  const { count: photoCount } = await supabase
    .from("photo_entries")
    .delete({ count: "exact" })
    .eq("user_id", userId);
  wiped.photo_entries = photoCount ?? 0;

  // realistic_assessments
  const { count: assessCount } = await supabase
    .from("realistic_assessments")
    .delete({ count: "exact" })
    .eq("user_id", userId);
  wiped.realistic_assessments = assessCount ?? 0;

  // physique_analyses
  const { count: physiqueCount } = await supabase
    .from("physique_analyses")
    .delete({ count: "exact" })
    .eq("user_id", userId);
  wiped.physique_analyses = physiqueCount ?? 0;

  // onboarding_state
  const { count: onboardingCount } = await supabase
    .from("onboarding_state")
    .delete({ count: "exact" })
    .eq("user_id", userId);
  wiped.onboarding_state = onboardingCount ?? 0;

  // program_exercises (via programs owned by user)
  // Get program ids first
  const { data: programs } = await supabase
    .from("programs")
    .select("id")
    .eq("user_id", userId);

  const programIds = (programs ?? []).map((p) => p.id);

  let programExercisesCount = 0;
  if (programIds.length > 0) {
    const { count } = await supabase
      .from("program_exercises")
      .delete({ count: "exact" })
      .in("program_id", programIds);
    programExercisesCount = count ?? 0;
  }
  wiped.program_exercises = programExercisesCount;

  // programs
  const { count: programsCount } = await supabase
    .from("programs")
    .delete({ count: "exact" })
    .eq("user_id", userId);
  wiped.programs = programsCount ?? 0;

  // user_settings
  const { count: settingsCount } = await supabase
    .from("user_settings")
    .delete({ count: "exact" })
    .eq("user_id", userId);
  wiped.user_settings = settingsCount ?? 0;

  // ── Re-seed onboarding_state ─────────────────────────────────────────────

  const { error: seedErr } = await supabase.from("onboarding_state").upsert(
    {
      user_id: userId,
      step: "basic",
      basic_info: TEST_BASIC_INFO,
      goals: TEST_GOALS,
      constraints: TEST_CONSTRAINTS,
      photos: null,
      assessment_id: null,
      program_id: null,
      disclaimer_accepted_at: null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );

  if (seedErr) {
    return NextResponse.json(
      { error: "Wipe succeeded but re-seed failed", detail: seedErr.message },
      { status: 500 }
    );
  }

  const totalWiped = Object.values(wiped).reduce((a, b) => a + b, 0);

  return NextResponse.json({
    success: true,
    wiped: totalWiped,
    breakdown: wiped,
    seeded: true,
  });
}

import { describe, it, expect, vi, beforeEach } from "vitest";

// Stub the supabase browser client BEFORE importing fetchActiveProgram so the
// import-time `getBrowserSupabase` reference picks up the mock. The mock
// returns a thin chainable shim shaped like the supabase-js query builder
// for the calls fetchActiveProgram actually makes (auth.getUser → from →
// select → eq/order/limit/maybeSingle, then a second from → select → eq →
// order). Each test resets the shim to a specific scenario.

type AuthResp = { data: { user: { id: string } | null } };
type ProgramRow = { id: string; name: string } | null;
type ProgramResp = { data: ProgramRow; error: { code: string; message: string } | null };
type ExercisesResp = {
  data: Array<{
    id: string;
    day: string;
    order: number;
    name: string;
    sets: number;
    reps_target: string;
    rir: number;
    muscle_group: string;
    notes: string | null;
  }> | null;
  error: { code: string; message: string } | null;
};

let authResp: AuthResp;
let programResp: ProgramResp;
let exercisesResp: ExercisesResp;

function programsBuilder() {
  return {
    select: () => ({
      eq: () => ({
        eq: () => ({
          order: () => ({
            limit: () => ({
              maybeSingle: async () => programResp,
            }),
          }),
        }),
      }),
    }),
  };
}

function exercisesBuilder() {
  return {
    select: () => ({
      eq: () => ({
        order: async () => exercisesResp,
      }),
    }),
  };
}

vi.mock("@/lib/supabase/client", () => ({
  getBrowserSupabase: () => ({
    auth: { getUser: async () => authResp },
    from: (table: string) =>
      table === "programs" ? programsBuilder() : exercisesBuilder(),
  }),
}));

vi.mock("@/lib/placeholder", () => ({ IS_PLACEHOLDER: false }));

import { fetchActiveProgram } from "@/lib/queries/useProgram";

describe("fetchActiveProgram fallback narrowing", () => {
  beforeEach(() => {
    // Default: logged-in user with a real program row.
    authResp = { data: { user: { id: "u1" } } };
    programResp = {
      data: { id: "p1", name: "AI Plan" },
      error: null,
    };
    exercisesResp = { data: [], error: null };
  });

  it("surfaces source: 'error' when the exercises fetch fails for a real program", async () => {
    // Real auth + real program row + transient PostgREST failure on the
    // exercises fetch. Previously this returned staticProgram() (PROGRAM_V7),
    // which made a failure look identical to demo mode. Now it must surface
    // as a typed error so the training/cycle UI can render its retry panel.
    exercisesResp = {
      data: null,
      error: { code: "PGRST301", message: "JWT expired" },
    };

    const result = await fetchActiveProgram();
    expect(result.source).toBe("error");
    expect(result.source).not.toBe("static");
    expect(result.id).toBe("p1");
    expect(result.exercises).toEqual([]);
    expect(result.error).toBe("no_exercises");
  });

  it("still returns source: 'static' when no auth user (demo mode preserved)", async () => {
    authResp = { data: { user: null } };
    // Even if downstream calls would error, we never reach them — demo
    // mode short-circuits at the auth check.
    exercisesResp = {
      data: null,
      error: { code: "PGRST301", message: "should not be reached" },
    };

    const result = await fetchActiveProgram();
    expect(result.source).toBe("static");
    expect(result.id).toBeNull();
  });

  it("returns source: 'static' when no active program row exists (demo preserved)", async () => {
    // Authenticated, but no program row yet — pre-onboarding state. This
    // legitimately IS demo mode, so PROGRAM_V7 is the right fallback.
    programResp = { data: null, error: null };

    const result = await fetchActiveProgram();
    expect(result.source).toBe("static");
    expect(result.id).toBeNull();
  });

  it("returns source: 'error' for the ghost-program case (empty exercises array)", async () => {
    // Real program row, exercises fetch succeeded but came back empty —
    // the original ghost-program failure mode that PR #24 first addressed.
    // Still must be source: 'error', not 'static'.
    exercisesResp = { data: [], error: null };

    const result = await fetchActiveProgram();
    expect(result.source).toBe("error");
    expect(result.id).toBe("p1");
    expect(result.error).toBe("no_exercises");
  });
});

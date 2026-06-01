import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Tests for the three-layer "no orphan program" invariant:
//   Layer 1: generate-plan route calls rpc('ensure_active_mesocycle') after exercises insert.
//            (Integration-tested on deploy; route is a Next.js server handler — not importable here.)
//   Layer 2: finalizeProgram (useGeneratedPlan.ts:201-220) — unchanged; compile-checked.
//   Layer 3: fetchActiveProgram calls rpc('ensure_active_mesocycle') for db-source programs.
//
// Pattern mirrors useProgram-fetch-error.test.ts — module-level mock variables
// updated per-test so the supabase mock object returned by getBrowserSupabase()
// is shared across the import and the test assertions.

type AuthResp = { data: { user: { id: string } | null } };
type ProgramRow = { id: string; name: string } | null;
type ProgramResp = { data: ProgramRow; error: { code: string; message: string } | null };
type ExercisesResp = {
  data: Array<{
    id: string; day: string; order: number; name: string; sets: number;
    reps_target: string; rir: number; muscle_group: string;
    notes: string | null; progression: unknown;
  }> | null;
  error: { code: string; message: string } | null;
};

let authResp: AuthResp;
let programResp: ProgramResp;
let exercisesResp: ExercisesResp;
// rpcCalls tracks all calls to supabase.rpc() so assertions don't depend on spies.
const rpcCalls: Array<{ fn: string; args: unknown }> = [];
let rpcResult: { data: string | null; error: { message: string } | null };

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
    rpc: async (fn: string, args: unknown) => {
      rpcCalls.push({ fn, args });
      return rpcResult;
    },
  }),
}));

vi.mock("@/lib/placeholder", () => ({ IS_PLACEHOLDER: false }));

import { fetchActiveProgram } from "@/lib/queries/useProgram";

describe("fetchActiveProgram — Layer 3 MC1 recovery", () => {
  beforeEach(() => {
    authResp = { data: { user: { id: "u1" } } };
    programResp = { data: { id: "p1", name: "AI Plan" }, error: null };
    exercisesResp = {
      data: [{
        id: "p1-mon-1", day: "mon", order: 1, name: "Bench Press",
        sets: 4, reps_target: "6-8", rir: 2, muscle_group: "chest",
        notes: null, progression: null,
      }],
      error: null,
    };
    rpcResult = { data: "mc-uuid-1", error: null };
    rpcCalls.length = 0;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("calls ensure_active_mesocycle RPC for a db-source program with exercises", async () => {
    const result = await fetchActiveProgram();

    expect(result.source).toBe("db");
    expect(result.id).toBe("p1");
    expect(result.exercises.length).toBe(1);

    // The RPC call is fire-and-forget (void); flush the microtask queue.
    await new Promise((r) => setTimeout(r, 0));
    expect(rpcCalls.length).toBe(1);
    expect(rpcCalls[0]).toEqual({
      fn: "ensure_active_mesocycle",
      args: { p_program_id: "p1" },
    });
  });

  it("does NOT call ensure_active_mesocycle for source: static (no auth user)", async () => {
    authResp = { data: { user: null } };

    const result = await fetchActiveProgram();

    expect(result.source).toBe("static");
    await new Promise((r) => setTimeout(r, 0));
    expect(rpcCalls.length).toBe(0);
  });

  it("does NOT call ensure_active_mesocycle for source: error (zero exercises)", async () => {
    exercisesResp = { data: [], error: null };

    const result = await fetchActiveProgram();

    expect(result.source).toBe("error");
    await new Promise((r) => setTimeout(r, 0));
    expect(rpcCalls.length).toBe(0);
  });

  it("RPC failure is non-fatal — program still loads successfully", async () => {
    rpcResult = { data: null, error: { message: "connection timeout" } };
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const result = await fetchActiveProgram();

    // Program load must succeed even when RPC fails
    expect(result.source).toBe("db");
    expect(result.exercises.length).toBe(1);

    await new Promise((r) => setTimeout(r, 0));
    // RPC was still called
    expect(rpcCalls.length).toBe(1);
    // Error was logged
    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining("ensure_active_mesocycle failed"),
      "connection timeout"
    );
  });
});

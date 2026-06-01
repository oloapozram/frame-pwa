import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Tests for R2: callGeneratePlan timeout + fetchActiveProgramForUser recovery.
// Pattern mirrors start-next-mesocycle.test.ts — test data-layer contracts,
// not the page render (no jsdom for .test.ts).
//
// callGeneratePlan: AbortController fires GeneratePlanTimeoutError on GENERATE_PLAN_TIMEOUT_MS.
// fetchActiveProgramForUser: returns RecoveredProgram when active program + exercises exist,
//   null when no program, null when exercises empty (ghost program).

vi.mock("@/lib/placeholder", () => ({ IS_PLACEHOLDER: false }));

// Mock supabase for fetchActiveProgramForUser
type ProgramRow = { id: string; name: string } | null;
type ProgramResp = { data: ProgramRow; error: { message: string } | null };
type ExerciseRow = { id: string };
type ExercisesResp = { data: ExerciseRow[] | null; error: { message: string } | null };

let sbProgramResp: ProgramResp;
let sbExercisesResp: ExercisesResp;

function programsBuilder() {
  return {
    select: () => ({
      eq: () => ({
        order: () => ({
          limit: () => ({
            maybeSingle: async () => sbProgramResp,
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
        limit: async () => sbExercisesResp,
      }),
    }),
  };
}

vi.mock("@/lib/supabase/client", () => ({
  getBrowserSupabase: () => ({
    from: (table: string) =>
      table === "programs" ? programsBuilder() : exercisesBuilder(),
  }),
}));

import {
  callGeneratePlan,
  fetchActiveProgramForUser,
  GeneratePlanTimeoutError,
} from "@/lib/queries/useGeneratedPlan";

describe("callGeneratePlan timeout", () => {
  let originalFetch: typeof fetch;

  beforeEach(() => {
    originalFetch = global.fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("throws GeneratePlanTimeoutError when AbortController fires", async () => {
    // Simulate fetch hanging indefinitely until abort
    global.fetch = ((_input: RequestInfo | URL, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const err = new DOMException("The operation was aborted.", "AbortError");
          reject(err);
        });
      });
    }) as unknown as typeof fetch;

    // Patch the timeout to fire immediately so the test doesn't wait 210s
    // We do this by overriding AbortController: abort after 0ms
    const OrigAbortController = AbortController;
    const MockAbortController = class extends OrigAbortController {
      constructor() {
        super();
        // Abort synchronously on the next tick
        Promise.resolve().then(() => this.abort());
      }
    };
    vi.stubGlobal("AbortController", MockAbortController);

    await expect(callGeneratePlan("test-assessment-id")).rejects.toThrow(
      GeneratePlanTimeoutError
    );
    // Also verify isTimeout flag
    await expect(callGeneratePlan("test-assessment-id")).rejects.toMatchObject({
      isTimeout: true,
    });
  });

  it("module exports GeneratePlanTimeoutError as a named export", async () => {
    const mod = await import("@/lib/queries/useGeneratedPlan");
    expect(typeof mod.GeneratePlanTimeoutError).toBe("function");
    const err = new mod.GeneratePlanTimeoutError();
    expect(err.isTimeout).toBe(true);
    expect(err.name).toBe("GeneratePlanTimeoutError");
  });

  it("successful response returns programId and program", async () => {
    global.fetch = (async (_input: RequestInfo | URL, _init?: RequestInit) => {
      return new Response(
        JSON.stringify({
          programId: "prog-uuid",
          program: { name: "Test Plan", splitType: "Upper/Lower", schedule: [], sessions: [] },
          realisticAssessment: null,
          macros: null,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as unknown as typeof fetch;

    const result = await callGeneratePlan("test-assessment-id");
    expect(result.programId).toBe("prog-uuid");
    expect(result.program.name).toBe("Test Plan");
  });

  it("throws with error message on non-ok response", async () => {
    global.fetch = (async () =>
      new Response(
        JSON.stringify({ error: "Rate limit exceeded. Max 1 plan generation per 24h." }),
        { status: 429, headers: { "Content-Type": "application/json" } }
      )
    ) as unknown as typeof fetch;

    await expect(callGeneratePlan("test-assessment-id")).rejects.toThrow(
      "Rate limit exceeded"
    );
  });
});

describe("fetchActiveProgramForUser", () => {
  beforeEach(() => {
    sbProgramResp = { data: { id: "p-uuid", name: "AI Strong v8" }, error: null };
    sbExercisesResp = { data: [{ id: "ex-1" }], error: null };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns RecoveredProgram when active program with exercises exists", async () => {
    const result = await fetchActiveProgramForUser();
    expect(result).toEqual({ id: "p-uuid", name: "AI Strong v8" });
  });

  it("returns null when no active program row exists", async () => {
    sbProgramResp = { data: null, error: null };
    const result = await fetchActiveProgramForUser();
    expect(result).toBeNull();
  });

  it("returns null when program exists but has no exercises (ghost program)", async () => {
    sbExercisesResp = { data: [], error: null };
    const result = await fetchActiveProgramForUser();
    expect(result).toBeNull();
  });

  it("returns null when exercises fetch errors", async () => {
    sbExercisesResp = { data: null, error: { message: "PGRST301" } };
    const result = await fetchActiveProgramForUser();
    expect(result).toBeNull();
  });

  it("returns null when program fetch errors", async () => {
    sbProgramResp = { data: null, error: { message: "connection refused" } };
    const result = await fetchActiveProgramForUser();
    expect(result).toBeNull();
  });
});

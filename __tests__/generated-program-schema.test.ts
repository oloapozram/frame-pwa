import { describe, it, expect } from "vitest";
import { GeneratedProgramSchema } from "@/lib/ai/types";

const baseProgram = {
  name: "Test Program",
  splitType: "4-day-UL",
  schedule: [{ day: "mon", sessionId: "s1" }],
  sessions: [
    {
      id: "s1",
      name: "Upper",
      day: "mon",
      exercises: [
        {
          order: 1,
          name: "Bench",
          sets: 4,
          repsTarget: "6-10",
          rir: "1",
          muscleGroup: "chest",
        },
      ],
    },
  ],
};

describe("GeneratedProgramSchema — periodization extension", () => {
  it("accepts a program with no periodization block (optional)", () => {
    const result = GeneratedProgramSchema.safeParse(baseProgram);
    expect(result.success).toBe(true);
  });

  it("accepts periodization with mesocycleLength = 8", () => {
    const result = GeneratedProgramSchema.safeParse({
      ...baseProgram,
      periodization: { mesocycleLength: 8 },
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.periodization?.mesocycleLength).toBe(8);
    }
  });

  it("accepts periodization with mesocycleLength = 12", () => {
    const result = GeneratedProgramSchema.safeParse({
      ...baseProgram,
      periodization: { mesocycleLength: 12 },
    });
    expect(result.success).toBe(true);
  });

  it("rejects periodization with an unsupported mesocycleLength (e.g. 10)", () => {
    const result = GeneratedProgramSchema.safeParse({
      ...baseProgram,
      periodization: { mesocycleLength: 10 },
    });
    expect(result.success).toBe(false);
  });

  it("rejects periodization with a non-numeric mesocycleLength", () => {
    const result = GeneratedProgramSchema.safeParse({
      ...baseProgram,
      periodization: { mesocycleLength: "eight" },
    });
    expect(result.success).toBe(false);
  });

  it("still rejects junk in the core program shape", () => {
    const result = GeneratedProgramSchema.safeParse({ name: 123 });
    expect(result.success).toBe(false);
  });
});

describe("GeneratedProgramSchema — conservative leaf-numeric tolerance", () => {
  // Trivial numeric formatting variance: model emits sets/order as strings and
  // rir as a bare number. coerce normalizes; consumers stay typed (sets:number,
  // rir:string).
  it("coerces string sets/order and numeric rir to the right types", () => {
    const result = GeneratedProgramSchema.safeParse({
      ...baseProgram,
      sessions: [
        {
          ...baseProgram.sessions[0],
          exercises: [
            {
              order: "1",
              name: "Bench",
              sets: "4",
              repsTarget: "6-10",
              rir: 1,
              muscleGroup: "chest",
            },
          ],
        },
      ],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      const ex = result.data.sessions[0].exercises[0];
      expect(ex.order).toBe(1);
      expect(ex.sets).toBe(4);
      expect(typeof ex.sets).toBe("number");
      expect(ex.rir).toBe("1");
      expect(typeof ex.rir).toBe("string");
    }
  });

  // STRUCTURE stays strict — never default structure away.
  it("still rejects a program missing the sessions array", () => {
    const { sessions, ...noSessions } = baseProgram;
    void sessions;
    expect(GeneratedProgramSchema.safeParse(noSessions).success).toBe(false);
  });

  it("still rejects an exercise missing its name identifier", () => {
    const result = GeneratedProgramSchema.safeParse({
      ...baseProgram,
      sessions: [
        {
          ...baseProgram.sessions[0],
          exercises: [{ order: 1, sets: 4, repsTarget: "6-10", rir: "1", muscleGroup: "chest" }],
        },
      ],
    });
    expect(result.success).toBe(false);
  });

  it("still rejects a non-coercible numeric leaf (sets as object)", () => {
    const result = GeneratedProgramSchema.safeParse({
      ...baseProgram,
      sessions: [
        {
          ...baseProgram.sessions[0],
          exercises: [
            { order: 1, name: "Bench", sets: {}, repsTarget: "6-10", rir: "1", muscleGroup: "chest" },
          ],
        },
      ],
    });
    expect(result.success).toBe(false);
  });
});

describe("GeneratedProgramSchema — per-exercise progression field", () => {
  const validProgression = {
    "re-test":      { sets: 3, repsTarget: "8-10", rir: "2" },
    "accumulation": { sets: 4, repsTarget: "6-10", rir: "2" },
    "build":        { sets: 4, repsTarget: "6-10", rir: "1" },
    "peak":         { sets: 5, repsTarget: "4-6",  rir: "0-1" },
    "deload":       { sets: 2, repsTarget: "8-12", rir: "4" },
  };

  function makeWithProgression(progression: unknown) {
    return {
      ...baseProgram,
      sessions: [
        {
          ...baseProgram.sessions[0],
          exercises: [
            {
              order: 1,
              name: "Bench",
              sets: 4,
              repsTarget: "6-10",
              rir: "1",
              muscleGroup: "chest",
              progression,
            },
          ],
        },
      ],
    };
  }

  it("accepts a program with valid per-phase progression and round-trips", () => {
    const result = GeneratedProgramSchema.safeParse(makeWithProgression(validProgression));
    expect(result.success).toBe(true);
    if (result.success) {
      const prog = result.data.sessions[0].exercises[0].progression;
      expect(prog?.["re-test"]?.sets).toBe(3);
      expect(prog?.["peak"]?.rir).toBe("0-1");
    }
  });

  it("accepts a program with NO progression field (optional)", () => {
    const result = GeneratedProgramSchema.safeParse(baseProgram);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.sessions[0].exercises[0].progression).toBeUndefined();
    }
  });

  it("degrades garbage progression to undefined via .catch, does NOT reject the plan", () => {
    // A non-object progression value is structurally broken → .catch(undefined)
    const result = GeneratedProgramSchema.safeParse(makeWithProgression("garbage string"));
    expect(result.success).toBe(true);
    if (result.success) {
      // .catch(undefined) means the field is undefined, not an error
      expect(result.data.sessions[0].exercises[0].progression).toBeUndefined();
    }
  });

  it("strips unknown keys and retains valid phase keys", () => {
    // "week1" is not a known phase key — z.object strips unknown keys by default
    const mixedProgression = {
      ...validProgression,
      "week1": { sets: 3, repsTarget: "8-10", rir: "2" }, // unknown key, gets stripped
    };
    const result = GeneratedProgramSchema.safeParse(makeWithProgression(mixedProgression));
    expect(result.success).toBe(true);
    if (result.success) {
      const prog = result.data.sessions[0].exercises[0].progression;
      // Valid phases still present
      expect(prog?.["re-test"]).toBeDefined();
      // Unknown key stripped (z.object default behavior)
      expect((prog as Record<string, unknown>)?.["week1"]).toBeUndefined();
    }
  });

  it("coerces numeric rir in a progression entry to string", () => {
    const numericRirProgression = {
      "build": { sets: 4, repsTarget: "6-10", rir: 1 }, // rir as number
    };
    const result = GeneratedProgramSchema.safeParse(makeWithProgression(numericRirProgression));
    expect(result.success).toBe(true);
    if (result.success) {
      const prog = result.data.sessions[0].exercises[0].progression;
      expect(typeof prog?.["build"]?.rir).toBe("string");
      expect(prog?.["build"]?.rir).toBe("1");
    }
  });
});

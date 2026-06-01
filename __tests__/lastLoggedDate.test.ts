// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { placeholderLastLoggedDate } from "@/lib/queries/useSetLogs";

const KEY = (d: string) => `frame.mock.setLogs.${d}`;
const set = (date: string, done = true) => ({
  id: `${date}-1`,
  exerciseId: "e1",
  date,
  setNumber: 1,
  weight: 50,
  reps: 8,
  done,
});

describe("placeholderLastLoggedDate", () => {
  beforeEach(() => sessionStorage.clear());

  it("returns null when nothing is logged", () => {
    expect(placeholderLastLoggedDate()).toBeNull();
  });

  it("returns the most-recent done set across ANY weekday (the missed-week fix)", () => {
    // Active-day Monday session, plus a later Wednesday session on a different weekday.
    sessionStorage.setItem(KEY("2026-05-04"), JSON.stringify([set("2026-05-04")])); // Mon
    sessionStorage.setItem(KEY("2026-05-13"), JSON.stringify([set("2026-05-13")])); // Wed — old code missed this
    expect(placeholderLastLoggedDate()).toBe("2026-05-13");
  });

  it("ignores dates whose sets are all undone", () => {
    sessionStorage.setItem(KEY("2026-05-20"), JSON.stringify([set("2026-05-20", false)]));
    sessionStorage.setItem(KEY("2026-05-10"), JSON.stringify([set("2026-05-10", true)]));
    expect(placeholderLastLoggedDate()).toBe("2026-05-10");
  });

  it("skips malformed entries without throwing", () => {
    sessionStorage.setItem(KEY("2026-05-15"), "{not json");
    sessionStorage.setItem(KEY("2026-05-12"), JSON.stringify([set("2026-05-12")]));
    expect(placeholderLastLoggedDate()).toBe("2026-05-12");
  });
});

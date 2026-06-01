import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import SuggestedLoadRow from "@/components/SuggestedLoadRow";
import { PHASE_RULES } from "@/lib/phases";
import type { ProgressionBaseline, ProgressionSetLog } from "@/lib/progression";

const buildPhase = PHASE_RULES[3]; // compoundRir=1

const lastSet: ProgressionSetLog = {
  weight: 30,
  reps: 8,
  rir: 1,
  setNumber: 4,
  done: true,
};

const baseline: ProgressionBaseline = {
  currentBaselineWeight: 30,
  currentBaselineReps: 8,
};

describe("SuggestedLoadRow", () => {
  it("renders suggested weight when last set data available", () => {
    render(
      <SuggestedLoadRow
        lastSetLog={lastSet}
        baseline={baseline}
        phase={buildPhase}
        onFill={vi.fn()}
      />
    );
    // +2.5kg progression: 30 + 2.5 = 32.5
    expect(screen.getByText(/32\.5/)).toBeTruthy();
  });

  it("renders suggested reps from baseline", () => {
    render(
      <SuggestedLoadRow
        lastSetLog={lastSet}
        baseline={baseline}
        phase={buildPhase}
        onFill={vi.fn()}
      />
    );
    expect(screen.getByText(/8/)).toBeTruthy();
  });

  it("calls onFill with suggested values when tapped", () => {
    const onFill = vi.fn();
    render(
      <SuggestedLoadRow
        lastSetLog={lastSet}
        baseline={baseline}
        phase={buildPhase}
        onFill={onFill}
      />
    );
    const btn = screen.getByRole("button");
    fireEvent.click(btn);
    expect(onFill).toHaveBeenCalledWith(32.5, 8);
  });

  it("renders empty state copy when no last set (week 1)", () => {
    render(
      <SuggestedLoadRow
        lastSetLog={null}
        baseline={{ currentBaselineWeight: 0, currentBaselineReps: 0 }}
        phase={PHASE_RULES[1]}
        onFill={vi.fn()}
      />
    );
    // computeSuggestedLoad returns "First session — no data yet..." reason
    expect(screen.getByText(/First session/i)).toBeTruthy();
  });

  it("renders no tap affordance in empty state (no button)", () => {
    render(
      <SuggestedLoadRow
        lastSetLog={null}
        baseline={{ currentBaselineWeight: 0, currentBaselineReps: 0 }}
        phase={PHASE_RULES[1]}
        onFill={vi.fn()}
      />
    );
    expect(screen.queryByRole("button")).toBeNull();
  });
});

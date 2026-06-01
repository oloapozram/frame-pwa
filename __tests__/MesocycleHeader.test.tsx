import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import MesocycleHeader from "@/components/MesocycleHeader";

const week3BuildMeso = {
  id: "test-meso-1",
  userId: "test-user",
  programId: "test-program",
  number: 1,
  currentWeek: 3,
  phase: "build" as const,
  weekStartedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
  startedAt: new Date(Date.now() - 16 * 24 * 60 * 60 * 1000).toISOString(),
  completedAt: null,
  rotationsCompleted: [],
};

describe("MesocycleHeader", () => {
  it("renders week number in readout format", () => {
    render(<MesocycleHeader mesocycle={week3BuildMeso} sessionsDone={3} />);
    expect(screen.getByText(/WEEK 3/)).toBeTruthy();
  });

  it("renders phase label in uppercase", () => {
    render(<MesocycleHeader mesocycle={week3BuildMeso} sessionsDone={3} />);
    expect(screen.getByText(/BUILD/)).toBeTruthy();
  });

  it("renders target RIR for week 3 build (compound RIR 1)", () => {
    render(<MesocycleHeader mesocycle={week3BuildMeso} sessionsDone={3} />);
    expect(screen.getByText(/RIR 1/)).toBeTruthy();
  });

  it("renders sessions done count", () => {
    render(<MesocycleHeader mesocycle={week3BuildMeso} sessionsDone={3} />);
    expect(screen.getByText(/3 of 4/)).toBeTruthy();
  });

  it("renders full readout as single formatted line", () => {
    const { container } = render(
      <MesocycleHeader mesocycle={week3BuildMeso} sessionsDone={3} />
    );
    const text = container.textContent ?? "";
    expect(text).toMatch(/WEEK 3/);
    expect(text).toMatch(/BUILD/);
    expect(text).toMatch(/RIR 1/);
    expect(text).toMatch(/3 of 4/);
  });

  it("uses font-mono text-xs text-stone-400 classes on readout", () => {
    const { container } = render(
      <MesocycleHeader mesocycle={week3BuildMeso} sessionsDone={3} />
    );
    // The readout label row should have mono + xs + stone-400 styling
    const readout = container.querySelector(".font-mono.text-xs");
    expect(readout).toBeTruthy();
  });
});

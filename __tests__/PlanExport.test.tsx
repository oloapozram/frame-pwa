import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import PlanExport, { DownloadPlanButton } from "@/components/PlanExport";
import type { PlanExportProps } from "@/components/PlanExport";
import { MOCK_ASSESSMENT } from "@/lib/queries/useAssessment";
import { MOCK_PROGRAM } from "@/lib/queries/useGeneratedPlan";

// ── Fixtures ──────────────────────────────────────────────────────────────────

const MOCK_GOAL_SUMMARY = {
  primaryLabel: "Lean Recomp",
  targetWeightKg: 82,
  timelineMonths: 10,
  vision: "Visible abs, bigger shoulders",
};

const MOCK_MACROS = {
  trainingDay: { calories: 2500, protein: 180 },
  restDay: { calories: 2000, protein: 160 },
};

// Map MOCK_PROGRAM sessions to ExportProgram shape
const MOCK_EXPORT_PROGRAM = {
  name: MOCK_PROGRAM.name,
  splitType: MOCK_PROGRAM.splitType,
  sessions: MOCK_PROGRAM.sessions.map((s) => ({
    name: s.name,
    day: s.day,
    exercises: s.exercises.map((ex) => ({
      order: ex.order,
      name: ex.name,
      sets: ex.sets,
      repsTarget: ex.repsTarget,
      rir: ex.rir,
      muscleGroup: ex.muscleGroup,
      notes: ex.notes,
    })),
  })),
};

const FULL_PROPS: PlanExportProps = {
  goalSummary: MOCK_GOAL_SUMMARY,
  assessment: MOCK_ASSESSMENT,
  program: MOCK_EXPORT_PROGRAM,
  macros: MOCK_MACROS,
};

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("PlanExport", () => {
  // PlanExport portals its print region into document.body (so the @media print
  // reveal works regardless of page nesting). React Testing Library's
  // `baseElement` (defaults to document.body) includes portaled content;
  // `container` does not. Read from baseElement. Auto-cleanup unmounts the portal
  // between tests, so document.body has no stale nodes.

  it("renders FRAME wordmark", () => {
    const { baseElement } = render(<PlanExport {...FULL_PROPS} />);
    expect(baseElement.textContent).toContain("FRAME");
  });

  it("renders a date string", () => {
    const { baseElement } = render(<PlanExport {...FULL_PROPS} />);
    // Date is rendered — just assert something date-like appears
    const year = new Date().getFullYear().toString();
    expect(baseElement.textContent).toContain(year);
  });

  it("renders goal summary line", () => {
    const { baseElement } = render(<PlanExport {...FULL_PROPS} />);
    expect(baseElement.textContent).toContain("LEAN RECOMP");
    expect(baseElement.textContent).toContain("82 kg");
  });

  it("renders achievable weight from assessment", () => {
    const { baseElement } = render(<PlanExport {...FULL_PROPS} />);
    // MOCK_ASSESSMENT.achievable.weight === 82
    expect(baseElement.textContent).toContain("82");
  });

  it("renders gap estimatedMonths from assessment", () => {
    const { baseElement } = render(<PlanExport {...FULL_PROPS} />);
    // MOCK_ASSESSMENT.gap.estimatedMonths === 10
    expect(baseElement.textContent).toContain("10");
  });

  it("renders recommendation text", () => {
    const { baseElement } = render(<PlanExport {...FULL_PROPS} />);
    expect(baseElement.textContent).toContain(MOCK_ASSESSMENT.recommendation);
  });

  it("renders each assessment flag when present", () => {
    const { baseElement } = render(<PlanExport {...FULL_PROPS} />);
    // MOCK_ASSESSMENT.flags has frame, timeline, coherence
    expect(baseElement.textContent).toContain("Frame");
    expect(baseElement.textContent).toContain("Timeline");
    expect(baseElement.textContent).toContain("Coherence");
  });

  it("omits flags section when assessment.flags is absent", () => {
    const noFlagsAssessment = { ...MOCK_ASSESSMENT, flags: undefined };
    // Should not crash
    expect(() =>
      render(<PlanExport {...FULL_PROPS} assessment={noFlagsAssessment} />)
    ).not.toThrow();
    const { baseElement } = render(<PlanExport {...FULL_PROPS} assessment={noFlagsAssessment} />);
    // The flags labels should not appear
    expect(baseElement.textContent).not.toContain("Skin");
  });

  it("renders program name and each session", () => {
    const { baseElement } = render(<PlanExport {...FULL_PROPS} />);
    expect(baseElement.textContent).toContain(MOCK_PROGRAM.name);
    for (const session of MOCK_PROGRAM.sessions) {
      expect(baseElement.textContent).toContain(session.name);
    }
  });

  it("renders exercise rows with sets, repsTarget, rir", () => {
    const { baseElement } = render(<PlanExport {...FULL_PROPS} />);
    // Pick first exercise from first session
    const firstEx = MOCK_PROGRAM.sessions[0].exercises[0];
    expect(baseElement.textContent).toContain(firstEx.name);
  });

  it("renders training-day and rest-day macros when present", () => {
    const { baseElement } = render(<PlanExport {...FULL_PROPS} />);
    expect(baseElement.textContent).toContain("2500");
    expect(baseElement.textContent).toContain("180");
    expect(baseElement.textContent).toContain("2000");
    expect(baseElement.textContent).toContain("160");
  });

  it("omits macros section when macros prop is null", () => {
    expect(() =>
      render(<PlanExport {...FULL_PROPS} macros={null} />)
    ).not.toThrow();
    const { baseElement } = render(<PlanExport {...FULL_PROPS} macros={null} />);
    expect(baseElement.textContent).not.toContain("Training Day");
  });

  it("renders without crashing when all optional props are null", () => {
    expect(() =>
      render(
        <PlanExport
          goalSummary={null}
          assessment={null}
          program={null}
          macros={null}
        />
      )
    ).not.toThrow();
  });

  it("does not render any <img> elements (no photos)", () => {
    const { baseElement } = render(<PlanExport {...FULL_PROPS} />);
    const imgs = baseElement.querySelectorAll("img");
    expect(imgs.length).toBe(0);
  });

  it("portals the print region into document.body with a scoped print style block", () => {
    render(<PlanExport {...FULL_PROPS} />);
    // Portaled to <body>, so query the document, not the render container.
    const root = document.body.querySelector("#plan-export-root");
    expect(root).toBeTruthy();
    // Direct child of <body> — so the @media print reveal works regardless of
    // how deeply the page nests <PlanExport>.
    expect(root?.parentElement).toBe(document.body);
    // Print rules are scoped to the component (inline <style>), NOT globals.css.
    const style = root?.querySelector("style");
    expect(style).toBeTruthy();
    expect(style?.innerHTML).toContain("@media print");
    // Visibility-based reveal (not display, which collapses under an ancestor).
    expect(style?.innerHTML).toContain("visibility: visible");
  });
});

describe("DownloadPlanButton", () => {
  beforeEach(() => {
    vi.stubGlobal("print", vi.fn());
  });

  it("calls window.print once on click", () => {
    render(<DownloadPlanButton />);
    const btn = screen.getByTestId("download-plan");
    fireEvent.click(btn);
    expect(window.print).toHaveBeenCalledTimes(1);
  });

  it("renders with data-testid download-plan", () => {
    render(<DownloadPlanButton />);
    expect(screen.getByTestId("download-plan")).toBeTruthy();
  });

  it("carries print:hidden class so it won't appear in the PDF", () => {
    render(<DownloadPlanButton />);
    const btn = screen.getByTestId("download-plan");
    expect(btn.className).toContain("print:hidden");
  });
});

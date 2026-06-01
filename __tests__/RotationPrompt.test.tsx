import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import RotationPrompt from "@/components/RotationPrompt";
import pool from "@/lib/exercise-alternatives";

describe("RotationPrompt", () => {
  const baseProps = {
    weekNumber: 2,
    dayKey: "mon" as const,
    exerciseName: "Unilateral Smith Bench · 15°",
    muscleGroup: "chest",
  };

  it("lists rotation-pool alternatives filtered by the exercise's muscle group", () => {
    render(
      <RotationPrompt
        {...baseProps}
        onSelect={vi.fn()}
        onDismiss={vi.fn()}
      />
    );
    // every chest alternative name appears; no back/quads names
    for (const alt of pool.chest) {
      expect(screen.getByText(alt.name)).toBeTruthy();
    }
    expect(screen.queryByText(pool.back[0].name)).toBeNull();
  });

  it("calls onSelect with the chosen alternative", () => {
    const onSelect = vi.fn();
    render(
      <RotationPrompt
        {...baseProps}
        onSelect={onSelect}
        onDismiss={vi.fn()}
      />
    );
    const target = pool.chest[1];
    fireEvent.click(screen.getByText(target.name));
    // selecting then confirming
    const confirm = screen.getByRole("button", { name: /rotate/i });
    fireEvent.click(confirm);
    expect(onSelect).toHaveBeenCalledWith(target);
  });

  it("calls onDismiss when dismissed", () => {
    const onDismiss = vi.fn();
    render(
      <RotationPrompt
        {...baseProps}
        onSelect={vi.fn()}
        onDismiss={onDismiss}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /dismiss/i }));
    expect(onDismiss).toHaveBeenCalled();
  });

  it("shows the week-specific direct copy (no emoji, no exclamation)", () => {
    const { container } = render(
      <RotationPrompt
        {...baseProps}
        onSelect={vi.fn()}
        onDismiss={vi.fn()}
      />
    );
    const text = container.textContent ?? "";
    expect(text).toMatch(/Week 2/i);
    expect(text).not.toMatch(/!/);
  });
});

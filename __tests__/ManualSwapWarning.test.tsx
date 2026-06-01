import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import ManualSwapWarning from "@/components/ManualSwapWarning";

describe("ManualSwapWarning", () => {
  it("explains rotations are scheduled (no emoji, no exclamation)", () => {
    const { container } = render(
      <ManualSwapWarning confirmArmed={false} onConfirm={vi.fn()} onCancel={vi.fn()} />
    );
    const text = container.textContent ?? "";
    expect(text).toMatch(/scheduled/i);
    expect(text).not.toMatch(/!/);
  });

  it("shows SWAP ANYWAY when not yet armed, CONFIRM SWAP when armed", () => {
    const { rerender } = render(
      <ManualSwapWarning confirmArmed={false} onConfirm={vi.fn()} onCancel={vi.fn()} />
    );
    expect(screen.getByRole("button", { name: /swap anyway/i })).toBeTruthy();
    rerender(
      <ManualSwapWarning confirmArmed={true} onConfirm={vi.fn()} onCancel={vi.fn()} />
    );
    expect(screen.getByRole("button", { name: /confirm swap/i })).toBeTruthy();
  });

  it("calls onConfirm and onCancel", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <ManualSwapWarning confirmArmed={false} onConfirm={onConfirm} onCancel={onCancel} />
    );
    fireEvent.click(screen.getByRole("button", { name: /swap anyway/i }));
    expect(onConfirm).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalled();
  });
});

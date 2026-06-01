"use client";

import { useRouter } from "next/navigation";

const STEPS = [
  { label: "Basic", path: "/onboarding/basic" },
  { label: "Goals", path: "/onboarding/goals" },
  { label: "Constraints", path: "/onboarding/constraints" },
  { label: "Equipment & Photos", path: "/onboarding/photos" },
  { label: "Review", path: "/onboarding/review" },
  { label: "Plan", path: "/onboarding/plan" },
];

interface StepNavProps {
  current: number; // 1-based
  onBack?: () => void;
  onNext?: () => void;
  nextLabel?: string;
  nextDisabled?: boolean;
  nextLoading?: boolean;
  showBack?: boolean;
}

export default function StepNav({
  current,
  onBack,
  onNext,
  nextLabel = "Next",
  nextDisabled = false,
  nextLoading = false,
  showBack = true,
}: StepNavProps) {
  const router = useRouter();

  function handleBack() {
    if (onBack) {
      onBack();
    } else if (current > 1) {
      router.push(STEPS[current - 2].path);
    }
  }

  return (
    <div className="sticky top-0 z-20 bg-stone-950 border-b border-stone-800">
      {/* Step dots */}
      <div className="flex items-center justify-center gap-2 pt-3 pb-2 px-4">
        {STEPS.map((_, i) => (
          <div
            key={i}
            className={`h-1.5 flex-1 max-w-8 transition-colors ${
              i < current
                ? "bg-brand"
                : i === current - 1
                ? "bg-brand"
                : "bg-stone-700"
            }`}
          />
        ))}
      </div>

      {/* Step label */}
      <div className="flex items-center justify-between px-4 pb-3">
        <span className="font-mono text-xs text-stone-500">
          Step {current} / {STEPS.length}
        </span>
        <span className="font-display tracking-widest text-xs text-stone-400 uppercase">
          {STEPS[current - 1]?.label}
        </span>
      </div>

      {/* Back / Next buttons */}
      <div className="flex gap-2 px-4 pb-3">
        {showBack && current > 1 && (
          <button
            type="button"
            onClick={handleBack}
            data-testid="step-nav-back"
            className="bg-stone-800 text-stone-300 font-display tracking-widest text-xs uppercase py-2 px-4"
          >
            Back
          </button>
        )}
        {onNext && (
          <button
            type="button"
            onClick={onNext}
            disabled={nextDisabled || nextLoading}
            data-testid="step-nav-next"
            className="flex-1 bg-brand text-stone-950 font-display tracking-widest text-xs uppercase py-2 px-4 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {nextLoading && nextLabel === "Next" ? "Saving..." : nextLabel}
          </button>
        )}
      </div>
    </div>
  );
}

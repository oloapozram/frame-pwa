"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useOnboarding, useSaveOnboarding } from "@/lib/queries/useOnboarding";
import StepNav from "@/components/onboarding/StepNav";
import FormField from "@/components/onboarding/FormField";
import type { UserGoals } from "@/lib/ai/types";

const PRIMARY_GOALS: { value: UserGoals["primary"]; label: string; desc: string }[] = [
  { value: "lean-recomp", label: "Lean Recomp", desc: "Build muscle while losing fat" },
  { value: "mass", label: "Mass", desc: "Maximize muscle gain" },
  { value: "fat-loss", label: "Fat Loss", desc: "Reduce body fat, preserve muscle" },
  { value: "athletic", label: "Athletic", desc: "Sport performance focus" },
  { value: "strength", label: "Strength", desc: "Maximize 1RM on key lifts" },
  { value: "general-health", label: "General Health", desc: "Longevity, consistency, wellness" },
];

export default function OnboardingGoals() {
  const router = useRouter();
  const { data: state } = useOnboarding();
  const save = useSaveOnboarding();

  const [primary, setPrimary] = useState<UserGoals["primary"]>("lean-recomp");
  const [targetWeightKg, setTargetWeightKg] = useState<string>("");
  const [timelineMonths, setTimelineMonths] = useState<string>("");
  const [vision, setVision] = useState<string>("");

  useEffect(() => {
    if (state?.goals) {
      setPrimary(state.goals.primary);
      setTargetWeightKg(state.goals.targetWeightKg?.toString() ?? "");
      setTimelineMonths(state.goals.timelineMonths?.toString() ?? "");
      setVision(state.goals.vision ?? "");
    }
  }, [state?.goals]);

  function validate(): string | null {
    if (!vision.trim()) return "Vision is required — describe what you want to achieve.";
    return null;
  }

  async function handleNext() {
    const err = validate();
    if (err) {
      toast.error(err);
      return;
    }
    const payload: UserGoals = {
      primary,
      vision: vision.trim(),
      targetWeightKg: targetWeightKg ? Number(targetWeightKg) : undefined,
      timelineMonths: timelineMonths ? Number(timelineMonths) : undefined,
    };
    try {
      await save.mutateAsync({ field: "goals", value: payload });
      await save.mutateAsync({ field: "step", value: "constraints" });
      router.push("/onboarding/constraints");
    } catch {
      toast.error("Failed to save. Try again.");
    }
  }

  return (
    <div>
      <StepNav
        current={2}
        onNext={handleNext}
        nextDisabled={save.isPending}
        nextLoading={save.isPending}
      />

      <div className="max-w-md mx-auto p-4 pb-24 space-y-4">
        <div className="bg-stone-900 border border-stone-800 p-4 space-y-4">
          <FormField label="Primary Goal" required>
            <div className="space-y-2">
              {PRIMARY_GOALS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPrimary(opt.value)}
                  className={`w-full text-left px-3 py-2 border transition-colors ${
                    primary === opt.value
                      ? "bg-brand/10 border-brand text-stone-100"
                      : "bg-stone-800 border-stone-700 text-stone-300"
                  }`}
                >
                  <span className="font-display tracking-widest text-xs uppercase">
                    {opt.label}
                  </span>
                  <span className="font-mono text-xs text-stone-400 ml-2">{opt.desc}</span>
                </button>
              ))}
            </div>
          </FormField>

          <FormField
            label="Target Weight (kg)"
            htmlFor="targetWeight"
            hint="Optional — leave blank if unsure"
          >
            <input
              id="targetWeight"
              type="number"
              min={30}
              max={300}
              step={0.1}
              value={targetWeightKg}
              onChange={(e) => setTargetWeightKg(e.target.value)}
              placeholder="e.g. 80"
              className="bg-stone-800 border border-stone-700 text-stone-100 font-mono text-lg px-3 py-2 w-full"
            />
          </FormField>

          <FormField
            label="Timeline (months)"
            htmlFor="timeline"
            hint="Optional — how long you want to reach your goal"
          >
            <input
              id="timeline"
              type="number"
              min={1}
              max={60}
              value={timelineMonths}
              onChange={(e) => setTimelineMonths(e.target.value)}
              placeholder="e.g. 6"
              className="bg-stone-800 border border-stone-700 text-stone-100 font-mono text-lg px-3 py-2 w-full"
            />
          </FormField>

          <FormField
            label="Your Vision"
            htmlFor="vision"
            required
            hint="Describe what you want to look and feel like. Be specific — this is context for the AI assessment."
          >
            <textarea
              id="vision"
              rows={4}
              value={vision}
              onChange={(e) => setVision(e.target.value)}
              placeholder="e.g. I want to look lean and athletic — visible abs, bigger shoulders and arms, strong enough to compete in Muay Thai..."
              className="bg-stone-800 border border-stone-700 text-stone-100 font-mono text-sm px-3 py-2 w-full resize-none"
            />
          </FormField>
        </div>
      </div>
    </div>
  );
}

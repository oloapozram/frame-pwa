"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useOnboarding, useSaveOnboarding } from "@/lib/queries/useOnboarding";
import StepNav from "@/components/onboarding/StepNav";
import FormField from "@/components/onboarding/FormField";
import type { UserBasicInfo } from "@/lib/ai/types";

const EXPERIENCE_OPTIONS: { value: UserBasicInfo["experience"]; label: string; desc: string }[] = [
  { value: "beginner", label: "Beginner", desc: "< 1 year consistent training" },
  { value: "intermediate", label: "Intermediate", desc: "1–4 years, solid base" },
  { value: "advanced", label: "Advanced", desc: "4+ years, near genetic ceiling" },
];

const SEX_OPTIONS: { value: UserBasicInfo["sex"]; label: string }[] = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
];

export default function OnboardingBasic() {
  const router = useRouter();
  const { data: state } = useOnboarding();
  const save = useSaveOnboarding();

  const [form, setForm] = useState<Partial<UserBasicInfo>>({
    name: "",
    sex: "male",
    heightCm: undefined,
    currentWeightKg: undefined,
    age: undefined,
    experience: "beginner",
  });

  // Hydrate from saved state
  useEffect(() => {
    if (state?.basicInfo) {
      setForm(state.basicInfo);
    }
  }, [state?.basicInfo]);

  function set<K extends keyof UserBasicInfo>(key: K, val: UserBasicInfo[K]) {
    setForm((prev) => ({ ...prev, [key]: val }));
  }

  function validate(): string | null {
    if (!form.name?.trim()) return "Name is required.";
    if (!form.sex) return "Sex is required.";
    if (!form.heightCm || form.heightCm <= 0) return "Height is required.";
    if (!form.currentWeightKg || form.currentWeightKg <= 0) return "Weight is required.";
    if (!form.age || form.age < 10 || form.age > 100) return "Age must be between 10 and 100.";
    if (!form.experience) return "Experience level is required.";
    return null;
  }

  async function handleNext() {
    const err = validate();
    if (err) {
      toast.error(err);
      return;
    }
    try {
      await save.mutateAsync({ field: "basicInfo", value: form as UserBasicInfo });
      await save.mutateAsync({ field: "step", value: "goals" });
      router.push("/onboarding/goals");
    } catch {
      toast.error("Failed to save. Try again.");
    }
  }

  return (
    <div>
      <StepNav
        current={1}
        onNext={handleNext}
        nextDisabled={save.isPending}
        nextLoading={save.isPending}
        showBack={false}
      />

      <div className="max-w-md mx-auto p-4 pb-24 space-y-4">
        <div className="bg-stone-900 border border-stone-800 p-4 space-y-4">
          <FormField label="Name" htmlFor="name" required>
            <input
              id="name"
              type="text"
              value={form.name ?? ""}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Your name"
              className="bg-stone-800 border border-stone-700 text-stone-100 font-mono text-lg px-3 py-2 w-full"
            />
          </FormField>

          <FormField label="Sex" required>
            <div className="flex gap-2">
              {SEX_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => set("sex", opt.value)}
                  className={`flex-1 py-2 font-display tracking-widest text-xs uppercase border transition-colors ${
                    form.sex === opt.value
                      ? "bg-brand text-stone-950 border-brand"
                      : "bg-stone-800 text-stone-300 border-stone-700"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </FormField>

          <FormField label="Height (cm)" htmlFor="height" required>
            <input
              id="height"
              type="number"
              min={100}
              max={250}
              value={form.heightCm ?? ""}
              onChange={(e) => set("heightCm", Number(e.target.value))}
              placeholder="e.g. 178"
              className="bg-stone-800 border border-stone-700 text-stone-100 font-mono text-lg px-3 py-2 w-full"
            />
          </FormField>

          <FormField label="Current Weight (kg)" htmlFor="weight" required>
            <input
              id="weight"
              type="number"
              min={30}
              max={300}
              step={0.1}
              value={form.currentWeightKg ?? ""}
              onChange={(e) => set("currentWeightKg", Number(e.target.value))}
              placeholder="e.g. 85.5"
              className="bg-stone-800 border border-stone-700 text-stone-100 font-mono text-lg px-3 py-2 w-full"
            />
          </FormField>

          <FormField label="Age" htmlFor="age" required>
            <input
              id="age"
              type="number"
              min={10}
              max={100}
              value={form.age ?? ""}
              onChange={(e) => set("age", Number(e.target.value))}
              placeholder="e.g. 32"
              className="bg-stone-800 border border-stone-700 text-stone-100 font-mono text-lg px-3 py-2 w-full"
            />
          </FormField>

          <FormField label="Training Experience" required>
            <div className="space-y-2">
              {EXPERIENCE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => set("experience", opt.value)}
                  className={`w-full text-left px-3 py-2 border transition-colors ${
                    form.experience === opt.value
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
        </div>
      </div>
    </div>
  );
}

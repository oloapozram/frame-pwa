"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useOnboarding, useSaveOnboarding } from "@/lib/queries/useOnboarding";
import StepNav from "@/components/onboarding/StepNav";
import FormField from "@/components/onboarding/FormField";
import type { UserConstraints } from "@/lib/ai/types";

const MOVEMENT_RESTRICTION_OPTIONS = [
  { value: "no-ohp", label: "No overhead press" },
  { value: "no-back-squat", label: "No back squat" },
  { value: "no-deadlift", label: "No deadlift" },
  { value: "knee-issues", label: "Knee issues" },
  { value: "low-back-issues", label: "Low back issues" },
  { value: "shoulder-issues", label: "Shoulder issues" },
  { value: "wrist-issues", label: "Wrist issues" },
  { value: "hip-issues", label: "Hip issues" },
  { value: "other", label: "Other" },
];

export default function OnboardingConstraints() {
  const router = useRouter();
  const { data: state } = useOnboarding();
  const save = useSaveOnboarding();

  const [injuries, setInjuries] = useState<string>("");
  const [movementRestrictions, setMovementRestrictions] = useState<string[]>([]);
  const [otherRestriction, setOtherRestriction] = useState<string>("");
  const [sportName, setSportName] = useState<string>("");
  const [sportDays, setSportDays] = useState<string>("");
  const [weightHistorySignificant, setWeightHistorySignificant] = useState<boolean | null>(null);
  const [weightHistoryDetails, setWeightHistoryDetails] = useState<string>("");
  const [medications, setMedications] = useState<string>("");

  useEffect(() => {
    if (state?.constraints) {
      const c = state.constraints;
      setInjuries(c.injuries.join(", "));
      // Split out any "other:<text>" entry into the dedicated free-text field
      const otherEntry = c.movementRestrictions.find((r) => r.startsWith("other:"));
      const canonical = c.movementRestrictions.filter((r) => !r.startsWith("other:"));
      if (otherEntry) {
        setMovementRestrictions([...canonical, "other"]);
        setOtherRestriction(otherEntry.slice("other:".length));
      } else {
        setMovementRestrictions(canonical);
      }
      if (c.sportCommitments.length > 0) {
        setSportName(c.sportCommitments[0].name);
        setSportDays(c.sportCommitments[0].daysPerWeek.toString());
      }
      if (c.weightHistory) {
        setWeightHistorySignificant(c.weightHistory.significant);
        setWeightHistoryDetails(c.weightHistory.details ?? "");
      }
      setMedications(c.medications ?? "");
    }
  }, [state?.constraints]);

  function toggleRestriction(val: string) {
    setMovementRestrictions((prev) =>
      prev.includes(val) ? prev.filter((v) => v !== val) : [...prev, val]
    );
  }

  function buildPayload(): UserConstraints {
    const injuriesList = injuries
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const sportCommitments =
      sportName.trim()
        ? [{ name: sportName.trim(), daysPerWeek: Number(sportDays) || 1 }]
        : [];

    // If "other" chip selected, encode the free-text alongside as "other:<text>".
    // Strip the bare "other" sentinel from the canonical list.
    const restrictionsPayload = movementRestrictions.includes("other")
      ? [
          ...movementRestrictions.filter((r) => r !== "other"),
          ...(otherRestriction.trim() ? [`other:${otherRestriction.trim()}`] : []),
        ]
      : movementRestrictions;

    return {
      injuries: injuriesList,
      movementRestrictions: restrictionsPayload,
      sportCommitments,
      weightHistory:
        weightHistorySignificant !== null
          ? { significant: weightHistorySignificant, details: weightHistoryDetails.trim() || undefined }
          : undefined,
      medications: medications.trim() || undefined,
      // Equipment fields are collected on Step 4 — set defaults here
      equipmentCategory: state?.constraints?.equipmentCategory ?? "full-gym",
      equipmentDetails: state?.constraints?.equipmentDetails,
    };
  }

  async function handleNext() {
    const payload = buildPayload();
    try {
      await save.mutateAsync({ field: "constraints", value: payload });
      await save.mutateAsync({ field: "step", value: "photos" });
      router.push("/onboarding/photos");
    } catch {
      toast.error("Failed to save. Try again.");
    }
  }

  return (
    <div>
      <StepNav
        current={3}
        onNext={handleNext}
        nextDisabled={save.isPending}
        nextLoading={save.isPending}
      />

      <div className="max-w-md mx-auto p-4 pb-24 space-y-4">
        <div className="bg-stone-900 border border-stone-800 p-4 space-y-4">
          <FormField
            label="Injuries"
            htmlFor="injuries"
            hint="List any current injuries separated by commas"
          >
            <input
              id="injuries"
              type="text"
              value={injuries}
              onChange={(e) => setInjuries(e.target.value)}
              placeholder="e.g. torn meniscus, rotator cuff strain"
              data-testid="injuries-input"
              className="bg-stone-800 border border-stone-700 text-stone-100 font-mono text-lg px-3 py-2 w-full"
            />
          </FormField>

          <FormField label="Movement Restrictions" hint="Check all that apply">
            <div className="grid grid-cols-2 gap-2">
              {MOVEMENT_RESTRICTION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => toggleRestriction(opt.value)}
                  data-testid="movement-restriction-toggle"
                  data-value={opt.value}
                  data-selected={movementRestrictions.includes(opt.value) ? "true" : "false"}
                  className={`text-left px-3 py-2 border transition-colors ${
                    movementRestrictions.includes(opt.value)
                      ? "bg-brand/10 border-brand text-stone-100"
                      : "bg-stone-800 border-stone-700 text-stone-300"
                  }`}
                >
                  <span className="font-mono text-xs">{opt.label}</span>
                </button>
              ))}
            </div>
            {movementRestrictions.includes("other") && (
              <input
                type="text"
                value={otherRestriction}
                onChange={(e) => setOtherRestriction(e.target.value)}
                placeholder="describe — e.g. chronic Achilles tendinitis"
                data-testid="other-restriction-input"
                className="mt-2 bg-stone-800 border border-stone-700 text-stone-100 font-mono text-sm px-3 py-2 w-full"
              />
            )}
          </FormField>

          <FormField
            label="Sport Commitment"
            htmlFor="sportName"
            hint="Any sport or activity that takes priority training days"
          >
            <div className="flex gap-2">
              <input
                id="sportName"
                type="text"
                value={sportName}
                onChange={(e) => setSportName(e.target.value)}
                placeholder="e.g. Muay Thai"
                data-testid="sport-name-input"
                className="bg-stone-800 border border-stone-700 text-stone-100 font-mono text-sm px-3 py-2 flex-1"
              />
              <input
                type="number"
                min={1}
                max={7}
                value={sportDays}
                onChange={(e) => setSportDays(e.target.value)}
                placeholder="days/wk"
                data-testid="sport-days-input"
                className="bg-stone-800 border border-stone-700 text-stone-100 font-mono text-sm px-3 py-2 w-20"
              />
            </div>
          </FormField>

          <FormField
            label="Weight History"
            hint="Have you lost or gained more than 10kg in the past 5 years?"
          >
            <div className="flex gap-2 mb-2">
              {[
                { val: false, label: "No" },
                { val: true, label: "Yes" },
              ].map(({ val, label }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setWeightHistorySignificant(val)}
                  data-testid="weight-history-toggle"
                  data-value={val ? "yes" : "no"}
                  data-selected={weightHistorySignificant === val ? "true" : "false"}
                  className={`flex-1 py-2 font-display tracking-widest text-xs uppercase border transition-colors ${
                    weightHistorySignificant === val
                      ? "bg-brand text-stone-950 border-brand"
                      : "bg-stone-800 text-stone-300 border-stone-700"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {weightHistorySignificant && (
              <input
                type="text"
                value={weightHistoryDetails}
                onChange={(e) => setWeightHistoryDetails(e.target.value)}
                placeholder="Brief details (e.g. lost 10kg over the last year)"
                data-testid="weight-history-details-input"
                className="bg-stone-800 border border-stone-700 text-stone-100 font-mono text-sm px-3 py-2 w-full"
              />
            )}
          </FormField>

          <FormField
            label="Medications"
            htmlFor="medications"
            hint="Optional — any medications or supplements. No judgment. Helps the AI calibrate your assessment."
          >
            <input
              id="medications"
              type="text"
              value={medications}
              onChange={(e) => setMedications(e.target.value)}
              placeholder="e.g. creatine 5g/day"
              data-testid="medications-input"
              className="bg-stone-800 border border-stone-700 text-stone-100 font-mono text-lg px-3 py-2 w-full"
            />
          </FormField>
        </div>
      </div>
    </div>
  );
}

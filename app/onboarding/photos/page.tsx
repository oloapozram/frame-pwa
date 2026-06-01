"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { format } from "date-fns";
import { useOnboarding, useSaveOnboarding } from "@/lib/queries/useOnboarding";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import { uploadPhoto } from "@/lib/photo-storage";
import StepNav from "@/components/onboarding/StepNav";
import FormField from "@/components/onboarding/FormField";
import AIWaitIndicator from "@/components/onboarding/AIWaitIndicator";
import type { UserConstraints } from "@/lib/ai/types";

const PHOTO_WAIT_MESSAGES = [
  "Reading your current physique photo…",
  "Estimating body composition and bias…",
  "Cross-referencing your goal reference…",
  "Calibrating volume and frequency targets…",
  "Building your assessment…",
];

type EquipmentCategory = "full-gym" | "home-gym" | "limited";

const EQUIPMENT_CATEGORIES: { value: EquipmentCategory; label: string }[] = [
  { value: "full-gym", label: "Full Commercial Gym" },
  { value: "home-gym", label: "Home Gym" },
  { value: "limited", label: "Limited" },
];

async function insertPhotoEntry(
  userId: string,
  storagePath: string,
  type: "front" | "side" | "back" | "abdomen"
): Promise<string> {
  if (IS_PLACEHOLDER) {
    return `mock-${crypto.randomUUID()}`;
  }
  const sb = getBrowserSupabase();
  if (!sb) throw new Error("supabase not configured");
  const today = format(new Date(), "yyyy-MM-dd");
  const { data, error } = await sb
    .from("photo_entries")
    .insert({ user_id: userId, date: today, type, storage_path: storagePath })
    .select("id")
    .single();
  if (error || !data) throw new Error(error?.message ?? "photo insert failed");
  return data.id as string;
}

async function getUserId(): Promise<string | null> {
  if (IS_PLACEHOLDER) return "placeholder";
  const sb = getBrowserSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getUser();
  return data?.user?.id ?? null;
}

export default function OnboardingPhotos() {
  const router = useRouter();
  const { data: state } = useOnboarding();
  const save = useSaveOnboarding();

  const [equipmentCategory, setEquipmentCategory] = useState<EquipmentCategory>("full-gym");
  const [equipmentDetails, setEquipmentDetails] = useState<string>("");

  const [currentFiles, setCurrentFiles] = useState<File[]>([]);
  const [currentPreviews, setCurrentPreviews] = useState<string[]>([]);
  const [goalFiles, setGoalFiles] = useState<File[]>([]);
  const [goalPreviews, setGoalPreviews] = useState<string[]>([]);

  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  const currentRef = useRef<HTMLInputElement>(null);
  const goalRef = useRef<HTMLInputElement>(null);
  const indicatorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state?.constraints) {
      setEquipmentCategory(state.constraints.equipmentCategory ?? "full-gym");
      setEquipmentDetails(state.constraints.equipmentDetails ?? "");
    }
  }, [state?.constraints]);

  useEffect(() => {
    if (analyzing) {
      indicatorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [analyzing]);

  function handleFileChange(
    e: React.ChangeEvent<HTMLInputElement>,
    type: "current" | "goal"
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    if (type === "current") {
      setCurrentFiles((prev) => (prev.length >= 3 ? prev : [...prev, file]));
      setCurrentPreviews((prev) => (prev.length >= 3 ? prev : [...prev, url]));
    } else {
      setGoalFiles((prev) => (prev.length >= 3 ? prev : [...prev, file]));
      setGoalPreviews((prev) => (prev.length >= 3 ? prev : [...prev, url]));
    }
    // Reset input so re-selecting the same file fires onChange
    e.target.value = "";
  }

  function removePhoto(type: "current" | "goal", index: number) {
    if (type === "current") {
      setCurrentFiles((prev) => prev.filter((_, i) => i !== index));
      setCurrentPreviews((prev) => prev.filter((_, i) => i !== index));
    } else {
      setGoalFiles((prev) => prev.filter((_, i) => i !== index));
      setGoalPreviews((prev) => prev.filter((_, i) => i !== index));
    }
  }

  async function handleNext() {
    if (currentFiles.length === 0) {
      toast.error("Current body photo is required.");
      return;
    }
    if (goalFiles.length === 0) {
      toast.error("Goal reference photo is required.");
      return;
    }

    try {
      // 1. Persist equipment to constraints (merge)
      const updatedConstraints: UserConstraints = {
        ...(state?.constraints ?? {
          injuries: [],
          movementRestrictions: [],
          sportCommitments: [],
          equipmentCategory,
        }),
        equipmentCategory,
        equipmentDetails: equipmentDetails.trim() || undefined,
      };
      await save.mutateAsync({ field: "constraints", value: updatedConstraints });

      setUploading(true);
      const userId = await getUserId();
      if (!userId) throw new Error("Not authenticated");
      const today = format(new Date(), "yyyy-MM-dd");

      // 2. Upload all selected photos (1–3 per slot) and insert photo_entries rows
      const [currentPhotoIds, goalPhotoIds] = await Promise.all([
        Promise.all(
          currentFiles.map(async (file) => {
            const up = await uploadPhoto(file, userId, today, "front");
            return insertPhotoEntry(userId, up.storagePath, "front");
          })
        ),
        Promise.all(
          goalFiles.map(async (file) => {
            const up = await uploadPhoto(file, userId, today, "front");
            return insertPhotoEntry(userId, up.storagePath, "front");
          })
        ),
      ]);

      // 3. Save photo IDs to onboarding state (back-compat singular = first id)
      await save.mutateAsync({
        field: "photos",
        value: {
          currentPhotoIds,
          goalPhotoIds,
          currentPhotoId: currentPhotoIds[0],
          goalPhotoId: goalPhotoIds[0],
        },
      });
      setUploading(false);

      // 4. Kick off AI analysis in parallel — all angles of a slot go into ONE call
      setAnalyzing(true);
      toast.info("Analyzing photos and building your assessment. Typically 60–90 seconds.");

      if (!IS_PLACEHOLDER) {
        const [analyzeCurrentRes, analyzeGoalRes] = await Promise.all([
          fetch("/api/ai/analyze-photo", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              photoIds: currentPhotoIds,
              type: "current",
            }),
          }),
          fetch("/api/ai/analyze-photo", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              photoIds: goalPhotoIds,
              type: "goal",
            }),
          }),
        ]);

        if (!analyzeCurrentRes.ok || !analyzeGoalRes.ok) {
          throw new Error("Photo analysis failed");
        }

        const [currentAnalysis, goalAnalysis] = await Promise.all([
          analyzeCurrentRes.json(),
          analyzeGoalRes.json(),
        ]);

        // 6. Kick off assessment
        const assessRes = await fetch("/api/ai/assess", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            currentAnalysisId: currentAnalysis.analysisId,
            goalAnalysisId: goalAnalysis.analysisId,
            basicInfo: state?.basicInfo,
            goals: state?.goals,
            constraints: updatedConstraints,
          }),
        });

        if (!assessRes.ok) throw new Error("Assessment failed");
      }

      setAnalyzing(false);
      await save.mutateAsync({ field: "step", value: "review" });
      router.push("/onboarding/review");
    } catch (err) {
      setUploading(false);
      setAnalyzing(false);
      toast.error(err instanceof Error ? err.message : "Upload failed. Try again.");
    }
  }

  const isLoading = uploading || analyzing || save.isPending;

  return (
    <div>
      <StepNav
        current={4}
        onNext={handleNext}
        nextLabel={
          analyzing ? "Analyzing..." : uploading ? "Uploading..." : "Upload & Analyze"
        }
        nextDisabled={isLoading}
        nextLoading={isLoading}
      />

      <div className="max-w-md mx-auto p-4 pb-24 space-y-4">
        {/* Equipment */}
        <div className="bg-stone-900 border border-stone-800 p-4 space-y-4">
          <FormField label="Equipment Access" required>
            <div className="flex gap-2">
              {EQUIPMENT_CATEGORIES.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setEquipmentCategory(opt.value)}
                  className={`flex-1 py-2 font-display tracking-widest text-xs uppercase border transition-colors ${
                    equipmentCategory === opt.value
                      ? "bg-brand text-stone-950 border-brand"
                      : "bg-stone-800 text-stone-300 border-stone-700"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </FormField>

          <FormField
            label="Specialty Equipment"
            htmlFor="equipmentDetails"
            hint="Don't worry about being exhaustive — you can always substitute exercises later. The plan will suggest movements but you can swap any of them via the rotation pool."
          >
            <textarea
              id="equipmentDetails"
              rows={3}
              value={equipmentDetails}
              onChange={(e) => setEquipmentDetails(e.target.value)}
              placeholder="List specialty machines or equipment you have access to (e.g., pendulum squat, trap deadlift machine, hip thrust machine...)"
              className="bg-stone-800 border border-stone-700 text-stone-100 font-mono text-sm px-3 py-2 w-full resize-none"
            />
          </FormField>
        </div>

        {/* Photos */}
        <div className="bg-stone-900 border border-stone-800 p-4 space-y-4">
          <FormField
            label="Current Body Photo"
            required
            hint="Front-facing photo in good lighting. Add front/side/back for a better read (optional). Used for AI physique analysis."
          >
            <div className="flex gap-2">
              {currentPreviews.map((src, i) => (
                <div
                  key={src}
                  className="relative h-24 w-24 border border-stone-700 bg-stone-800 overflow-hidden"
                >
                  <img
                    src={src}
                    alt={`Current photo ${i + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removePhoto("current", i)}
                    aria-label="Remove photo"
                    className="absolute top-0 right-0 h-11 w-11 flex items-start justify-end p-1 font-mono text-xs text-stone-200"
                  >
                    <span className="bg-stone-950/80 px-1.5 leading-5">×</span>
                  </button>
                </div>
              ))}
              {currentPreviews.length < 3 && (
                <div
                  onClick={() => currentRef.current?.click()}
                  className="border border-dashed border-stone-600 cursor-pointer flex items-center justify-center h-24 w-24 bg-stone-800 font-mono text-xs text-stone-500 text-center px-1"
                >
                  {currentPreviews.length === 0 ? "Tap to add" : "+ Add angle"}
                </div>
              )}
            </div>
            <input
              ref={currentRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFileChange(e, "current")}
            />
          </FormField>

          <FormField
            label="Goal Reference Photo"
            required
            hint="Any physique reference image — athlete, celebrity, or your own past photo. Add front/side/back for a better read (optional)."
          >
            <div className="flex gap-2">
              {goalPreviews.map((src, i) => (
                <div
                  key={src}
                  className="relative h-24 w-24 border border-stone-700 bg-stone-800 overflow-hidden"
                >
                  <img
                    src={src}
                    alt={`Goal photo ${i + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removePhoto("goal", i)}
                    aria-label="Remove photo"
                    className="absolute top-0 right-0 h-11 w-11 flex items-start justify-end p-1 font-mono text-xs text-stone-200"
                  >
                    <span className="bg-stone-950/80 px-1.5 leading-5">×</span>
                  </button>
                </div>
              ))}
              {goalPreviews.length < 3 && (
                <div
                  onClick={() => goalRef.current?.click()}
                  className="border border-dashed border-stone-600 cursor-pointer flex items-center justify-center h-24 w-24 bg-stone-800 font-mono text-xs text-stone-500 text-center px-1"
                >
                  {goalPreviews.length === 0 ? "Tap to add" : "+ Add angle"}
                </div>
              )}
            </div>
            <input
              ref={goalRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFileChange(e, "goal")}
            />
          </FormField>

        </div>

        {analyzing && (
          <div ref={indicatorRef}>
            <AIWaitIndicator
              messages={PHOTO_WAIT_MESSAGES}
              expectedMinSeconds={60}
              expectedMaxSeconds={90}
            />
          </div>
        )}
      </div>
    </div>
  );
}

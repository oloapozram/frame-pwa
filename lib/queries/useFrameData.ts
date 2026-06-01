"use client";
import { useQuery } from "@tanstack/react-query";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { getSignedUrl } from "@/lib/photo-storage";
import { subDays, formatISO, startOfDay } from "date-fns";
import type { PhotoEntry } from "@/lib/queries/usePhotos";
import type { WeightEntry } from "@/lib/queries/useWeight";
import type { BfRangeEntry } from "@/lib/frame-verdict";

export type PhysiqueAnalysisSummary = {
  id: string;
  photoId: string | null;
  bfRange: [number, number] | null;
  poseDriftFlag: boolean;
  createdAt: string;
};

export type FrameData = {
  currentPhoto: PhotoEntry | null;
  goalPhoto: PhotoEntry | null;
  currentAnalysis: PhysiqueAnalysisSummary | null;
  goalAnalysis: PhysiqueAnalysisSummary | null;
  weights: WeightEntry[];
  bfRanges: BfRangeEntry[];
  assessmentGap: {
    weightDelta: number;
    fatDelta: number;
    leanMassDelta: number;
    estimatedMonths: number;
  } | null;
  onboardingCreatedAt: string | null;
};

async function fetchFrameData(): Promise<FrameData> {
  const empty: FrameData = {
    currentPhoto: null,
    goalPhoto: null,
    currentAnalysis: null,
    goalAnalysis: null,
    weights: [],
    bfRanges: [],
    assessmentGap: null,
    onboardingCreatedAt: null,
  };

  if (IS_PLACEHOLDER) return empty;

  const sb = getBrowserSupabase();
  if (!sb) return empty;

  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return empty;

  const [photosRes, weightsRes, analysesRes, assessmentRes, onboardingRes] =
    await Promise.all([
      sb
        .from("photo_entries")
        .select("id, date, type, kind, storage_path")
        .eq("user_id", user.id)
        .in("kind", ["progress", "goal"])
        .order("date", { ascending: false }),

      sb
        .from("weight_entries")
        .select("id, date, weight, body_fat")
        .eq("user_id", user.id)
        .gte(
          "date",
          formatISO(startOfDay(subDays(new Date(), 90)), {
            representation: "date",
          })
        )
        .order("date", { ascending: true }),

      sb
        .from("physique_analyses")
        .select(
          "id, photo_id, analysis, pose_drift_flag, created_at"
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20),

      sb
        .from("realistic_assessments")
        .select("gap")
        .eq("user_id", user.id)
        // Filter to source='assess' — the v2 plan-gen route writes a
        // second row per user (source='generate-plan') at the same table;
        // FrameVerdict's gap math expects the assess-time row.
        .eq("source", "assess")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),

      sb
        .from("onboarding_state")
        .select("created_at")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

  // Photos: find latest progress and latest goal
  const photoRows = photosRes.data ?? [];
  const progressRow = photoRows.find((r) => r.kind === "progress") ?? null;
  const goalRow = photoRows.find((r) => r.kind === "goal") ?? null;

  const toPhotoEntry = async (
    row: (typeof photoRows)[0] | null
  ): Promise<PhotoEntry | null> => {
    if (!row) return null;
    return {
      id: row.id,
      date: row.date,
      type: row.type as PhotoEntry["type"],
      kind: row.kind as PhotoEntry["kind"],
      storagePath: row.storage_path,
      url: await getSignedUrl(row.storage_path),
    };
  };

  const [currentPhoto, goalPhoto] = await Promise.all([
    toPhotoEntry(progressRow),
    toPhotoEntry(goalRow),
  ]);

  // Weight entries
  const weights: WeightEntry[] = (weightsRes.data ?? []).map((r) => ({
    id: r.id,
    date: r.date,
    weight: Number(r.weight),
    bodyFat: r.body_fat != null ? Number(r.body_fat) : undefined,
  }));

  // Analyses: find latest for progress photo and goal photo
  const analyses = analysesRes.data ?? [];

  const toAnalysisSummary = (
    photoId: string | null
  ): PhysiqueAnalysisSummary | null => {
    if (!photoId) return null;
    const row = analyses.find((a) => a.photo_id === photoId);
    if (!row) return null;
    const analysis = row.analysis as Record<string, unknown> | null;
    let bfRange: [number, number] | null = null;
    if (
      analysis &&
      Array.isArray(analysis["currentBodyFatRange"]) &&
      analysis["currentBodyFatRange"].length === 2
    ) {
      const [lo, hi] = analysis["currentBodyFatRange"] as [number, number];
      bfRange = [lo, hi];
    }
    return {
      id: row.id,
      photoId: row.photo_id,
      bfRange,
      poseDriftFlag: row.pose_drift_flag ?? false,
      createdAt: row.created_at,
    };
  };

  const currentAnalysis = toAnalysisSummary(progressRow?.id ?? null);
  const goalAnalysis = toAnalysisSummary(goalRow?.id ?? null);

  // BF ranges for trajectory
  const bfRanges: BfRangeEntry[] = analyses
    .filter((a) => {
      const analysis = a.analysis as Record<string, unknown> | null;
      return (
        analysis &&
        Array.isArray(analysis["currentBodyFatRange"]) &&
        analysis["currentBodyFatRange"].length === 2
      );
    })
    .map((a) => ({
      date: a.created_at.slice(0, 10),
      bfRange: (a.analysis as Record<string, unknown>)[
        "currentBodyFatRange"
      ] as [number, number],
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  // Assessment gap
  type GapRow = { weightDelta: number; fatDelta: number; leanMassDelta: number; estimatedMonths: number };
  const assessmentGap =
    assessmentRes.data?.gap
      ? (assessmentRes.data.gap as GapRow)
      : null;

  const onboardingCreatedAt =
    (onboardingRes.data?.created_at as string | null | undefined) ?? null;

  return {
    currentPhoto,
    goalPhoto,
    currentAnalysis,
    goalAnalysis,
    weights,
    bfRanges,
    assessmentGap,
    onboardingCreatedAt,
  };
}

export function useFrameData() {
  return useQuery<FrameData>({
    queryKey: ["frameData"],
    queryFn: fetchFrameData,
    staleTime: 60_000,
  });
}

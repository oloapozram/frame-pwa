"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import { getBrowserSupabase } from "@/lib/supabase/client";
import type { UserBasicInfo, UserGoals, UserConstraints } from "@/lib/ai/types";

// ── Types ─────────────────────────────────────────────────────────────────────

export type OnboardingStep =
  | "basic"
  | "goals"
  | "constraints"
  | "photos"
  | "review"
  | "plan"
  | "complete";

export interface OnboardingPhotos {
  currentPhotoIds: string[];
  goalPhotoIds: string[];
  // Back-compat: first id of each slot, kept for any reader expecting the singular field
  currentPhotoId?: string;
  goalPhotoId?: string;
}

export interface OnboardingStateRow {
  userId: string;
  step: OnboardingStep;
  basicInfo?: UserBasicInfo;
  goals?: UserGoals;
  constraints?: UserConstraints;
  photos?: OnboardingPhotos;
  disclaimerAcceptedAt?: string;
  assessmentId?: string;
  programId?: string;
  updatedAt: string;
}

export type OnboardingPatch =
  | { field: "step"; value: OnboardingStep }
  | { field: "basicInfo"; value: UserBasicInfo }
  | { field: "goals"; value: UserGoals }
  | { field: "constraints"; value: UserConstraints }
  | { field: "photos"; value: Partial<OnboardingPhotos> }
  | { field: "disclaimerAcceptedAt"; value: string };

// ── Placeholder (localStorage) ────────────────────────────────────────────────

const LS_KEY = "frame.mock.onboarding";

function loadMock(): OnboardingStateRow | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveMock(state: OnboardingStateRow) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  } catch {
    // quota — ignore
  }
}

function defaultMock(): OnboardingStateRow {
  return {
    userId: "placeholder",
    step: "basic",
    updatedAt: new Date().toISOString(),
  };
}

async function fetchMock(): Promise<OnboardingStateRow | null> {
  return loadMock();
}

async function upsertMock(patch: OnboardingPatch): Promise<OnboardingStateRow> {
  const cur = loadMock() ?? defaultMock();
  const next = applyPatch(cur, patch);
  saveMock(next);
  return next;
}

// ── Supabase ──────────────────────────────────────────────────────────────────

async function fetchSupabase(): Promise<OnboardingStateRow | null> {
  const sb = getBrowserSupabase();
  if (!sb) return null;
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;

  const { data, error } = await sb
    .from("onboarding_state")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !data) return null;

  return {
    userId: data.user_id,
    step: data.step as OnboardingStep,
    basicInfo: data.basic_info ?? undefined,
    goals: data.goals ?? undefined,
    constraints: data.constraints ?? undefined,
    photos: data.photos ?? undefined,
    disclaimerAcceptedAt: data.disclaimer_accepted_at ?? undefined,
    assessmentId: data.assessment_id ?? undefined,
    programId: data.program_id ?? undefined,
    updatedAt: data.updated_at,
  };
}

async function upsertSupabase(patch: OnboardingPatch): Promise<OnboardingStateRow> {
  const sb = getBrowserSupabase();
  if (!sb) throw new Error("supabase not configured");
  const { data: { user } } = await sb.auth.getUser();
  if (!user) throw new Error("not authenticated");

  // Build the DB column patch
  const now = new Date().toISOString();
  const dbPatch: Record<string, unknown> = {
    user_id: user.id,
    updated_at: now,
  };

  if (patch.field === "step") dbPatch.step = patch.value;
  if (patch.field === "basicInfo") dbPatch.basic_info = patch.value;
  if (patch.field === "goals") dbPatch.goals = patch.value;
  if (patch.field === "constraints") dbPatch.constraints = patch.value;
  if (patch.field === "disclaimerAcceptedAt") dbPatch.disclaimer_accepted_at = patch.value;
  if (patch.field === "photos") {
    // Merge photos partial into existing
    const { data: cur } = await sb
      .from("onboarding_state")
      .select("photos")
      .eq("user_id", user.id)
      .maybeSingle();
    dbPatch.photos = { ...(cur?.photos ?? {}), ...patch.value };
  }

  const { data, error } = await sb
    .from("onboarding_state")
    .upsert(dbPatch, { onConflict: "user_id" })
    .select()
    .single();

  if (error || !data) throw new Error(error?.message ?? "upsert failed");

  return {
    userId: data.user_id,
    step: data.step as OnboardingStep,
    basicInfo: data.basic_info ?? undefined,
    goals: data.goals ?? undefined,
    constraints: data.constraints ?? undefined,
    photos: data.photos ?? undefined,
    disclaimerAcceptedAt: data.disclaimer_accepted_at ?? undefined,
    assessmentId: data.assessment_id ?? undefined,
    programId: data.program_id ?? undefined,
    updatedAt: data.updated_at,
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function applyPatch(cur: OnboardingStateRow, patch: OnboardingPatch): OnboardingStateRow {
  const now = new Date().toISOString();
  switch (patch.field) {
    case "step":
      return { ...cur, step: patch.value, updatedAt: now };
    case "basicInfo":
      return { ...cur, basicInfo: patch.value, updatedAt: now };
    case "goals":
      return { ...cur, goals: patch.value, updatedAt: now };
    case "constraints":
      return { ...cur, constraints: patch.value, updatedAt: now };
    case "photos":
      return {
        ...cur,
        photos: { ...(cur.photos ?? { currentPhotoIds: [], goalPhotoIds: [] }), ...patch.value },
        updatedAt: now,
      };
    case "disclaimerAcceptedAt":
      return { ...cur, disclaimerAcceptedAt: patch.value, updatedAt: now };
  }
}

// ── Public hooks ──────────────────────────────────────────────────────────────

export function useOnboarding() {
  return useQuery<OnboardingStateRow | null>({
    queryKey: ["onboarding"],
    queryFn: IS_PLACEHOLDER ? fetchMock : fetchSupabase,
    staleTime: 30_000,
  });
}

export function useSaveOnboarding() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: OnboardingPatch) => {
      if (IS_PLACEHOLDER) {
        return upsertMock(patch);
      }
      return upsertSupabase(patch);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["onboarding"] });
    },
  });
}

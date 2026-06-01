"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import { getBrowserSupabase } from "@/lib/supabase/client";

export type Settings = {
  protein_target: number;
  weight_goal: number;
  weight_unit: "kg" | "lb";
};

const SETTINGS_DEFAULT: Settings = {
  protein_target: 200,
  weight_goal: 85,
  weight_unit: "kg",
};

const LS_KEY = "frame.mock.settings";

function loadMockSettings(): Settings {
  if (typeof window === "undefined") return SETTINGS_DEFAULT;
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return SETTINGS_DEFAULT;
    return { ...SETTINGS_DEFAULT, ...JSON.parse(raw) };
  } catch {
    return SETTINGS_DEFAULT;
  }
}

async function fetchSettings(): Promise<Settings> {
  if (IS_PLACEHOLDER) {
    return loadMockSettings();
  }
  const supabase = getBrowserSupabase();
  if (!supabase) return SETTINGS_DEFAULT;
  const { data, error } = await supabase
    .from("user_settings")
    .select("protein_target, weight_goal, weight_unit")
    .maybeSingle();
  if (error || !data) return SETTINGS_DEFAULT;
  return data as Settings;
}

export function useSettings() {
  return useQuery<Settings>({
    queryKey: ["settings"],
    queryFn: fetchSettings,
    staleTime: 60_000,
  });
}

// dev #5: append useUpdateSettings mutation below — DO NOT rewrite this file

// dev #5 — useUpdateSettings mutation (DO NOT modify above this line)
export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<{ protein_target: number; weight_goal: number; weight_unit: "kg" | "lb" }>) => {
      if (IS_PLACEHOLDER) {
        const cur =
          JSON.parse(localStorage.getItem(LS_KEY) ?? "null") ??
          ({ protein_target: 200, weight_goal: 85, weight_unit: "kg" } as Settings);
        const next = { ...cur, ...patch };
        localStorage.setItem(LS_KEY, JSON.stringify(next));
        return next as Settings;
      }
      const sb = getBrowserSupabase();
      if (!sb) throw new Error("supabase not configured");
      const {
        data: { user },
      } = await sb.auth.getUser();
      if (!user) throw new Error("not authenticated");
      const { data, error } = await sb
        .from("user_settings")
        .upsert({ user_id: user.id, ...patch })
        .select()
        .single();
      if (error) throw error;
      return data as Settings;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["settings"] }),
  });
}

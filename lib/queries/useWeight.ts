"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { subWeeks, formatISO, startOfDay } from "date-fns";

export type WeightEntry = {
  id: string;
  date: string; // YYYY-MM-DD
  weight: number; // always stored kg
  bodyFat?: number;
};

const LS_KEY = "frame.mock.weight";

function seedIfEmpty(): WeightEntry[] {
  if (typeof window === "undefined") return [];

  const raw = localStorage.getItem(LS_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as WeightEntry[];
      if (parsed.length > 0) return parsed;
    } catch {
      // fall through to seed
    }
  }

  // Seed 4 entries across last 4 weeks
  const now = new Date();
  const seed: WeightEntry[] = [
    {
      id: crypto.randomUUID(),
      date: formatISO(startOfDay(subWeeks(now, 4)), { representation: "date" }),
      weight: 92.5,
    },
    {
      id: crypto.randomUUID(),
      date: formatISO(startOfDay(subWeeks(now, 3)), { representation: "date" }),
      weight: 91.8,
    },
    {
      id: crypto.randomUUID(),
      date: formatISO(startOfDay(subWeeks(now, 2)), { representation: "date" }),
      weight: 91.0,
    },
    {
      id: crypto.randomUUID(),
      date: formatISO(startOfDay(subWeeks(now, 1)), { representation: "date" }),
      weight: 90.4,
    },
  ];

  localStorage.setItem(LS_KEY, JSON.stringify(seed));
  return seed;
}

function loadMockWeight(): WeightEntry[] {
  if (typeof window === "undefined") return [];
  return seedIfEmpty();
}

function saveMockWeight(entries: WeightEntry[]): void {
  localStorage.setItem(LS_KEY, JSON.stringify(entries));
}

async function fetchWeight(): Promise<WeightEntry[]> {
  if (IS_PLACEHOLDER) {
    return loadMockWeight();
  }

  const supabase = getBrowserSupabase();
  if (!supabase) return [];

  const since = formatISO(startOfDay(subWeeks(new Date(), 12)), {
    representation: "date",
  });

  const { data, error } = await supabase
    .from("weight_entries")
    .select("id, date, weight, body_fat")
    .gte("date", since)
    .order("date", { ascending: true });

  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id,
    date: row.date,
    weight: Number(row.weight),
    bodyFat: row.body_fat != null ? Number(row.body_fat) : undefined,
  }));
}

export function useWeight() {
  return useQuery<WeightEntry[]>({
    queryKey: ["weight"],
    queryFn: fetchWeight,
    staleTime: 30_000,
  });
}

export type AddWeightInput = {
  date: string; // YYYY-MM-DD
  weight: number; // kg
  bodyFat?: number;
};

async function addWeightEntry(input: AddWeightInput): Promise<WeightEntry> {
  if (IS_PLACEHOLDER) {
    const existing = loadMockWeight();
    const newEntry: WeightEntry = {
      id: crypto.randomUUID(),
      date: input.date,
      weight: input.weight,
      bodyFat: input.bodyFat,
    };
    // Replace existing entry for same date if present
    const filtered = existing.filter((e) => e.date !== input.date);
    saveMockWeight([...filtered, newEntry]);
    return newEntry;
  }

  const supabase = getBrowserSupabase();
  if (!supabase) throw new Error("Supabase not available");

  const { data, error } = await supabase
    .from("weight_entries")
    .upsert(
      {
        date: input.date,
        weight: input.weight,
        body_fat: input.bodyFat ?? null,
      },
      { onConflict: "user_id,date" }
    )
    .select("id, date, weight, body_fat")
    .single();

  if (error || !data) throw new Error(error?.message ?? "Insert failed");

  return {
    id: data.id,
    date: data.date,
    weight: Number(data.weight),
    bodyFat: data.body_fat != null ? Number(data.body_fat) : undefined,
  };
}

export function useAddWeight() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: addWeightEntry,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["weight"] });
    },
  });
}

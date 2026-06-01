"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import { getBrowserSupabase } from "@/lib/supabase/client";

export type ProteinEntry = {
  id: string;
  date: string;
  item: string;
  grams: number;
  protein: number;
  time?: string;
};

export function isoDate(d: Date = new Date()): string {
  return format(d, "yyyy-MM-dd");
}

function lsKey(date: string) {
  return `frame.mock.protein.${date}`;
}

function loadMockEntries(date: string): ProteinEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(lsKey(date));
    if (!raw) return [];
    return JSON.parse(raw) as ProteinEntry[];
  } catch {
    return [];
  }
}

function saveMockEntries(date: string, entries: ProteinEntry[]) {
  localStorage.setItem(lsKey(date), JSON.stringify(entries));
}

async function fetchProteinEntries(date: string): Promise<ProteinEntry[]> {
  if (IS_PLACEHOLDER) {
    return loadMockEntries(date);
  }
  const supabase = getBrowserSupabase();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("protein_entries")
    .select("id, date, item, grams, protein, time")
    .eq("date", date)
    .order("created_at", { ascending: true });
  if (error || !data) return [];
  return data as ProteinEntry[];
}

export function useProteinEntries(date: string) {
  return useQuery<ProteinEntry[]>({
    queryKey: ["protein", date],
    queryFn: () => fetchProteinEntries(date),
    staleTime: 10_000,
  });
}

export type AddProteinInput = {
  item: string;
  grams: number;
  protein: number;
  time?: string;
};

export function useAddProtein(date: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: AddProteinInput) => {
      if (IS_PLACEHOLDER) {
        const entries = loadMockEntries(date);
        const entry: ProteinEntry = {
          id: crypto.randomUUID(),
          date,
          item: input.item,
          grams: input.grams,
          protein: input.protein,
          time: input.time,
        };
        saveMockEntries(date, [...entries, entry]);
        return entry;
      }
      const supabase = getBrowserSupabase();
      if (!supabase) throw new Error("No supabase client");
      const { data, error } = await supabase
        .from("protein_entries")
        .insert({ date, ...input })
        .select()
        .single();
      if (error) throw error;
      return data as ProteinEntry;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["protein", date] });
    },
  });
}

export function useDeleteProtein(date: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (IS_PLACEHOLDER) {
        const entries = loadMockEntries(date);
        saveMockEntries(date, entries.filter((e) => e.id !== id));
        return;
      }
      const supabase = getBrowserSupabase();
      if (!supabase) throw new Error("No supabase client");
      const { error } = await supabase
        .from("protein_entries")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["protein", date] });
    },
  });
}

"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import { getBrowserSupabase } from "@/lib/supabase/client";

export interface SetLog {
  id: string;
  exerciseId: string;
  date: string;
  setNumber: number;
  weight: number;
  reps: number;
  done: boolean;
  mesocycleId?: string;
}

const storageKey = (date: string) => `frame.mock.setLogs.${date}`;

function readStorage(date: string): SetLog[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(sessionStorage.getItem(storageKey(date)) ?? "[]");
  } catch {
    return [];
  }
}

function writeStorage(date: string, logs: SetLog[]) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(storageKey(date), JSON.stringify(logs));
}

// ── placeholder helpers ──────────────────────────────────────────────────────

function placeholderFetch(date: string): SetLog[] {
  return readStorage(date);
}

/** Most-recent date carrying a done set, scanned across all stored days. */
export function placeholderLastLoggedDate(): string | null {
  if (typeof window === "undefined") return null;
  const prefix = "frame.mock.setLogs.";
  let latest: string | null = null;
  for (let i = 0; i < sessionStorage.length; i++) {
    const key = sessionStorage.key(i);
    if (!key?.startsWith(prefix)) continue;
    let logs: SetLog[] = [];
    try {
      logs = JSON.parse(sessionStorage.getItem(key) ?? "[]");
    } catch {
      continue;
    }
    if (!logs.some((l) => l.done)) continue;
    const date = key.slice(prefix.length);
    if (!latest || date > latest) latest = date;
  }
  return latest;
}

function placeholderUpsert(log: SetLog, date: string): SetLog[] {
  const logs = readStorage(date);
  const idx = logs.findIndex(
    (l) => l.exerciseId === log.exerciseId && l.setNumber === log.setNumber
  );
  if (idx === -1) {
    logs.push(log);
  } else {
    logs[idx] = log;
  }
  writeStorage(date, logs);
  return logs;
}

function placeholderDelete(date: string, exerciseIds: string[]): SetLog[] {
  const logs = readStorage(date).filter(
    (l) => !exerciseIds.includes(l.exerciseId)
  );
  writeStorage(date, logs);
  return logs;
}

// ── supabase helpers ─────────────────────────────────────────────────────────

async function supabaseFetch(date: string): Promise<SetLog[]> {
  const supabase = getBrowserSupabase();
  if (!supabase) return placeholderFetch(date);
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return placeholderFetch(date);
  const { data, error } = await supabase
    .from("set_logs")
    .select("id, exercise_id, date, set_number, weight, reps, done")
    .eq("user_id", userData.user.id)
    .eq("date", date);
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id,
    exerciseId: r.exercise_id,
    date: r.date,
    setNumber: r.set_number,
    weight: Number(r.weight),
    reps: r.reps,
    done: r.done,
  }));
}

/** Most-recent date with at least one done set, across all dates. */
async function supabaseLastLoggedDate(): Promise<string | null> {
  const supabase = getBrowserSupabase();
  if (!supabase) return placeholderLastLoggedDate();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return placeholderLastLoggedDate();
  const { data, error } = await supabase
    .from("set_logs")
    .select("date")
    .eq("user_id", userData.user.id)
    .eq("done", true)
    .order("date", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.date ?? null;
}

async function supabaseUpsert(log: SetLog): Promise<void> {
  const supabase = getBrowserSupabase();
  if (!supabase) return;
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return;
  const { error } = await supabase.from("set_logs").upsert(
    {
      id: log.id,
      user_id: userData.user.id,
      exercise_id: log.exerciseId,
      date: log.date,
      set_number: log.setNumber,
      weight: log.weight,
      reps: log.reps,
      done: log.done,
      mesocycle_id: log.mesocycleId ?? null,
    },
    { onConflict: "id" }
  );
  if (error) throw error;
}

async function supabaseDeleteDay(
  date: string,
  exerciseIds: string[]
): Promise<void> {
  const supabase = getBrowserSupabase();
  if (!supabase) return;
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return;
  const { error } = await supabase
    .from("set_logs")
    .delete()
    .eq("user_id", userData.user.id)
    .eq("date", date)
    .in("exercise_id", exerciseIds);
  if (error) throw error;
}

// ── public hooks ─────────────────────────────────────────────────────────────

export function useSetLogs(date: string) {
  return useQuery<SetLog[]>({
    queryKey: ["setLogs", date],
    queryFn: () =>
      IS_PLACEHOLDER ? placeholderFetch(date) : supabaseFetch(date),
    staleTime: 0,
  });
}

/** Most-recent date the user logged a done set (any day). Powers missed-week detection. */
export function useLastLoggedDate() {
  return useQuery<string | null>({
    queryKey: ["setLogs", "lastLoggedDate"],
    queryFn: () =>
      IS_PLACEHOLDER ? placeholderLastLoggedDate() : supabaseLastLoggedDate(),
    staleTime: 0,
  });
}

export function useUpsertSetLog(date: string) {
  const qc = useQueryClient();
  return useMutation<void, Error, SetLog>({
    mutationFn: async (log) => {
      if (IS_PLACEHOLDER) {
        placeholderUpsert(log, date);
      } else {
        const supabase = getBrowserSupabase();
        const { data: userData } = await supabase!.auth.getUser();
        if (!userData.user) {
          placeholderUpsert(log, date);
        } else {
          await supabaseUpsert(log);
        }
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["setLogs", date] }),
  });
}

export function useResetDay(date: string, exerciseIds: string[]) {
  const qc = useQueryClient();
  return useMutation<void, Error, void>({
    mutationFn: async () => {
      if (IS_PLACEHOLDER) {
        placeholderDelete(date, exerciseIds);
      } else {
        const supabase = getBrowserSupabase();
        const { data: userData } = await supabase!.auth.getUser();
        if (!userData.user) {
          placeholderDelete(date, exerciseIds);
        } else {
          await supabaseDeleteDay(date, exerciseIds);
        }
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["setLogs", date] }),
  });
}

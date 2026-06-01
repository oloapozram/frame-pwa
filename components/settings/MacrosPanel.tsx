"use client";

import { useEffect, useState } from "react";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { IS_PLACEHOLDER } from "@/lib/placeholder";

interface MacrosRow {
  training_calories: number;
  training_protein: number;
  training_carbs: number;
  training_fat: number;
  rest_calories: number;
  rest_protein: number;
  rest_carbs: number;
  rest_fat: number;
  anchors: Array<{ name: string; macros: Record<string, unknown> }>;
}

type LoadState =
  | { phase: "loading" }
  | { phase: "empty" }
  | { phase: "ready"; row: MacrosRow };

export default function MacrosPanel() {
  const [state, setState] = useState<LoadState>({ phase: "loading" });

  useEffect(() => {
    let cancelled = false;
    if (IS_PLACEHOLDER) {
      setState({ phase: "empty" });
      return;
    }

    async function load() {
      const sb = getBrowserSupabase();
      if (!sb) {
        if (!cancelled) setState({ phase: "empty" });
        return;
      }

      const {
        data: { user },
      } = await sb.auth.getUser();
      if (!user) {
        if (!cancelled) setState({ phase: "empty" });
        return;
      }

      // Find active program for this user
      const { data: program } = await sb
        .from("programs")
        .select("id")
        .eq("user_id", user.id)
        .eq("active", true)
        .maybeSingle();

      if (!program) {
        if (!cancelled) setState({ phase: "empty" });
        return;
      }

      // Macros row keyed by program_id (RLS gates by program ownership)
      const { data: macros } = await sb
        .from("program_macros")
        .select(
          "training_calories, training_protein, training_carbs, training_fat, rest_calories, rest_protein, rest_carbs, rest_fat, anchors"
        )
        .eq("program_id", program.id)
        .maybeSingle();

      if (cancelled) return;
      if (!macros) {
        setState({ phase: "empty" });
        return;
      }
      setState({ phase: "ready", row: macros as MacrosRow });
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.phase === "loading") {
    return (
      <div className="bg-stone-900 border border-stone-800 p-4">
        <p className="font-mono text-xs text-stone-500">Loading macros…</p>
      </div>
    );
  }

  if (state.phase === "empty") {
    return (
      <div className="bg-stone-900 border border-stone-800 p-4">
        <p className="font-display tracking-widest text-xs text-stone-500 uppercase mb-2">
          Program Macros
        </p>
        <p className="font-mono text-xs text-stone-500 leading-relaxed">
          No active program with macros yet. This panel will populate once
          you finish onboarding.
        </p>
      </div>
    );
  }

  const r = state.row;
  return (
    <div className="bg-stone-900 border border-stone-800 p-4 space-y-4">
      <div>
        <p className="font-display tracking-widest text-xs text-stone-500 uppercase">
          Program Macros
        </p>
        <p className="font-mono text-[11px] text-stone-600 mt-0.5 leading-relaxed">
          this comes from your current program
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-stone-950 border border-stone-800 p-3">
          <p className="font-display tracking-widest text-[10px] text-stone-500 uppercase mb-2">
            Training Day
          </p>
          <p className="font-display tracking-widest text-xl text-stone-100 leading-none">
            {r.training_calories}
            <span className="text-xs text-stone-500 ml-1">kcal</span>
          </p>
          <ul className="mt-2 space-y-1">
            <li className="flex justify-between font-mono text-xs">
              <span className="text-stone-500">P</span>
              <span className="text-brand">{r.training_protein}g</span>
            </li>
            <li className="flex justify-between font-mono text-xs">
              <span className="text-stone-500">C</span>
              <span className="text-stone-200">{r.training_carbs}g</span>
            </li>
            <li className="flex justify-between font-mono text-xs">
              <span className="text-stone-500">F</span>
              <span className="text-stone-200">{r.training_fat}g</span>
            </li>
          </ul>
        </div>

        <div className="bg-stone-950 border border-stone-800 p-3">
          <p className="font-display tracking-widest text-[10px] text-stone-500 uppercase mb-2">
            Rest Day
          </p>
          <p className="font-display tracking-widest text-xl text-stone-100 leading-none">
            {r.rest_calories}
            <span className="text-xs text-stone-500 ml-1">kcal</span>
          </p>
          <ul className="mt-2 space-y-1">
            <li className="flex justify-between font-mono text-xs">
              <span className="text-stone-500">P</span>
              <span className="text-brand">{r.rest_protein}g</span>
            </li>
            <li className="flex justify-between font-mono text-xs">
              <span className="text-stone-500">C</span>
              <span className="text-stone-200">{r.rest_carbs}g</span>
            </li>
            <li className="flex justify-between font-mono text-xs">
              <span className="text-stone-500">F</span>
              <span className="text-stone-200">{r.rest_fat}g</span>
            </li>
          </ul>
        </div>
      </div>

      {r.anchors && r.anchors.length > 0 && (
        <div className="border-t border-stone-800 pt-3">
          <p className="font-display tracking-widest text-[10px] text-stone-500 uppercase mb-2">
            Anchors
          </p>
          <ul className="space-y-1">
            {r.anchors.map((a, i) => (
              <li
                key={`${a.name}-${i}`}
                className="font-mono text-xs text-stone-300"
              >
                {a.name}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

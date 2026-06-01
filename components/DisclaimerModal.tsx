"use client";

import { useState } from "react";
import { getBrowserSupabase } from "@/lib/supabase/client";

interface DisclaimerModalProps {
  userId: string;
  onAccepted: () => void;
}

export default function DisclaimerModal({ userId, onAccepted }: DisclaimerModalProps) {
  const [loading, setLoading] = useState(false);

  async function handleAccept() {
    setLoading(true);
    const supabase = getBrowserSupabase();
    if (supabase) {
      await supabase.from("onboarding_state").upsert(
        {
          user_id: userId,
          disclaimer_accepted_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );
    }
    setLoading(false);
    onAccepted();
  }

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/90 flex items-end sm:items-center justify-center px-4 pb-4 sm:pb-0">
      <div className="bg-stone-900 border border-stone-800 w-full max-w-md p-6 space-y-4">
        <h2 className="font-display text-xl tracking-widest text-white uppercase">
          Before you begin
        </h2>

        <p className="font-mono text-xs text-stone-400 leading-relaxed">
          Frame uses AI to analyze your photos and generate training plans. This
          is{" "}
          <span className="text-orange-500 font-semibold">NOT medical advice</span>
          . AI assessments are estimates, not measurements.
        </p>

        <p className="font-mono text-xs text-stone-400 leading-relaxed">
          Consult a doctor before starting any new exercise program, especially
          if you have injuries or medical conditions.
        </p>

        <p className="font-mono text-xs text-stone-400 leading-relaxed">
          By tapping{" "}
          <span className="text-white">ACCEPT</span> you acknowledge this and
          agree to use the AI-generated guidance as a starting point — not a
          substitute for professional medical or fitness advice.
        </p>

        <button
          onClick={handleAccept}
          disabled={loading}
          className="w-full bg-orange-500 text-stone-950 font-display text-sm uppercase tracking-widest py-3 mt-2 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {loading ? "Saving..." : "I understand and accept"}
        </button>
      </div>
    </div>
  );
}

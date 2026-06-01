"use client";

import { useState } from "react";
import { format } from "date-fns";
import { useAddWeight } from "@/lib/queries/useWeight";
import { toast } from "sonner";

type Props = {
  onClose: () => void;
  unit: "kg" | "lb";
};

export default function AddWeightModal({ onClose, unit }: Props) {
  const today = format(new Date(), "yyyy-MM-dd");
  const [date, setDate] = useState(today);
  const [weightInput, setWeightInput] = useState("");
  const [bfInput, setBfInput] = useState("");

  const { mutate, isPending } = useAddWeight();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const displayVal = parseFloat(weightInput);
    if (isNaN(displayVal) || displayVal <= 0) {
      toast.error("Enter a valid weight");
      return;
    }

    // Always store in kg
    const weightKg = unit === "lb" ? displayVal / 2.20462 : displayVal;
    const bf = bfInput ? parseFloat(bfInput) : undefined;

    mutate(
      { date, weight: Math.round(weightKg * 100) / 100, bodyFat: bf },
      {
        onSuccess: () => {
          toast.success("Weight logged");
          onClose();
        },
        onError: () => {
          toast.error("Failed to save");
        },
      }
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70">
      <div className="w-full max-w-md bg-stone-950 border-t border-stone-800 p-6 pb-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-display text-xl tracking-widest text-white">LOG WEIGHT</h2>
          <button
            onClick={onClose}
            className="text-stone-500 font-mono text-lg w-8 h-8 flex items-center justify-center"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="block font-display text-xs tracking-widest text-stone-400 mb-1">
              DATE
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-stone-900 border border-stone-700 text-white font-mono px-3 py-2 text-sm focus:outline-none focus:border-brand"
            />
          </div>

          <div>
            <label className="block font-display text-xs tracking-widest text-stone-400 mb-1">
              WEIGHT ({unit.toUpperCase()})
            </label>
            <input
              type="number"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              placeholder={unit === "kg" ? "90.5" : "199.5"}
              step="0.1"
              min="1"
              className="w-full bg-stone-900 border border-stone-700 text-white font-mono px-3 py-2 text-sm focus:outline-none focus:border-brand"
              autoFocus
            />
          </div>

          <div>
            <label className="block font-display text-xs tracking-widest text-stone-400 mb-1">
              BODY FAT % <span className="text-stone-600">(optional)</span>
            </label>
            <input
              type="number"
              value={bfInput}
              onChange={(e) => setBfInput(e.target.value)}
              placeholder="15.0"
              step="0.1"
              min="1"
              max="60"
              className="w-full bg-stone-900 border border-stone-700 text-white font-mono px-3 py-2 text-sm focus:outline-none focus:border-brand"
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full bg-brand text-stone-950 font-display tracking-widest py-3 text-lg mt-2 disabled:opacity-50"
          >
            {isPending ? "SAVING..." : "SAVE"}
          </button>
        </form>
      </div>
    </div>
  );
}

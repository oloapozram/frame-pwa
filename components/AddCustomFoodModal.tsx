"use client";
import { useState, type FormEvent } from "react";

export type CustomFoodInput = {
  item: string;
  grams: number;
  protein: number;
  time?: string;
};

type Props = {
  onSave: (input: CustomFoodInput) => void;
  onClose: () => void;
};

export default function AddCustomFoodModal({ onSave, onClose }: Props) {
  const [item, setItem] = useState("");
  const [grams, setGrams] = useState("");
  const [protein, setProtein] = useState("");
  const [time, setTime] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const g = parseFloat(grams);
    const p = parseFloat(protein);
    if (!item.trim() || isNaN(g) || isNaN(p) || g <= 0 || p <= 0) return;
    onSave({
      item: item.trim(),
      grams: g,
      protein: p,
      time: time || undefined,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/95"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-stone-900 border border-stone-800 p-6 max-w-sm w-full mx-4">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display text-xl tracking-widest uppercase text-white">
            Add Custom
          </h2>
          <button
            onClick={onClose}
            className="font-mono text-stone-400 hover:text-white text-lg leading-none"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="font-mono text-xs text-stone-500 uppercase tracking-widest block mb-1">
              Food name *
            </label>
            <input
              type="text"
              value={item}
              onChange={(e) => setItem(e.target.value)}
              placeholder="e.g. Grilled tilapia"
              required
              className="w-full bg-stone-950 border border-stone-700 text-white font-mono text-sm px-3 py-2 outline-none focus:border-brand placeholder:text-stone-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-mono text-xs text-stone-500 uppercase tracking-widest block mb-1">
                Grams *
              </label>
              <input
                type="number"
                min="1"
                step="any"
                value={grams}
                onChange={(e) => setGrams(e.target.value)}
                placeholder="150"
                required
                className="w-full bg-stone-950 border border-stone-700 text-white font-mono text-sm px-3 py-2 outline-none focus:border-brand placeholder:text-stone-600"
              />
            </div>
            <div>
              <label className="font-mono text-xs text-stone-500 uppercase tracking-widest block mb-1">
                Protein g *
              </label>
              <input
                type="number"
                min="0.1"
                step="any"
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
                placeholder="35"
                required
                className="w-full bg-stone-950 border border-stone-700 text-white font-mono text-sm px-3 py-2 outline-none focus:border-brand placeholder:text-stone-600"
              />
            </div>
          </div>

          <div>
            <label className="font-mono text-xs text-stone-500 uppercase tracking-widest block mb-1">
              Time (optional)
            </label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full bg-stone-950 border border-stone-700 text-white font-mono text-sm px-3 py-2 outline-none focus:border-brand"
            />
          </div>

          <button
            type="submit"
            className="mt-2 bg-brand text-white font-display tracking-widest uppercase text-sm py-3 hover:bg-brand-600 active:opacity-80"
          >
            SAVE
          </button>
        </form>
      </div>
    </div>
  );
}

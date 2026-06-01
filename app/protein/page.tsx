"use client";
import { useState } from "react";
import { COMMON_FOODS, type Food } from "@/lib/foods";
import ProteinRing from "@/components/ProteinRing";
import ProteinTile from "@/components/ProteinTile";
import AddCustomFoodModal from "@/components/AddCustomFoodModal";
import type { CustomFoodInput } from "@/components/AddCustomFoodModal";
import { useSettings } from "@/lib/queries/useSettings";
import {
  useProteinEntries,
  useAddProtein,
  useDeleteProtein,
  isoDate,
} from "@/lib/queries/useProtein";

const TODAY = isoDate();

export default function ProteinPage() {
  const [modalOpen, setModalOpen] = useState(false);

  const { data: settings } = useSettings();
  const target = settings?.protein_target ?? 200;

  const { data: entries = [] } = useProteinEntries(TODAY);
  const addMutation = useAddProtein(TODAY);
  const deleteMutation = useDeleteProtein(TODAY);

  const current = entries.reduce((sum, e) => sum + e.protein, 0);

  function handleTileAdd(food: Food) {
    addMutation.mutate({
      item: food.name,
      grams: food.grams,
      protein: food.protein,
    });
  }

  function handleCustomSave(input: CustomFoodInput) {
    addMutation.mutate(input);
    setModalOpen(false);
  }

  function handleDelete(id: string) {
    deleteMutation.mutate(id);
  }

  return (
    <div className="max-w-md mx-auto p-4 pb-24">
      {/* Ring */}
      <ProteinRing current={Math.round(current)} target={target} />

      {/* Quick-add tiles */}
      <div className="grid grid-cols-2 gap-2 mb-4">
        {COMMON_FOODS.map((food) => (
          <ProteinTile key={food.id} food={food} onAdd={handleTileAdd} />
        ))}
      </div>

      {/* Custom add button */}
      <button
        onClick={() => setModalOpen(true)}
        className="w-full border border-stone-700 text-stone-400 font-display text-sm tracking-widest uppercase py-3 hover:border-brand hover:text-brand transition-colors mb-6"
      >
        + ADD CUSTOM
      </button>

      {/* Day log */}
      {entries.length > 0 && (
        <div>
          <p className="font-mono text-xs text-stone-500 uppercase tracking-widest mb-2">
            Today&apos;s log
          </p>
          <ul className="flex flex-col gap-1">
            {entries.map((entry) => (
              <li
                key={entry.id}
                className="flex items-center justify-between bg-stone-900 border border-stone-800 px-3 py-2"
              >
                <div className="flex-1 min-w-0 mr-3">
                  <span className="font-mono text-sm text-stone-200 truncate block">
                    {entry.item}
                  </span>
                  {entry.time && (
                    <span className="font-mono text-xs text-stone-500">
                      {entry.time}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-sm text-brand font-bold">
                    {entry.protein}g
                  </span>
                  <button
                    onClick={() => handleDelete(entry.id)}
                    className="font-mono text-stone-600 hover:text-white text-sm leading-none"
                    aria-label={`Remove ${entry.item}`}
                  >
                    ✕
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Custom food modal */}
      {modalOpen && (
        <AddCustomFoodModal
          onSave={handleCustomSave}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}

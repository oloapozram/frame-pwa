"use client";
import { useState } from "react";
import type { Food } from "@/lib/foods";

type Props = {
  food: Food;
  onAdd: (food: Food) => void;
};

const FOOD_EMOJIS: Record<string, string> = {
  whey: "🥛",
  casein: "🥛",
  chicken: "🍗",
  beef: "🥩",
  salmon: "🐟",
  tuna: "🐟",
  egg: "🥚",
  "egg-white": "🥚",
  cottage: "🧀",
  "greek-yog": "🍦",
};

function foodEmoji(id: string): string {
  return FOOD_EMOJIS[id] ?? id[0].toUpperCase();
}

export default function ProteinTile({ food, onAdd }: Props) {
  const [active, setActive] = useState(false);

  function handleTap() {
    setActive(true);
    onAdd(food);
    setTimeout(() => setActive(false), 300);
  }

  const emoji = foodEmoji(food.id);
  const isEmoji = emoji.length > 1 || emoji.charCodeAt(0) > 127;

  return (
    <button
      onClick={handleTap}
      className={`relative flex flex-col justify-between p-3 bg-stone-900 border transition-colors select-none active:scale-95 ${
        active ? "border-brand" : "border-stone-800"
      }`}
      style={{ minHeight: 88 }}
    >
      <span className="text-2xl leading-none">
        {isEmoji ? emoji : (
          <span className="font-display text-xl text-stone-400">{emoji}</span>
        )}
      </span>
      <div className="mt-2">
        <p className="font-mono text-xs text-stone-300 leading-tight line-clamp-2">
          {food.name}
        </p>
        <span className="inline-block mt-1 font-mono text-xs text-brand font-bold">
          +{food.protein}g
        </span>
      </div>
    </button>
  );
}

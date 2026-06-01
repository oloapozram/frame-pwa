"use client";

import type { MacrosData } from "@/lib/ai/types";

interface MacrosCardProps {
  macros: MacrosData;
}

function MacroColumn({
  label,
  targets,
}: {
  label: string;
  targets: { calories: number; protein: number; carbs: number; fat: number };
}) {
  return (
    <div className="bg-stone-900 border border-stone-800 p-4">
      <p className="font-display tracking-widest text-xs text-stone-500 uppercase mb-3">
        {label}
      </p>
      <p className="font-display tracking-widest text-3xl text-stone-100 leading-none">
        {targets.calories}
        <span className="text-base text-stone-500 ml-1">kcal</span>
      </p>
      <dl className="mt-4 space-y-2">
        <div className="flex items-baseline justify-between">
          <dt className="font-display tracking-widest text-xs text-stone-500 uppercase">
            Protein
          </dt>
          <dd className="font-mono text-sm text-brand">{targets.protein}g</dd>
        </div>
        <div className="flex items-baseline justify-between">
          <dt className="font-display tracking-widest text-xs text-stone-500 uppercase">
            Carbs
          </dt>
          <dd className="font-mono text-sm text-stone-200">{targets.carbs}g</dd>
        </div>
        <div className="flex items-baseline justify-between">
          <dt className="font-display tracking-widest text-xs text-stone-500 uppercase">
            Fat
          </dt>
          <dd className="font-mono text-sm text-stone-200">{targets.fat}g</dd>
        </div>
      </dl>
    </div>
  );
}

export default function MacrosCard({ macros }: MacrosCardProps) {
  return (
    <div className="space-y-4 px-4 pb-4">
      <p className="font-display tracking-widest text-xs text-stone-500 uppercase">
        Macros
      </p>

      <div className="grid grid-cols-2 gap-3">
        <MacroColumn label="Training Day" targets={macros.trainingDay} />
        <MacroColumn label="Rest Day" targets={macros.restDay} />
      </div>

      {macros.anchors.length > 0 && (
        <div className="bg-stone-900 border border-stone-800 p-4">
          <p className="font-display tracking-widest text-xs text-stone-500 uppercase mb-3">
            Meal Anchors
          </p>
          <ul className="space-y-2">
            {macros.anchors.map((a, i) => (
              <li
                key={`${a.name}-${i}`}
                className="flex flex-col gap-1 border-b border-stone-800 last:border-b-0 pb-2 last:pb-0"
              >
                <span className="font-mono text-sm text-stone-200">{a.name}</span>
                {a.macros && Object.keys(a.macros).length > 0 && (
                  <span className="font-mono text-xs text-stone-500">
                    {Object.entries(a.macros)
                      .map(([k, v]) => `${k}: ${String(v)}`)
                      .join("  ·  ")}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

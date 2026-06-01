"use client";

const DAYS = [
  { key: "mon", label: "MON" },
  { key: "tue", label: "TUE" },
  { key: "thu", label: "THU" },
  { key: "fri", label: "FRI" },
] as const;

type DayKey = "mon" | "tue" | "thu" | "fri";

interface DayTabsProps {
  activeDay: DayKey;
  onSelect: (day: DayKey) => void;
  onReset: () => void;
}

export default function DayTabs({ activeDay, onSelect, onReset }: DayTabsProps) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <div className="grid grid-cols-4 flex-1">
        {DAYS.map((d) => (
          <button
            key={d.key}
            onClick={() => onSelect(d.key)}
            className={`py-3 text-xs font-display tracking-widest border border-stone-800 ${
              activeDay === d.key
                ? "bg-brand text-stone-950"
                : "bg-stone-900 text-stone-500"
            }`}
          >
            {d.label}
          </button>
        ))}
      </div>
      <button
        onClick={onReset}
        className="px-3 py-3 text-xs font-display tracking-widest text-stone-400 border border-stone-700 bg-stone-900 whitespace-nowrap"
      >
        RESET
      </button>
    </div>
  );
}

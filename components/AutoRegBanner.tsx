"use client";

interface AutoRegBannerProps {
  suggestedDrop: number;
  onAccept: (dropWeight: number) => void;
  onDismiss: () => void;
}

export default function AutoRegBanner({
  suggestedDrop,
  onAccept,
  onDismiss,
}: AutoRegBannerProps) {
  return (
    <div
      className="border border-stone-800 bg-stone-900 px-4 py-3 mb-2"
      style={{ borderLeftColor: "var(--note)", borderLeftWidth: "2px" }}
    >
      <p className="font-mono text-xs text-stone-300 mb-3">
        Load feels heavy today. Drop to {suggestedDrop}kg for the rest of this lift?
      </p>
      <div className="flex gap-2">
        <button
          onClick={() => onAccept(suggestedDrop)}
          className="px-3 py-2 bg-brand text-stone-950 font-mono text-xs tracking-widest uppercase min-h-[44px] flex items-center"
        >
          ACCEPT
        </button>
        <button
          onClick={onDismiss}
          className="px-3 py-2 bg-stone-700 text-stone-300 font-mono text-xs tracking-widest uppercase min-h-[44px] flex items-center"
        >
          DISMISS
        </button>
      </div>
    </div>
  );
}

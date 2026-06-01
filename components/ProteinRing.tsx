"use client";

type Props = {
  current: number;
  target: number;
};

const SIZE = 220;
const STROKE = 14;
const R = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * R;

export default function ProteinRing({ current, target }: Props) {
  const pct = target > 0 ? Math.min(current / target, 1) : 0;
  const offset = CIRCUMFERENCE * (1 - pct);
  const done = current >= target;
  const remaining = Math.max(target - current, 0);
  const percentLabel = Math.round(pct * 100);

  return (
    <div className="flex flex-col items-center gap-2 py-4">
      <div className="relative" style={{ width: SIZE, height: SIZE }}>
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          style={{ transform: "rotate(-90deg)" }}
        >
          {/* Background ring */}
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            fill="none"
            stroke="#292524" /* stone-800 */
            strokeWidth={STROKE}
          />
          {/* Progress ring */}
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            fill="none"
            stroke="#ff4d00"
            strokeWidth={STROKE}
            strokeLinecap="butt"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={done ? 0 : offset}
            style={{ transition: "stroke-dashoffset 0.5s ease" }}
          />
        </svg>

        {/* Center text — un-rotate back */}
        <div
          className="absolute inset-0 flex flex-col items-center justify-center"
          aria-label={`${current} of ${target} grams`}
        >
          {done ? (
            <>
              <span className="font-display text-6xl text-brand leading-none">
                {current}
              </span>
              <span className="font-mono text-sm text-brand mt-1">
                ✓ TARGET HIT
              </span>
            </>
          ) : (
            <>
              <span className="font-display text-6xl text-white leading-none">
                {current}
              </span>
              <span className="font-mono text-sm text-stone-400 mt-1">
                / {target}g
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex gap-6 text-center">
        <div>
          <p className="font-mono text-xl text-white">{remaining}g</p>
          <p className="font-mono text-xs text-stone-500 uppercase tracking-widest">
            remaining
          </p>
        </div>
        <div>
          <p className="font-mono text-xl text-white">{percentLabel}%</p>
          <p className="font-mono text-xs text-stone-500 uppercase tracking-widest">
            complete
          </p>
        </div>
      </div>
    </div>
  );
}

"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";
import { topLiftTrend, type CycleLog, type CycleExercise } from "@/lib/cycle-stats";

interface Props {
  logs: CycleLog[];
  exercises: CycleExercise[];
  startDate?: string;
}

// Stone-scale strokes — single orange reserved for the top lift only.
const STROKES = ["#ff4d00", "#d6d3d1", "#78716c"];

/**
 * Estimated-1RM trend over the mesocycle weeks for the top 3 lifts.
 * Thin — selection + bucketing live in cycle-stats.topLiftTrend.
 */
export default function TopLiftsTrend({ logs, exercises, startDate }: Props) {
  const { lifts, points } = topLiftTrend(logs, exercises, 3, startDate);

  return (
    <div className="mx-4 mb-4 border border-stone-800 bg-stone-900 px-3 py-2">
      <p className="font-mono text-[10px] text-stone-600 tracking-widest mb-2">
        top lifts · est 1rm
      </p>
      {lifts.length === 0 ? (
        <p className="font-mono text-[10px] text-stone-600 tracking-widest py-2">
          no logged sets yet
        </p>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={140}>
            <LineChart data={points} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#292524" vertical={false} />
              <XAxis
                dataKey="week"
                tick={{ fill: "#78716c", fontSize: 10, fontFamily: "JetBrains Mono" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={["auto", "auto"]}
                tick={{ fill: "#78716c", fontSize: 10, fontFamily: "JetBrains Mono" }}
                axisLine={false}
                tickLine={false}
                width={36}
              />
              {lifts.map((lift, i) => (
                <Line
                  key={lift.exerciseId}
                  type="monotone"
                  dataKey={lift.exerciseId}
                  name={lift.name}
                  stroke={STROKES[i % STROKES.length]}
                  strokeWidth={i === 0 ? 2 : 1.5}
                  dot={false}
                  activeDot={false}
                  connectNulls
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
            {lifts.map((lift, i) => (
              <span
                key={lift.exerciseId}
                className="font-mono text-[9px] tracking-widest uppercase"
                style={{ color: STROKES[i % STROKES.length] }}
              >
                {lift.name}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

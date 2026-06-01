"use client";

import { useEffect, useState } from "react";

interface AIWaitIndicatorProps {
  messages: string[];
  expectedMinSeconds: number;
  expectedMaxSeconds: number;
}

export default function AIWaitIndicator({
  messages,
  expectedMinSeconds,
  expectedMaxSeconds,
}: AIWaitIndicatorProps) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => {
      setElapsed(Math.floor((Date.now() - start) / 1000));
    }, 500);
    return () => clearInterval(id);
  }, []);

  const messageIndex =
    messages.length > 0 ? Math.min(Math.floor(elapsed / 10), messages.length - 1) : 0;
  const message = messages[messageIndex] ?? "";

  const progressPct = Math.min(95, Math.floor((elapsed / expectedMaxSeconds) * 100));

  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] px-8 gap-4">
      <div className="w-8 h-8 border-2 border-brand border-t-transparent rounded-full animate-spin" />

      <p
        key={messageIndex}
        className="font-mono text-xs text-stone-300 text-center transition-opacity duration-300"
      >
        {message}
      </p>

      <div className="w-full max-w-xs h-px bg-stone-800 overflow-hidden">
        <div
          className="h-full bg-brand transition-all duration-500 ease-linear"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <p className="font-mono text-xs text-stone-500 text-center">
        Elapsed {elapsed}s &middot; typically {expectedMinSeconds}&ndash;{expectedMaxSeconds}s
      </p>
    </div>
  );
}

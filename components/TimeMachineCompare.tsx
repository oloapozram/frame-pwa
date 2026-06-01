"use client";
import { useState } from "react";
import type { PhotoEntry } from "@/lib/queries/usePhotos";
import { format } from "date-fns";

interface Props {
  photos: PhotoEntry[];
}

// Pose-drift surfacing deferred to v2 — when implemented, the analyses array gets
// piped in via props and a badge renders on the affected photo's side.

export default function TimeMachineCompare({ photos }: Props) {
  const [open, setOpen] = useState(false);
  const [idxA, setIdxA] = useState(0);
  const [idxB, setIdxB] = useState(Math.min(1, photos.length - 1));

  if (photos.length < 2) return null;

  const photoA = photos[idxA];
  const photoB = photos[idxB];

  return (
    <div className="mx-4 mb-4 border border-stone-800">
      {/* Toggle header */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-3 py-2 bg-stone-900 hover:bg-stone-800"
      >
        <span className="font-mono text-xs text-stone-500 tracking-widest uppercase">
          time machine
        </span>
        <span className="font-mono text-[10px] text-stone-600">
          {open ? "close" : "compare"}
        </span>
      </button>

      {open && (
        <div className="bg-stone-950 border-t border-stone-800">
          {/* Date selectors */}
          <div className="flex gap-2 px-3 py-3">
            <div className="flex-1">
              <p className="font-mono text-[10px] text-stone-600 tracking-widest uppercase mb-1">
                A
              </p>
              <select
                value={idxA}
                onChange={(e) => setIdxA(Number(e.target.value))}
                className="w-full bg-stone-900 border border-stone-800 text-stone-300 font-mono text-xs px-2 py-1"
              >
                {photos.map((p, i) => (
                  <option key={p.id} value={i}>
                    {format(new Date(p.date + "T00:00:00"), "MMM d, yyyy")} · {p.type}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex-1">
              <p className="font-mono text-[10px] text-stone-600 tracking-widest uppercase mb-1">
                B
              </p>
              <select
                value={idxB}
                onChange={(e) => setIdxB(Number(e.target.value))}
                className="w-full bg-stone-900 border border-stone-800 text-stone-300 font-mono text-xs px-2 py-1"
              >
                {photos.map((p, i) => (
                  <option key={p.id} value={i}>
                    {format(new Date(p.date + "T00:00:00"), "MMM d, yyyy")} · {p.type}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Side-by-side */}
          <div className="flex">
            {[photoA, photoB].map((photo, idx) => (
              <div
                key={photo.id}
                className="flex-1 flex flex-col border-r border-stone-800 last:border-r-0"
              >
                <div className="relative overflow-hidden bg-stone-900" style={{ aspectRatio: "2/3" }}>
                  {photo.url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={photo.url}
                      alt={`${photo.type} ${photo.date}`}
                      className="absolute inset-0 w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-stone-700 font-mono text-xs">
                      no image
                    </div>
                  )}
                </div>
                <div className="px-2 py-1 bg-stone-900 border-t border-stone-800">
                  <p className="font-mono text-[10px] text-stone-500 uppercase tracking-widest">
                    {idx === 0 ? "A" : "B"} · {photo.type}
                  </p>
                  <p className="font-mono text-[10px] text-stone-600">
                    {format(new Date(photo.date + "T00:00:00"), "MMM d, yyyy")}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* BF delta — MVP note */}
          <div className="px-3 py-2 border-t border-stone-800">
            <p className="font-mono text-[10px] text-stone-600 tracking-widest">
              BF comparison: needs analysis on both photos
            </p>
            <p className="font-mono text-[10px] text-stone-700 mt-1">
              pose comparison available in v2
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

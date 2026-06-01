"use client";
import { useState } from "react";
import { PhotoEntry, groupPhotosByMonth } from "@/lib/queries/usePhotos";
import { format } from "date-fns";
// PhotoCompare deleted — inline compare view used below

interface Props {
  photos: PhotoEntry[];
  compareMode: boolean;
}

export default function PhotoGallery({ photos, compareMode }: Props) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [lightbox, setLightbox] = useState<PhotoEntry | null>(null);
  const [comparing, setComparing] = useState<[PhotoEntry, PhotoEntry] | null>(null);

  const groups = groupPhotosByMonth(photos);

  function toggleSelect(photo: PhotoEntry) {
    if (!compareMode) return;
    const next = new Set(selected);
    if (next.has(photo.id)) {
      next.delete(photo.id);
    } else if (next.size < 2) {
      next.add(photo.id);
    }
    setSelected(next);
  }

  function toggleMonth(month: string) {
    const next = new Set(expanded);
    if (next.has(month)) next.delete(month);
    else next.add(month);
    setExpanded(next);
  }

  function startCompare() {
    const ids = Array.from(selected);
    const a = photos.find((p) => p.id === ids[0]);
    const b = photos.find((p) => p.id === ids[1]);
    if (a && b) setComparing([a, b]);
  }

  if (photos.length === 0) {
    return (
      <div className="text-center py-16 text-stone-600 font-mono text-sm">
        NO PHOTOS YET — TAP + TO ADD
      </div>
    );
  }

  return (
    <>
      {/* Compare CTA */}
      {compareMode && selected.size === 2 && (
        <div className="sticky top-0 z-10 px-4 py-2 bg-stone-950 border-b border-stone-800">
          <button
            onClick={startCompare}
            className="w-full bg-brand text-stone-950 font-display tracking-widest py-3 text-sm"
          >
            VIEW SIDE-BY-SIDE
          </button>
        </div>
      )}
      {compareMode && selected.size < 2 && (
        <div className="px-4 py-2 text-xs font-mono text-stone-500 tracking-widest">
          SELECT {2 - selected.size} MORE PHOTO{selected.size === 1 ? "" : "S"}
        </div>
      )}

      {/* Month groups */}
      {groups.map(({ month, photos: monthPhotos }) => {
        const isExpanded = expanded.has(month);
        return (
          <div key={month} className="mb-4">
            {/* Month header */}
            <button
              className="w-full flex items-center justify-between px-4 py-3 bg-stone-900 border border-stone-800"
              onClick={() => toggleMonth(month)}
            >
              <span className="font-display text-2xl text-stone-100">{month}</span>
              <span className="font-mono text-xs text-stone-500">
                {monthPhotos.length} · {isExpanded ? "▲" : "▼"}
              </span>
            </button>

            {/* Thumbnail strip (always visible) */}
            {!isExpanded && (
              <div className="flex gap-2 overflow-x-auto px-4 py-3 bg-stone-950 scrollbar-none">
                {monthPhotos.map((photo) => (
                  <Thumb
                    key={photo.id}
                    photo={photo}
                    compareMode={compareMode}
                    isSelected={selected.has(photo.id)}
                    onTap={() => {
                      if (compareMode) toggleSelect(photo);
                      else setLightbox(photo);
                    }}
                  />
                ))}
              </div>
            )}

            {/* Expanded grid */}
            {isExpanded && (
              <div className="grid grid-cols-3 gap-1 px-4 py-2 bg-stone-950">
                {monthPhotos.map((photo) => (
                  <Thumb
                    key={photo.id}
                    photo={photo}
                    compareMode={compareMode}
                    isSelected={selected.has(photo.id)}
                    size="lg"
                    onTap={() => {
                      if (compareMode) toggleSelect(photo);
                      else setLightbox(photo);
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}

      {/* Lightbox */}
      {lightbox && (
        <Lightbox photo={lightbox} onClose={() => setLightbox(null)} />
      )}

      {/* Compare view (inline — PhotoCompare superseded by TimeMachineCompare) */}
      {comparing && (
        <div className="fixed inset-0 z-50 bg-stone-950 flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-stone-800">
            <span className="font-display tracking-widest text-sm text-stone-400">
              COMPARE
            </span>
            <button
              onClick={() => {
                setComparing(null);
                setSelected(new Set());
              }}
              className="bg-stone-800 text-stone-300 font-display tracking-widest px-4 py-2 text-xs"
            >
              CLOSE
            </button>
          </div>
          <div className="flex flex-1 overflow-hidden">
            {comparing.map((photo, idx) => (
              <div
                key={photo.id}
                className="flex-1 flex flex-col border-r border-stone-800 last:border-r-0"
              >
                <div className="flex-1 relative overflow-hidden bg-stone-900">
                  {photo.url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={photo.url}
                      alt={`${photo.type} ${photo.date}`}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-stone-700 font-mono text-xs">
                      NO IMAGE
                    </div>
                  )}
                </div>
                <div className="p-2 bg-stone-900 border-t border-stone-800">
                  <p className="font-mono text-xs text-stone-400 uppercase">{photo.type}</p>
                  <p className="font-mono text-xs text-stone-500">
                    {format(new Date(photo.date + "T00:00:00"), "MMM d, yyyy")}
                  </p>
                  {idx === 0 && (
                    <p className="font-mono text-[10px] text-brand mt-1">A</p>
                  )}
                  {idx === 1 && (
                    <p className="font-mono text-[10px] text-stone-400 mt-1">B</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function Thumb({
  photo,
  compareMode,
  isSelected,
  size = "sm",
  onTap,
}: {
  photo: PhotoEntry;
  compareMode: boolean;
  isSelected: boolean;
  size?: "sm" | "lg";
  onTap: () => void;
}) {
  const dim = size === "sm" ? "w-20 h-20 min-w-[80px]" : "w-full aspect-square";
  return (
    <button
      onClick={onTap}
      className={`relative ${dim} bg-stone-800 overflow-hidden border-2 ${
        isSelected ? "border-brand" : "border-transparent"
      }`}
    >
      {photo.url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photo.url}
          alt={`${photo.type} ${photo.date}`}
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-stone-600 font-mono text-[9px] uppercase">
          {photo.type}
        </div>
      )}
      {compareMode && isSelected && (
        <div className="absolute top-1 right-1 w-4 h-4 bg-brand flex items-center justify-center">
          <span className="text-stone-950 text-[9px] font-display">✓</span>
        </div>
      )}
    </button>
  );
}

function Lightbox({ photo, onClose }: { photo: PhotoEntry; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black flex flex-col"
      onClick={onClose}
    >
      <div className="flex items-center justify-between px-4 py-3">
        <div>
          <p className="font-display text-sm tracking-widest uppercase text-stone-300">{photo.type}</p>
          <p className="font-mono text-xs text-stone-500">
            {format(new Date(photo.date + "T00:00:00"), "MMM d, yyyy")}
          </p>
        </div>
        <button className="bg-stone-800 text-stone-300 font-display tracking-widest px-4 py-2 text-xs">
          CLOSE
        </button>
      </div>
      <div className="flex-1 relative" onClick={(e) => e.stopPropagation()}>
        {photo.url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo.url}
            alt={`${photo.type} ${photo.date}`}
            className="absolute inset-0 w-full h-full object-contain"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-stone-600 font-mono text-sm">
            NO IMAGE
          </div>
        )}
      </div>
    </div>
  );
}

"use client";
import type { PhotoEntry } from "@/lib/queries/usePhotos";
import { format } from "date-fns";

interface Props {
  currentPhoto?: PhotoEntry | null;
  goalPhoto?: PhotoEntry | null;
  onSetGoal?: (photoId: string) => void;
  onOpenUploader?: (kind: "progress" | "goal") => void;
}

function PhotoPanel({
  photo,
  label,
  emptyAction,
  onEmptyClick,
}: {
  photo?: PhotoEntry | null;
  label: string;
  emptyAction: string;
  onEmptyClick?: () => void;
}) {
  return (
    <div className="flex-1 flex flex-col border border-stone-800 bg-stone-900 min-h-[220px]">
      {/* Label bar */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-stone-800">
        <span className="font-mono text-[10px] text-stone-500 tracking-widest uppercase">
          {label}
        </span>
        {photo && (
          <span className="font-mono text-[10px] text-stone-600 tabular-nums">
            {format(new Date(photo.date + "T00:00:00"), "MMM d")}
          </span>
        )}
      </div>

      {/* Photo or empty state */}
      <div className="flex-1 relative overflow-hidden">
        {photo?.url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo.url}
            alt={`${label} photo ${photo.date}`}
            className="absolute inset-0 w-full h-full object-cover object-top"
          />
        ) : (
          <button
            onClick={onEmptyClick}
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-stone-600 hover:text-stone-400"
          >
            <span className="font-mono text-xs tracking-widest uppercase text-stone-600">
              {emptyAction}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

export default function GoalFrame({
  currentPhoto,
  goalPhoto,
  onOpenUploader,
}: Props) {
  return (
    <div className="px-4 mb-4">
      <div className="flex gap-2">
        <PhotoPanel
          photo={currentPhoto}
          label="current"
          emptyAction="capture current"
          onEmptyClick={() => onOpenUploader?.("progress")}
        />
        <PhotoPanel
          photo={goalPhoto}
          label="goal"
          emptyAction="upload a goal photo"
          onEmptyClick={() => onOpenUploader?.("goal")}
        />
      </div>
    </div>
  );
}

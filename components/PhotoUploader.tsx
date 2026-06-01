"use client";
import { useRef, useState } from "react";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { useUploadPhoto } from "@/lib/queries/usePhotos";
import { toast } from "sonner";

type PhotoType = "front" | "side" | "back" | "abdomen";
const TYPES: PhotoType[] = ["front", "side", "back", "abdomen"];

interface Props {
  onClose: () => void;
  kind?: "progress" | "goal";
}

export default function PhotoUploader({ onClose, kind = "progress" }: Props) {
  const [selectedType, setSelectedType] = useState<PhotoType>("front");
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const fileRef = useRef<HTMLInputElement>(null);
  const upload = useUploadPhoto();
  const qc = useQueryClient();

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploaded = await upload.mutateAsync({ file, type: selectedType, date, kind });
      // If uploading a goal photo, call set-goal API to promote + demote prior goal
      if (kind === "goal" && uploaded?.id) {
        const res = await fetch("/api/photos/set-goal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ photoId: uploaded.id }),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          toast.error(body?.error ?? "Goal promotion failed (photo uploaded)");
          onClose();
          return;
        }
        // Force refresh so the demoted prior goal reflects in the UI immediately.
        qc.invalidateQueries({ queryKey: ["photos"] });
        qc.invalidateQueries({ queryKey: ["frameData"] });
      }
      toast.success("Photo saved");
      onClose();
    } catch (err) {
      toast.error("Upload failed");
      console.error(err);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80" onClick={onClose}>
      <div
        className="w-full max-w-md bg-stone-900 border border-stone-800 p-6 pb-10"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="font-display text-xl tracking-widest mb-4 text-stone-100">ADD PHOTO</h2>

        {/* Type select */}
        <p className="text-xs text-stone-500 font-mono mb-2 tracking-widest">TYPE</p>
        <div className="grid grid-cols-4 gap-2 mb-5">
          {TYPES.map((t) => (
            <button
              key={t}
              onClick={() => setSelectedType(t)}
              className={`py-2 text-xs font-display tracking-widest uppercase border ${
                selectedType === t
                  ? "bg-brand text-stone-950 border-brand"
                  : "bg-stone-800 text-stone-300 border-stone-700"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Date */}
        <p className="text-xs text-stone-500 font-mono mb-2 tracking-widest">DATE</p>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="w-full bg-stone-800 border border-stone-700 text-stone-100 font-mono text-sm px-3 py-2 mb-5"
        />

        {/* Hidden file input */}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFileChange}
        />

        {/* Trigger */}
        <button
          onClick={() => fileRef.current?.click()}
          disabled={upload.isPending}
          className="w-full bg-brand text-stone-950 font-display tracking-widest py-3 px-6 disabled:opacity-50"
        >
          {upload.isPending ? "UPLOADING…" : "TAKE / CHOOSE PHOTO"}
        </button>

        <button
          onClick={onClose}
          className="w-full mt-3 bg-stone-800 text-stone-300 font-display tracking-widest py-2 px-6"
        >
          CANCEL
        </button>
      </div>
    </div>
  );
}

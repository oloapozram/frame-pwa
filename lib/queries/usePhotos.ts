"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { uploadPhoto, getSignedUrl } from "@/lib/photo-storage";
import { format } from "date-fns";

export type PhotoEntry = {
  id: string;
  date: string;
  type: "front" | "side" | "back" | "abdomen";
  kind: "progress" | "goal";
  storagePath: string;
  url?: string;
};

const LS_KEY = "frame.mock.photos";

function loadMockPhotos(): PhotoEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveMockPhotos(photos: PhotoEntry[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(photos));
  } catch {
    // ignore
  }
}

async function fetchPhotos(): Promise<PhotoEntry[]> {
  if (IS_PLACEHOLDER) {
    const photos = loadMockPhotos();
    const withUrls = await Promise.all(
      photos.map(async (p) => ({ ...p, url: await getSignedUrl(p.storagePath) }))
    );
    return withUrls;
  }

  const sb = getBrowserSupabase();
  if (!sb) return [];

  const { data: { user } } = await sb.auth.getUser();
  if (!user) return [];

  const { data, error } = await sb
    .from("photo_entries")
    .select("id, date, type, kind, storage_path")
    .eq("user_id", user.id)
    .order("date", { ascending: false });

  if (error || !data) return [];

  const withUrls = await Promise.all(
    data.map(async (row) => ({
      id: row.id,
      date: row.date,
      type: row.type as PhotoEntry["type"],
      kind: (row.kind ?? "progress") as PhotoEntry["kind"],
      storagePath: row.storage_path,
      url: await getSignedUrl(row.storage_path),
    }))
  );
  return withUrls;
}

export function usePhotos() {
  return useQuery<PhotoEntry[]>({
    queryKey: ["photos"],
    queryFn: fetchPhotos,
    staleTime: 300_000,
  });
}

export function useUploadPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      file,
      type,
      date,
      kind = "progress",
    }: {
      file: File;
      type: "front" | "side" | "back" | "abdomen";
      date: string;
      kind?: "progress" | "goal";
    }) => {
      if (IS_PLACEHOLDER) {
        const { storagePath } = await uploadPhoto(file, "mock-user", date, type);
        const entry: PhotoEntry = {
          id: crypto.randomUUID(),
          date,
          type,
          kind,
          storagePath,
        };
        const photos = loadMockPhotos();
        photos.unshift(entry);
        saveMockPhotos(photos);
        return entry;
      }

      const sb = getBrowserSupabase();
      if (!sb) throw new Error("supabase not configured");
      const { data: { user } } = await sb.auth.getUser();
      if (!user) throw new Error("not authenticated");

      const { storagePath } = await uploadPhoto(file, user.id, date, type);

      const { data, error } = await sb
        .from("photo_entries")
        .insert({ user_id: user.id, date, type, kind, storage_path: storagePath })
        .select()
        .single();
      if (error) throw error;
      return {
        ...data,
        kind: (data.kind ?? "progress") as PhotoEntry["kind"],
        storagePath: data.storage_path,
      } as PhotoEntry;
    },
    onSuccess: () => {
      // Invalidate both the photos list AND the FRAME tab composite query so
      // GoalFrame / CompositionReadout reflect the new upload without a manual refresh.
      qc.invalidateQueries({ queryKey: ["photos"] });
      qc.invalidateQueries({ queryKey: ["frameData"] });
    },
  });
}

/** Group photos by "MMM yyyy" month label */
export function groupPhotosByMonth(photos: PhotoEntry[]): { month: string; photos: PhotoEntry[] }[] {
  const map = new Map<string, PhotoEntry[]>();
  for (const p of photos) {
    const label = format(new Date(p.date + "T00:00:00"), "MMM yyyy");
    if (!map.has(label)) map.set(label, []);
    map.get(label)!.push(p);
  }
  return Array.from(map.entries()).map(([month, photos]) => ({ month, photos }));
}

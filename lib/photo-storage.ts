"use client";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import { getBrowserSupabase } from "@/lib/supabase/client";

const SS_KEY = "frame.mock.photos.urls";

function loadUrlMap(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = sessionStorage.getItem(SS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveUrlMap(map: Record<string, string>) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(SS_KEY, JSON.stringify(map));
  } catch {
    // quota — ignore
  }
}

export async function uploadPhoto(
  file: File,
  userId: string,
  date: string,
  type: "front" | "side" | "back" | "abdomen"
): Promise<{ storagePath: string }> {
  if (IS_PLACEHOLDER) {
    const objectUrl = URL.createObjectURL(file);
    const path = `${userId}/${date}-${type}-${crypto.randomUUID()}.${file.name.split(".").pop() ?? "jpg"}`;
    const map = loadUrlMap();
    map[path] = objectUrl;
    saveUrlMap(map);
    return { storagePath: path };
  }

  const sb = getBrowserSupabase();
  if (!sb) throw new Error("supabase not configured");

  const ext = file.name.split(".").pop() ?? "jpg";
  const path = `${userId}/${date}-${type}-${crypto.randomUUID()}.${ext}`;

  const { error } = await sb.storage
    .from("physique-photos")
    .upload(path, file, { upsert: false });

  if (error) throw error;
  return { storagePath: path };
}

export async function getSignedUrl(storagePath: string): Promise<string> {
  if (IS_PLACEHOLDER) {
    const map = loadUrlMap();
    return map[storagePath] ?? "";
  }

  const sb = getBrowserSupabase();
  if (!sb) return "";

  const { data, error } = await sb.storage
    .from("physique-photos")
    .createSignedUrl(storagePath, 3600);

  if (error || !data) return "";
  return data.signedUrl;
}

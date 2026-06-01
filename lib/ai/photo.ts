import { getServerSupabase } from "@/lib/supabase/server";

export async function photoIdToBase64(photoId: string): Promise<{
  base64: string;
  mediaType: "image/jpeg" | "image/png" | "image/gif" | "image/webp";
}> {
  const supabase = await getServerSupabase();
  if (!supabase) throw new Error("Supabase not available");

  // Get the storage path from photo_entries
  const { data: photo, error } = await supabase
    .from("photo_entries")
    .select("storage_path")
    .eq("id", photoId)
    .single();

  if (error || !photo) throw new Error(`Photo not found: ${photoId}`);

  // Create a signed URL (60s is enough for the fetch)
  const { data: signed, error: signErr } = await supabase.storage
    .from("physique-photos")
    .createSignedUrl(photo.storage_path, 60);

  if (signErr || !signed) throw new Error("Failed to sign photo URL");

  // Fetch bytes
  const res = await fetch(signed.signedUrl);
  if (!res.ok) throw new Error(`Failed to fetch photo: ${res.status}`);

  const buffer = await res.arrayBuffer();
  const base64 = Buffer.from(buffer).toString("base64");

  // Detect media type from content-type header or default to jpeg
  const ct = res.headers.get("content-type") ?? "image/jpeg";
  const mediaType = (
    ["image/jpeg", "image/png", "image/gif", "image/webp"].includes(ct)
      ? ct
      : "image/jpeg"
  ) as "image/jpeg" | "image/png" | "image/gif" | "image/webp";

  return { base64, mediaType };
}

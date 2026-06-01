import { IS_PLACEHOLDER } from "@/lib/placeholder";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { format } from "date-fns";

export async function exportAll(): Promise<void> {
  let payload: Record<string, unknown>;

  if (IS_PLACEHOLDER) {
    // Collect all frame.mock.* keys from localStorage
    const result: Record<string, unknown> = {};
    if (typeof window !== "undefined") {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith("frame.mock.")) {
          try {
            result[key] = JSON.parse(localStorage.getItem(key) ?? "null");
          } catch {
            result[key] = localStorage.getItem(key);
          }
        }
      }
    }
    payload = result;
  } else {
    const sb = getBrowserSupabase();
    if (!sb) throw new Error("supabase not configured");

    const { data: { user } } = await sb.auth.getUser();
    if (!user) throw new Error("not authenticated");

    const uid = user.id;
    const [setLogs, protein, weight, photos, settings] = await Promise.all([
      sb.from("set_logs").select("*").eq("user_id", uid),
      sb.from("protein_entries").select("*").eq("user_id", uid),
      sb.from("weight_entries").select("*").eq("user_id", uid),
      sb.from("photo_entries").select("*").eq("user_id", uid),
      sb.from("user_settings").select("*").eq("user_id", uid).maybeSingle(),
    ]);

    payload = {
      setLogs: setLogs.data ?? [],
      protein: protein.data ?? [],
      weight: weight.data ?? [],
      photos: photos.data ?? [],
      settings: settings.data ?? null,
    };
  }

  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `frame-export-${format(new Date(), "yyyy-MM-dd")}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

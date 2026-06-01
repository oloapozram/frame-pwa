import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_URL, SUPABASE_ANON_KEY, IS_PLACEHOLDER } from "./env";

export function getBrowserSupabase() {
  if (IS_PLACEHOLDER) return null;
  return createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./env";

// Server-only — never import from a "use client" file.
// Uses service-role key to bypass RLS for cross-row mutations.

function getAdminSupabase() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  }
  return createClient(SUPABASE_URL, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export { getAdminSupabase };

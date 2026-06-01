/**
 * seed-program.mjs
 * Run ONCE after wiring .env.local and completing first login.
 * Usage: node scripts/seed-program.mjs
 *
 * Requires: NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local
 * The script reads lib/program-v7.ts (compiled to JS via inline transform) and upserts:
 *   1. A row in `programs` for the current user (version=7, active=true)
 *   2. All rows in `program_exercises` linked to that program
 *
 * TODO: implement actual upsert once Supabase project is wired.
 * The structure below shows the intended flow.
 */

import { readFileSync } from "fs";
import { createClient } from "@supabase/supabase-js";

// Load env vars from .env.local
const envContent = readFileSync(".env.local", "utf-8");
const env = Object.fromEntries(
  envContent.split("\n")
    .filter(l => l.includes("="))
    .map(l => {
      const [k, ...v] = l.split("=");
      return [k.trim(), v.join("=").trim()];
    })
);

const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error("ERROR: .env.local must have NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY set.");
  process.exit(1);
}

// TODO: Authenticate user before calling this script.
// The Supabase client below is anon — it will respect RLS.
// Pass a user JWT via environment or use service role key for seeding.
// For now, this is a documented stub with the shape of the intended upsert.

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// TODO: Replace with actual session token or service role key for seeding.
// Example flow after magic link auth:
//   const { data: { session } } = await supabase.auth.getSession();
//   const userId = session.user.id;
//   ... upsert programs + program_exercises rows from PROGRAM_V7 ...

console.log("seed-program.mjs: Stub only. Wire Supabase + auth before running.");
console.log("See ARCHITECT.md Section 5 (Wire Supabase) for instructions.");

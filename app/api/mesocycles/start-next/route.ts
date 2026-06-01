import { NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";

/**
 * POST /api/mesocycles/start-next
 *
 * Atomically transitions the caller's currently active mesocycle to
 * `completed` and inserts a fresh MC(n+1) at week 1 for the same program.
 * The work happens inside the `start_next_mesocycle()` Postgres function
 * (migration 0017) so the flip+insert is one transaction — required to
 * satisfy the partial unique index `uq_meso_user_program_active`.
 *
 * Returns: { mesocycleId: <new mc uuid> }
 * 401 — unauthenticated
 * 409 — no active mesocycle for this user (P0001 from RPC)
 * 500 — any other RPC failure
 * 503 — supabase env is placeholder (dev-only)
 */
export async function POST() {
  const sb = await getServerSupabase();
  if (!sb) {
    return NextResponse.json({ error: "service unavailable" }, { status: 503 });
  }

  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { data, error } = await sb.rpc("start_next_mesocycle");
  if (error) {
    if (error.code === "P0001") {
      return NextResponse.json(
        { error: error.message, reason: "no_active_mesocycle" },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: error.message, reason: "rpc_failed" },
      { status: 500 }
    );
  }

  return NextResponse.json({ mesocycleId: data });
}

import { NextRequest, NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";
import { getAdminSupabase } from "@/lib/supabase/admin";

export async function POST(req: NextRequest) {
  // Auth-check via anon client — identifies who is acting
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

  let photoId: string;
  try {
    const body = await req.json();
    if (typeof body?.photoId !== "string" || !body.photoId) {
      return NextResponse.json({ error: "photoId required" }, { status: 400 });
    }
    photoId = body.photoId;
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }

  // Mutate via service-role so the cross-row demote can succeed
  // even when RLS would narrow the rowset to owned rows only.
  const admin = getAdminSupabase();

  // Verify the target photo belongs to this user
  const { data: targetPhoto, error: lookupErr } = await admin
    .from("photo_entries")
    .select("id, user_id")
    .eq("id", photoId)
    .single();

  if (lookupErr || !targetPhoto) {
    return NextResponse.json({ error: "photo not found" }, { status: 404 });
  }

  if (targetPhoto.user_id !== user.id) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  // Demote any existing goal rows for this user back to progress
  const { error: demoteErr } = await admin
    .from("photo_entries")
    .update({ kind: "progress" })
    .eq("user_id", user.id)
    .eq("kind", "goal")
    .neq("id", photoId);

  if (demoteErr) {
    return NextResponse.json({ error: demoteErr.message }, { status: 500 });
  }

  // Promote target photo to goal
  const { error: promoteErr } = await admin
    .from("photo_entries")
    .update({ kind: "goal" })
    .eq("id", photoId)
    .eq("user_id", user.id);

  if (promoteErr) {
    // Partial-unique-index collision returns 23505
    if (promoteErr.code === "23505") {
      return NextResponse.json(
        { error: "another goal photo already set" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: promoteErr.message }, { status: 500 });
  }

  return NextResponse.json({ photoId, kind: "goal" });
}

"use client";
import { useState, useEffect } from "react";
import { useSettings, useUpdateSettings } from "@/lib/queries/useSettings";
import { exportAll } from "@/lib/export";
import { toast } from "sonner";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import MacrosPanel from "@/components/settings/MacrosPanel";

// AI Usage + BYO key hooks removed on 2026-05-25 with the UI sections.
// To restore: revert this commit OR cherry-pick the parent commit's SettingsForm.tsx.

// ── Main component ────────────────────────────────────────────────────────────

export default function SettingsForm() {
  const { data: settings } = useSettings();
  const update = useUpdateSettings();

  const [proteinTarget, setProteinTarget] = useState(200);
  const [weightGoal, setWeightGoal] = useState(85);
  const [weightUnit, setWeightUnit] = useState<"kg" | "lb">("kg");

  // Photos delete confirm state
  const [photoDeleteConfirm, setPhotoDeleteConfirm] = useState(false);
  const [deletingPhotos, setDeletingPhotos] = useState(false);

  // Reset test account confirm state
  const [resetConfirm, setResetConfirm] = useState(false);
  const [resetting, setResetting] = useState(false);

  // Sign-out state
  const [signingOut, setSigningOut] = useState(false);

  // Current user email (for conditional UI)
  const [userEmail, setUserEmail] = useState<string | null>(null);

  // BYO key + AI Usage hooks removed with the UI on 2026-05-25.
  // Restore from this commit's parent if reintroducing the sections.

  // Sync from server/localStorage on load
  useEffect(() => {
    if (!settings) return;
    setProteinTarget(settings.protein_target);
    setWeightGoal(settings.weight_goal);
    setWeightUnit(settings.weight_unit);
  }, [settings]);

  // Load user email
  useEffect(() => {
    if (IS_PLACEHOLDER) return;
    const sb = getBrowserSupabase();
    if (!sb) return;
    sb.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
    });
  }, []);

  async function handleSave() {
    try {
      await update.mutateAsync({
        protein_target: proteinTarget,
        weight_goal: weightGoal,
        weight_unit: weightUnit,
      });
      toast.success("Settings saved");
    } catch (err) {
      toast.error("Failed to save");
      console.error(err);
    }
  }

  async function handleExport() {
    try {
      await exportAll();
      toast.success("Export downloaded");
    } catch (err) {
      toast.error("Export failed");
      console.error(err);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const sb = getBrowserSupabase();
      if (sb) await sb.auth.signOut();
      // Full navigation so middleware re-evaluates with the cleared session cookie.
      window.location.assign("/login");
    } catch (err) {
      toast.error("Sign out failed");
      console.error(err);
      setSigningOut(false);
    }
  }

  async function handleDeletePhotos() {
    if (!photoDeleteConfirm) {
      setPhotoDeleteConfirm(true);
      return;
    }
    setDeletingPhotos(true);
    try {
      const sb = getBrowserSupabase();
      if (!sb) throw new Error("supabase not configured");

      const {
        data: { user },
      } = await sb.auth.getUser();
      if (!user) throw new Error("not authenticated");

      // Delete all storage files in physique-photos/{user_id}/
      const { data: files } = await sb.storage
        .from("physique-photos")
        .list(user.id);

      if (files && files.length > 0) {
        const paths = files.map((f) => `${user.id}/${f.name}`);
        await sb.storage.from("physique-photos").remove(paths);
      }

      // Delete all photo_entries rows
      const { error } = await sb
        .from("photo_entries")
        .delete()
        .eq("user_id", user.id);
      if (error) throw error;

      toast.success("All photos deleted");
      setPhotoDeleteConfirm(false);
    } catch (err) {
      toast.error("Delete failed");
      console.error(err);
    } finally {
      setDeletingPhotos(false);
    }
  }

  async function handleResetTestAccount() {
    if (!resetConfirm) {
      setResetConfirm(true);
      return;
    }
    setResetting(true);
    try {
      const res = await fetch("/api/admin/reset-test-account", {
        method: "POST",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `HTTP ${res.status}`);
      }
      const body = await res.json();
      toast.success(
        `Reset complete — ${body.wiped} rows wiped, account re-seeded`
      );
      setResetConfirm(false);
    } catch (err) {
      toast.error("Reset failed");
      console.error(err);
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="bg-stone-900 border border-stone-800 p-4 space-y-6">
      {/* Protein target — manual override; the AI-derived macros below
          are read-only reference. */}
      <div>
        <label className="block text-xs font-mono text-stone-500 tracking-widest mb-1">
          PROTEIN TARGET (g)
        </label>
        <input
          type="number"
          min={0}
          max={999}
          value={proteinTarget}
          onChange={(e) => setProteinTarget(Number(e.target.value))}
          className="w-full bg-stone-800 border border-stone-700 text-stone-100 font-mono text-lg px-3 py-2"
        />
      </div>

      {/* AI-derived macros from the active program (read-only) */}
      <MacrosPanel />

      {/* Weight goal */}
      <div>
        <label className="block text-xs font-mono text-stone-500 tracking-widest mb-1">
          WEIGHT GOAL ({weightUnit})
        </label>
        <input
          type="number"
          min={0}
          max={999}
          step={0.1}
          value={weightGoal}
          onChange={(e) => setWeightGoal(Number(e.target.value))}
          className="w-full bg-stone-800 border border-stone-700 text-stone-100 font-mono text-lg px-3 py-2"
        />
      </div>

      {/* Weight unit toggle */}
      <div>
        <label className="block text-xs font-mono text-stone-500 tracking-widest mb-2">
          WEIGHT UNIT
        </label>
        <div className="flex gap-2">
          {(["kg", "lb"] as const).map((unit) => (
            <button
              key={unit}
              onClick={() => setWeightUnit(unit)}
              className={`flex-1 py-3 font-display tracking-widest text-sm border ${
                weightUnit === unit
                  ? "bg-brand text-stone-950 border-brand"
                  : "bg-stone-800 text-stone-300 border-stone-700"
              }`}
            >
              {unit.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Save */}
      <button
        onClick={handleSave}
        disabled={update.isPending}
        className="w-full bg-brand text-stone-950 font-display tracking-widest py-3 px-6 disabled:opacity-50"
      >
        {update.isPending ? "SAVING..." : "SAVE"}
      </button>

      {/* Export */}
      <button
        onClick={handleExport}
        className="w-full bg-stone-800 text-stone-300 font-display tracking-widest py-3 px-6"
      >
        EXPORT DATA
      </button>

      {/* ── ACCOUNT ──────────────────────────────────────────────────────── */}
      <div className="border-t border-stone-800 pt-6">
        {userEmail && (
          <p className="text-xs font-mono text-stone-500 mb-2 break-all">
            Signed in as {userEmail}
          </p>
        )}
        <button
          onClick={handleSignOut}
          disabled={signingOut}
          className="w-full bg-stone-800 text-stone-300 font-display tracking-widest py-3 px-6 disabled:opacity-50"
        >
          {signingOut ? "SIGNING OUT..." : "SIGN OUT"}
        </button>
      </div>

      {/* ── DELETE MY PHOTOS ─────────────────────────────────────────────── */}
      <div className="border-t border-stone-800 pt-6">
        <button
          onClick={handleDeletePhotos}
          disabled={deletingPhotos}
          className="w-full bg-stone-900 border border-amber-500 text-amber-500 font-display tracking-widest py-3 px-6 disabled:opacity-50"
        >
          {deletingPhotos
            ? "DELETING..."
            : photoDeleteConfirm
            ? "TAP AGAIN TO CONFIRM DELETE"
            : "DELETE MY PHOTOS"}
        </button>
        {photoDeleteConfirm && !deletingPhotos && (
          <p className="text-xs font-mono text-amber-600 mt-2 text-center">
            This deletes all stored physique photos permanently.
          </p>
        )}
      </div>

      {/* ── RESET TEST ACCOUNT (test@frame.local only) ───────────────────── */}
      {userEmail === "test@frame.local" && (
        <div className="border-t border-stone-800 pt-6">
          <button
            onClick={handleResetTestAccount}
            disabled={resetting}
            className="w-full bg-stone-900 border border-red-700 text-red-500 font-display tracking-widest py-3 px-6 disabled:opacity-50"
          >
            {resetting
              ? "RESETTING..."
              : resetConfirm
              ? "TAP AGAIN TO CONFIRM RESET"
              : "RESET TEST ACCOUNT"}
          </button>
          {resetConfirm && !resetting && (
            <p className="text-xs font-mono text-red-700 mt-2 text-center">
              Wipes all data and re-seeds the demo onboarding state.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

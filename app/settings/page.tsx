import Link from "next/link";
import SettingsForm from "@/components/SettingsForm";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import { getServerSupabase } from "@/lib/supabase/server";

async function readStep(): Promise<string | null> {
  if (IS_PLACEHOLDER) return null;
  const sb = await getServerSupabase();
  if (!sb) return null;
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const { data } = await sb
    .from("onboarding_state")
    .select("step")
    .eq("user_id", user.id)
    .maybeSingle();
  return data?.step ?? null;
}

export default async function SettingsPage() {
  const step = await readStep();
  const showContinueSetup = step !== "complete";

  return (
    <div className="max-w-md mx-auto p-4 pb-24">
      <h1 className="font-display text-3xl tracking-widest text-stone-100 pt-2 pb-4">SETTINGS</h1>
      {showContinueSetup && (
        <Link
          href="/onboarding"
          className="block w-full bg-stone-800 text-stone-300 font-display tracking-widest py-3 px-6 text-center border-l-4 border-brand mb-4"
        >
          CONTINUE SETUP
        </Link>
      )}
      <SettingsForm />
      <footer className="mt-8 text-center text-stone-600 text-xs font-mono">
        Frame v0.1
      </footer>
    </div>
  );
}

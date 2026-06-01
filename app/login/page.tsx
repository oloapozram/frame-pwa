"use client";

import { useState } from "react";
import { getBrowserSupabase } from "@/lib/supabase/client";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const supabase = getBrowserSupabase();
    if (!supabase) {
      setError("App is in placeholder mode — auth not configured.");
      setLoading(false);
      return;
    }

    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL ??
      (typeof window !== "undefined" ? window.location.origin : "");

    const { error: authErr } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${siteUrl}/auth/callback`,
      },
    });

    setLoading(false);

    if (authErr) {
      setError(authErr.message);
    } else {
      setSent(true);
    }
  }

  return (
    <div className="min-h-screen bg-stone-950 flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <h1 className="font-display text-4xl tracking-widest text-white uppercase mb-2">
          Frame
        </h1>
        <p className="font-mono text-xs text-stone-500 mb-10 uppercase tracking-wider">
          Train. Protein. Weight. Photos.
        </p>

        {sent ? (
          <div className="border border-stone-800 bg-stone-900 p-6">
            <p className="font-mono text-sm text-stone-300">
              Magic link sent to{" "}
              <span className="text-orange-500">{email}</span>.
            </p>
            <p className="font-mono text-xs text-stone-500 mt-2">
              Check your inbox and tap the link to sign in.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block font-mono text-xs text-stone-500 uppercase tracking-wider mb-2"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-stone-900 border border-stone-800 text-stone-100 font-mono text-sm px-4 py-3 focus:outline-none focus:border-orange-500 placeholder:text-stone-700"
              />
            </div>

            {error && (
              <p className="font-mono text-xs text-red-400">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading || !email}
              className="w-full bg-orange-500 text-stone-950 font-display text-sm uppercase tracking-widest py-3 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {loading ? "Sending..." : "Send magic link"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

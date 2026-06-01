"use client";

import { ReactNode, useState, useEffect } from "react";
import { useOnboarding, useSaveOnboarding } from "@/lib/queries/useOnboarding";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { IS_PLACEHOLDER } from "@/lib/placeholder";
import DisclaimerModal from "@/components/DisclaimerModal";

export default function OnboardingLayout({ children }: { children: ReactNode }) {
  const { data: state, isLoading, refetch } = useOnboarding();
  const save = useSaveOnboarding();
  const [userId, setUserId] = useState<string | null>(null);
  const [userLoading, setUserLoading] = useState(true);

  useEffect(() => {
    if (IS_PLACEHOLDER) {
      setUserId("placeholder");
      setUserLoading(false);
      return;
    }
    const sb = getBrowserSupabase();
    if (!sb) {
      setUserId(null);
      setUserLoading(false);
      return;
    }
    sb.auth.getUser().then(({ data }) => {
      setUserId(data?.user?.id ?? null);
      setUserLoading(false);
    });
  }, []);

  if (isLoading || userLoading) {
    return (
      <div className="min-h-screen bg-stone-950 flex items-center justify-center">
        <span className="font-mono text-xs text-stone-500">Loading...</span>
      </div>
    );
  }

  const needsDisclaimer = !state?.disclaimerAcceptedAt;

  return (
    <div className="min-h-screen bg-stone-950">
      {needsDisclaimer && userId && (
        <DisclaimerModal
          userId={userId}
          onAccepted={async () => {
            if (IS_PLACEHOLDER) {
              await save.mutateAsync({
                field: "disclaimerAcceptedAt",
                value: new Date().toISOString(),
              });
            }
            await refetch();
          }}
        />
      )}
      {children}
    </div>
  );
}

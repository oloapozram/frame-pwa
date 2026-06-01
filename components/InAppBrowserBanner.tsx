"use client";

import { useEffect, useState } from "react";
import { detectInAppBrowser } from "@/lib/util/in-app-browser";

const DISMISS_KEY = "frame_inapp_banner_dismissed";

export default function InAppBrowserBanner() {
  const [show, setShow] = useState(false);
  const [hint, setHint] = useState("");

  useEffect(() => {
    // Detector touches navigator — keep it client-only.
    if (typeof navigator === "undefined") return;
    if (typeof sessionStorage !== "undefined" && sessionStorage.getItem(DISMISS_KEY)) {
      return;
    }
    const { isInApp, hint } = detectInAppBrowser();
    if (isInApp) {
      setHint(hint);
      setShow(true);
    }
  }, []);

  if (!show) return null;

  function dismiss() {
    setShow(false);
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem(DISMISS_KEY, "1");
    }
  }

  return (
    <div className="px-4 pt-4">
      <div className="flex items-start justify-between gap-3 border border-stone-800 bg-stone-900 p-4">
        <p className="font-mono text-xs text-stone-300 leading-relaxed">
          You&apos;re in an in-app browser. Sign-in works best in your real
          browser —{" "}
          <span className="text-brand">{hint}</span> — so your session sticks
          and you can install Frame.
        </p>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss"
          className="font-mono text-xs text-stone-500 hover:text-stone-300 leading-none px-1"
        >
          ✕
        </button>
      </div>
    </div>
  );
}

// Client-safe in-app-browser (webview) detection.
//
// Honest mitigation only: there is NO reliable way to force an https link out
// of a webview to the OS browser. This detector flags the common in-app
// webviews so the UI can guide the user to reopen Frame in their real browser,
// where the session sticks and the PWA can be installed.

export interface InAppBrowserResult {
  isInApp: boolean;
  app: string | null;
  hint: string;
}

const ANDROID_HINT = "Tap ⋮ in the top-right → Open in browser";
const IOS_HINT = "Tap the ⋯/share icon → Open in Safari";
const GENERIC_HINT = "Open this page in your default browser";

function platformHint(ua: string): string {
  if (/iphone|ipad|ipod|ios/i.test(ua)) return IOS_HINT;
  if (/android/i.test(ua)) return ANDROID_HINT;
  return GENERIC_HINT;
}

// Named apps with unambiguous tokens. Order matters only for labelling.
const NAMED: { app: string; test: RegExp }[] = [
  { app: "Gmail", test: /\bGSA\// },
  { app: "Facebook", test: /\bFBAN\b|\bFBAV\//i },
  { app: "Instagram", test: /\bInstagram\b/i },
  { app: "Line", test: /\bLine\//i },
  { app: "Twitter/X", test: /\bTwitter\b/i },
  { app: "TikTok", test: /musical_ly|BytedanceWebview/i },
  { app: "Snapchat", test: /\bSnapchat\b/i },
];

// Generic Android System WebView. Hosting apps embed Chromium and expose
// either the explicit "; wv" token (older) or a "Version/x.x ... Chrome"
// signature that a real Chrome browser never emits (Chrome drops Version/).
// Real Chrome on Android also lacks "; wv". Be conservative: require an
// Android UA and one of those webview signals, and explicitly exclude
// Samsung Internet / other standalone browsers that ship their own token.
function isAndroidWebView(ua: string): boolean {
  if (!/android/i.test(ua)) return false;
  if (/SamsungBrowser|EdgA\/|OPR\/|FxiOS|Firefox\//i.test(ua)) return false;
  if (/;\s*wv\b/i.test(ua)) return true;
  // Version/x.x present alongside Chrome => embedded webview, not real Chrome.
  if (/\bVersion\/\d+(\.\d+)?\b/.test(ua) && /\bChrome\/\d+/.test(ua)) return true;
  return false;
}

/**
 * Detect common in-app webviews from a user-agent string.
 * Pure function; defaults to navigator.userAgent when called client-side.
 */
export function detectInAppBrowser(ua?: string): InAppBrowserResult {
  const agent =
    ua ??
    (typeof navigator !== "undefined" && navigator.userAgent
      ? navigator.userAgent
      : "");

  const hint = platformHint(agent);

  if (!agent) return { isInApp: false, app: null, hint };

  for (const { app, test } of NAMED) {
    if (test.test(agent)) return { isInApp: true, app, hint };
  }

  if (isAndroidWebView(agent)) {
    return { isInApp: true, app: "in-app browser", hint };
  }

  return { isInApp: false, app: null, hint };
}

import { describe, it, expect } from "vitest";
import { detectInAppBrowser } from "@/lib/util/in-app-browser";

// Real-world-ish UA strings for each target webview.
const UAS = {
  // Normal browsers — must NOT false-positive.
  chromeAndroid:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36",
  safariIOS:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
  chromeDesktop:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  firefoxAndroid:
    "Mozilla/5.0 (Android 14; Mobile; rv:125.0) Gecko/125.0 Firefox/125.0",

  // In-app webviews — MUST detect.
  androidWebView:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UQ1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0.0.0 Mobile Safari/537.36",
  gmailGSA:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/322.0.0 Mobile/15E148 Safari/604.1",
  facebookFBAN:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/456.0.0.0]",
  facebookFBAV:
    "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36 [FBAV/456.0.0.0]",
  instagram:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 320.0.0.0 (iPhone15,2; iOS 17_4; en_US)",
  line:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Line/14.5.0",
  twitter:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Twitter for iPhone",
  tiktokMusically:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_34.0.0 trill_340000",
  tiktokBytedance:
    "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0.0.0 Mobile Safari/537.36 BytedanceWebview/d8a21c",
  snapchat:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Snapchat/12.80.0.0 (iPhone15,2; iOS 17_4; gzip)",
};

describe("detectInAppBrowser — normal browsers (no false positives)", () => {
  it("does not flag Chrome on Android", () => {
    expect(detectInAppBrowser(UAS.chromeAndroid).isInApp).toBe(false);
  });
  it("does not flag Safari on iOS", () => {
    expect(detectInAppBrowser(UAS.safariIOS).isInApp).toBe(false);
  });
  it("does not flag Chrome on desktop", () => {
    expect(detectInAppBrowser(UAS.chromeDesktop).isInApp).toBe(false);
  });
  it("does not flag Firefox on Android", () => {
    expect(detectInAppBrowser(UAS.firefoxAndroid).isInApp).toBe(false);
  });
  it("returns app null and a non-empty hint even when not in-app", () => {
    const r = detectInAppBrowser(UAS.chromeAndroid);
    expect(r.app).toBeNull();
    expect(typeof r.hint).toBe("string");
  });
});

describe("detectInAppBrowser — webviews (must detect)", () => {
  it("detects Android System WebView (; wv)", () => {
    const r = detectInAppBrowser(UAS.androidWebView);
    expect(r.isInApp).toBe(true);
    expect(r.app).toBeTruthy();
  });
  it("detects Gmail (GSA/)", () => {
    const r = detectInAppBrowser(UAS.gmailGSA);
    expect(r.isInApp).toBe(true);
    expect(r.app).toMatch(/gmail|google/i);
  });
  it("detects Facebook (FBAN)", () => {
    expect(detectInAppBrowser(UAS.facebookFBAN).isInApp).toBe(true);
  });
  it("detects Facebook (FBAV)", () => {
    expect(detectInAppBrowser(UAS.facebookFBAV).isInApp).toBe(true);
  });
  it("detects Instagram", () => {
    const r = detectInAppBrowser(UAS.instagram);
    expect(r.isInApp).toBe(true);
    expect(r.app).toMatch(/instagram/i);
  });
  it("detects Line", () => {
    expect(detectInAppBrowser(UAS.line).isInApp).toBe(true);
  });
  it("detects Twitter/X", () => {
    expect(detectInAppBrowser(UAS.twitter).isInApp).toBe(true);
  });
  it("detects TikTok (musical_ly)", () => {
    expect(detectInAppBrowser(UAS.tiktokMusically).isInApp).toBe(true);
  });
  it("detects TikTok (BytedanceWebview)", () => {
    expect(detectInAppBrowser(UAS.tiktokBytedance).isInApp).toBe(true);
  });
  it("detects Snapchat", () => {
    expect(detectInAppBrowser(UAS.snapchat).isInApp).toBe(true);
  });
});

describe("detectInAppBrowser — platform-appropriate hints", () => {
  it("gives an iOS-flavored hint for an iOS webview", () => {
    const r = detectInAppBrowser(UAS.gmailGSA);
    expect(r.hint.toLowerCase()).toMatch(/safari|share/);
  });
  it("gives an Android-flavored hint for an Android webview", () => {
    const r = detectInAppBrowser(UAS.androidWebView);
    expect(r.hint.toLowerCase()).toMatch(/open in browser|⋮/);
  });
});

describe("detectInAppBrowser — robustness", () => {
  it("handles empty UA without throwing", () => {
    const r = detectInAppBrowser("");
    expect(r.isInApp).toBe(false);
  });
});

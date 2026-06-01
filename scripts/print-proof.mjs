// Print-emulation proof for the "Download PDF" feature.
//
// Why this exists: jsdom (the unit-test env) applies neither @media print CSS
// nor layout, so unit tests CANNOT catch a blank-PDF regression. This drives a
// real Chromium with `emulateMedia({ media: 'print' })` and asserts the
// findings+plan are actually VISIBLE and laid-out in the print view.
//
// It uses the EXACT scoped PRINT_STYLES string shipped in components/PlanExport.tsx
// (read from source at runtime — no hand-copy) and reproduces the real DOM
// topology the BLOCKER depended on:
//   <main> → wrapper div → inner div → (page content)   ← deep nesting
//   <body> → #plan-export-root (portaled, direct child)  ← the print region
// Asserting in this topology proves the old `main > *:not(#root){display:none}`
// trap (which collapsed the wrapper and took a grandchild root down with it)
// cannot recur, because the reveal is visibility-based and the root is a direct
// child of <body>.

import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const src = readFileSync(path.join(repoRoot, "components/PlanExport.tsx"), "utf8");

// Extract the exact PRINT_STYLES template literal that ships.
const m = src.match(/const PRINT_STYLES = `([\s\S]*?)`;/);
if (!m) {
  console.error("FAIL: could not extract PRINT_STYLES from PlanExport.tsx");
  process.exit(1);
}
const PRINT_STYLES = m[1];

// Known marker strings the printed page must paint.
const FINDING = "Assessment Recommendation Marker XYZ"; // findings/recommendation
const EXERCISE = "Barbell Back Squat"; // a plan exercise heading

// Page reproduces the real topology: dark app body + grain ::before + nav +
// a deeply-nested <main> page tree, plus the portaled print root as a direct
// child of <body>.
const html = `<!doctype html>
<html>
<head><meta charset="utf-8">
<style>
  html, body { margin: 0; background: #0c0a09; color: #e7e5e4; }
  body::before { content: ""; position: fixed; inset: 0; background: rgba(255,255,255,0.02); }
</style>
<style id="scoped-print">${PRINT_STYLES}</style>
</head>
<body>
  <nav data-testid="nav">app nav chrome</nav>
  <main>
    <div class="page-wrapper">
      <div class="inner">
        <h1 id="screen-heading">On-screen training view</h1>
        <p>This is the normal app content inside main → wrapper → inner.</p>
      </div>
    </div>
  </main>

  <!-- Portaled print region: DIRECT child of body (as createPortal(content, document.body) yields) -->
  <div id="plan-export-root" class="bg-white text-stone-900" style="font-family:'JetBrains Mono',ui-monospace,monospace">
    <div style="max-width:42rem;margin:0 auto;padding:2rem">
      <div class="frame-header">FRAME</div>
      <h2>Assessment</h2>
      <p id="finding">${FINDING}</p>
      <h2>Program</h2>
      <table><tbody>
        <tr><td id="exercise">${EXERCISE}</td><td>4</td><td>6-8</td><td>2</td></tr>
      </tbody></table>
    </div>
  </div>
</body>
</html>`;

function describeVisible(loc) {
  return loc.evaluate((el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      visibility: cs.visibility,
      display: cs.display,
      boxW: Math.round(r.width),
      boxH: Math.round(r.height),
    };
  });
}

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(html, { waitUntil: "load" });

let failures = 0;
const log = (ok, msg) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${msg}`);
  if (!ok) failures++;
};

// ── Sanity: SCREEN media — print root hidden, app content shown ────────────────
await page.emulateMedia({ media: "screen" });
const rootScreen = await describeVisible(page.locator("#plan-export-root"));
log(rootScreen.display === "none", `[screen] #plan-export-root display:none (got "${rootScreen.display}")`);
const headingScreenVisible = await page.locator("#screen-heading").isVisible();
log(headingScreenVisible, `[screen] on-screen app heading visible (got ${headingScreenVisible})`);

// ── The real proof: PRINT media ────────────────────────────────────────────────
await page.emulateMedia({ media: "print" });

const rootPrint = await describeVisible(page.locator("#plan-export-root"));
log(rootPrint.visibility === "visible", `[print] #plan-export-root visibility:visible (got "${rootPrint.visibility}")`);
log(rootPrint.display !== "none", `[print] #plan-export-root not display:none (got "${rootPrint.display}")`);
log(rootPrint.boxW > 0 && rootPrint.boxH > 0, `[print] #plan-export-root has non-zero box (${rootPrint.boxW}x${rootPrint.boxH})`);

const finding = await describeVisible(page.locator("#finding"));
log(finding.visibility === "visible", `[print] findings text visibility:visible (got "${finding.visibility}")`);
log(finding.boxW > 0 && finding.boxH > 0, `[print] findings text has non-zero box (${finding.boxW}x${finding.boxH})`);

const exercise = await describeVisible(page.locator("#exercise"));
log(exercise.visibility === "visible", `[print] plan exercise visibility:visible (got "${exercise.visibility}")`);
log(exercise.boxW > 0 && exercise.boxH > 0, `[print] plan exercise has non-zero box (${exercise.boxW}x${exercise.boxH})`);

// Marker text really paints (visible per Playwright's own visibility heuristic).
const findingShown = await page.locator("#finding").isVisible();
log(findingShown, `[print] findings marker "${FINDING}" isVisible (got ${findingShown})`);
const exerciseShown = await page.locator("#exercise").isVisible();
log(exerciseShown, `[print] exercise marker "${EXERCISE}" isVisible (got ${exerciseShown})`);

// And the app chrome / nested screen content is hidden in print (reveal is scoped).
const navPrint = await describeVisible(page.locator('[data-testid="nav"]'));
log(navPrint.visibility === "hidden", `[print] app nav chrome visibility:hidden (got "${navPrint.visibility}")`);
const screenHeadingPrint = await describeVisible(page.locator("#screen-heading"));
log(screenHeadingPrint.visibility === "hidden", `[print] nested main content visibility:hidden (got "${screenHeadingPrint.visibility}")`);

await browser.close();

console.log(`\n${failures === 0 ? "ALL PASS" : failures + " FAILURE(S)"}`);
process.exit(failures === 0 ? 0 : 1);

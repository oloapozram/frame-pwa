# FRAME · PHASE 3 SPEC

> Periodization Mechanics
> The bridge between passive logging (Phase 1) and AI-generated plans (Phase 2)
> Makes the app actively useful, not just a log

---

## Why Phase 3 exists

Phase 1 = static logger. User reads the program, logs sets, manages periodization mentally.

Phase 2 = AI plan generation. User gets a personalized plan. But the plan is just a list of exercises — the app doesn't help the user *execute* the periodization.

Phase 3 = the app becomes a periodization coach. It knows what week you're on, what phase you're in, what RIR to target *today*, when to deload, when to rotate exercises, and what load to attempt based on last session.

This is what separates Frame from generic loggers (which just record) and from generic plan apps (which just prescribe a static program). Frame adapts week-to-week to where the user actually is.

---

## Core features

### 1 · Mesocycle tracking

Every active Program has an active Mesocycle. Mesocycle = 8 weeks of training + 1 deload week.

Each user's current state:
- Current mesocycle number (1, 2, 3...)
- Current week within mesocycle (1–9)
- Current phase (Accumulation / Build / Peak / Deload)
- Days elapsed in current week
- Sessions completed this week vs prescribed

Week advances automatically on Sunday at midnight (user's local timezone) OR when all prescribed sessions for the week are marked complete (whichever comes first). User can manually advance/rewind if they miss or get ahead.

### 2 · Contextual RIR display

The program data has static RIR (e.g., "RIR 0-1"). Phase 3 shows the *target for today* based on the mesocycle phase:

| Phase | Compound RIR | Isolation RIR |
|---|---|---|
| Week 1 — Re-test | 2 | 1 |
| Week 2 — Accumulation | 2 | 1 |
| Weeks 3–5 — Build | 1 | 0–1 |
| Weeks 6–8 — Peak | 0–1 | 0 |
| Week 9 — Deload | 4+ | 4+ |

Exercise card shows: "Today's target: RIR 1" (not just the static range).

### 3 · Load progression suggestions

Based on last session's actual performance + the progression rule, the app suggests today's load.

**Rule:** If last session hit top of rep range × all sets at target RIR → suggest +2.5 kg.

Example display:
> Last session: 30kg × 8 RIR 2
> Today's target: 32.5kg × 8 RIR 1
> *(based on progression: top of range hit clean last week)*

User taps to accept (auto-fills the input) or overrides. Stored as `prescribedLoad` vs `actualLoad` in the SetLog for later review.

### 4 · Auto-regulation alerts

If user can't hit prescribed load within 20% on the first set:
- App detects (after first set logged)
- Surfaces inline alert: "Load feels heavy today. Drop 10–15% for this session? You can return to prescribed next time."
- Tap to auto-adjust prescribed for rest of today's sets
- Two consecutive trigger days for the same exercise → suggest early deload

### 5 · Deload week protocol

Week 9 automatically routes to deload mode:
- All exercises show prescribed: 50% load, 50% sets, RIR 4+
- Skip rotation swaps during deload
- Different visual treatment (calmer, less aggressive UI)
- Reminder at top: "Deload week. Don't chase PRs. Recovery is the work."
- Auto-advance to mesocycle N+1 at end of deload week

### 6 · Pattern rotation reminders

Per v7 plan: rotate ONE exercise per week across weeks 2–4 of each mesocycle.

| Mesocycle week | Action |
|---|---|
| 1 | Re-test (no swaps) |
| 2 | Swap MON #1 (chest pressing variation) |
| 3 | Swap TUE #1 (quad compound variation) |
| 4 | Swap FRI #1 (posterior chain variation) |
| 5–8 | Build on new exercises |
| 9 | Deload |

Phase 3 prompts the user at the right week:
- Week 2 Monday: banner says "Time to rotate Monday's first exercise. Pick a new chest pressing variation."
- Show rotation pool for that muscle group, ordered by similarity
- User selects → new exercise persists for rest of mesocycle (and into next mesocycle until next rotation)

### 7 · Load carryforward between mesocycles

End of mesocycle 1, start of mesocycle 2:

- App calculates: mesocycle 1's week 1 starting loads + 2.5 kg on each compound
- Presents to user: "Mesocycle 2 starts with these loads. Adjust if needed."
- User accepts or modifies before week 1 starts
- If user can't hit +2.5kg on first attempt → fall back to mesocycle 1's week 1 load (logged as "stall," informs next mesocycle planning)
- If user crushes +2.5kg → suggests +5kg for next mesocycle

### 8 · Mesocycle dashboard (new screen)

A "Cycle" view in settings or its own tab:

- Current mesocycle / week / phase / days remaining
- Visual: timeline showing weeks 1–9 with current week highlighted
- Volume completed this mesocycle vs prescribed (per muscle group)
- Top lifts: last 3 mesocycles' best sets to show progression
- Next rotation: "Week 4 — Friday posterior chain swap in 5 days"
- Manual override controls (rare but available): advance week, trigger deload, restart mesocycle

---

## Schema additions

```typescript
interface Mesocycle {
  id: string;
  userId: string;
  programId: string;       // which program this mesocycle is running
  number: number;          // 1, 2, 3, ...
  startedAt: string;       // ISO timestamp
  currentWeek: number;     // 1–9
  phase: 'accumulation' | 'build' | 'peak' | 'deload';
  weekStartedAt: string;   // when current week began (for advance logic)
  completedAt?: string;    // null until mesocycle ends
  rotationsCompleted: { week: number; exerciseId: string; newExerciseId: string }[];
  notes?: string;          // user notes per mesocycle
}

interface SetLog {
  // ... existing fields from Phase 1
  prescribedWeight?: number;   // what the app suggested
  prescribedReps?: number;
  prescribedRir?: number;
  mesocycleId: string;         // FK to Mesocycle
  mesocycleWeek: number;
  autoRegulated: boolean;      // true if user accepted auto-reg drop
}

interface ProgressionRule {
  exerciseId: string;
  userId: string;
  type: 'compound' | 'isolation';
  // Compound: linear progression rule (+2.5kg when top reps hit)
  // Isolation: rep progression first, then load
  currentBaseline: number;    // current "best" load reference
  consecutiveStalls: number;  // counter for stall detection
  lastUpdated: string;
}
```

All scoped by `userId` and respect existing RLS.

---

## Mesocycle phase rules (codified)

Stored as a TypeScript constant `lib/periodization/phases.ts`:

```typescript
export const PHASE_RULES = {
  1: { phase: 'accumulation', compoundRIR: 2, isolationRIR: 1, allowRotation: false, label: 'Re-test' },
  2: { phase: 'accumulation', compoundRIR: 2, isolationRIR: 1, allowRotation: true, rotationDay: 'mon', label: 'Accumulation' },
  3: { phase: 'build', compoundRIR: 1, isolationRIR: 1, allowRotation: true, rotationDay: 'tue', label: 'Build' },
  4: { phase: 'build', compoundRIR: 1, isolationRIR: 1, allowRotation: true, rotationDay: 'fri', label: 'Build' },
  5: { phase: 'build', compoundRIR: 1, isolationRIR: 0, allowRotation: false, label: 'Build' },
  6: { phase: 'peak', compoundRIR: 0, isolationRIR: 0, allowRotation: false, label: 'Peak' },
  7: { phase: 'peak', compoundRIR: 0, isolationRIR: 0, allowRotation: false, label: 'Peak' },
  8: { phase: 'peak', compoundRIR: 0, isolationRIR: 0, allowRotation: false, label: 'Peak' },
  9: { phase: 'deload', compoundRIR: 4, isolationRIR: 4, allowRotation: false, label: 'Deload', loadMultiplier: 0.5, setMultiplier: 0.5 },
};
```

For RIR ranges in static program data (e.g., "0-1"): use phase RIR as the target, fall back to lower end of static range if phase RIR exceeds it.

---

## UI additions

### Training tab header
Add a contextual banner above the exercise list:

```
WEEK 3 · BUILD PHASE · Target RIR 1
3 of 4 sessions done · Rotation tomorrow (TUE #1 quad)
```

Click to expand into mini mesocycle overview.

### Exercise card (updated)
Each card now shows:

```
01  UNILATERAL SMITH BENCH · 15°
    4 × 6-10/side · target RIR 1 (build phase)
    prev: 30kg × 8 RIR 2 · suggested: 32.5kg × 8
    [1/4]
```

The "suggested" is computed per the progression rule. User can tap to auto-fill the inputs.

### Rotation prompt (week 2 trigger)
Modal/banner on Monday of week 2:

```
TIME TO ROTATE

Today you swap Monday's first exercise.
This keeps the same chest stimulus from a different angle.

Current: Unilateral Smith Bench · 15°

Pick from rotation pool:
○ Incline Chest Press Machine
○ Flat Machine Chest Press
○ Incline DB Press
○ Cable Press

[Skip rotation this mesocycle]  [Confirm swap]
```

### Deload week (week 9)
Banner across the top:

```
DELOAD WEEK
Don't chase PRs. Half the load. Half the sets. Recovery is the work.
```

Exercise cards muted color palette (less orange, more gray). Prescribed loads automatically halved. RIR shown as "4+".

### Mesocycle complete screen
End of week 9:

```
MESOCYCLE 1 COMPLETE

Top lifts this block:
  Pendulum Squat   80kg × 6 → 95kg × 5  +15kg
  Trap Deadlift    100kg × 6 → 115kg × 6 +15kg
  Smith Bench L/R  30kg × 8 / 32.5kg × 8 → 37.5kg / 40kg
  ...

Mesocycle 2 starts at +2.5kg on each compound. Review?

[Adjust loads]  [Confirm and start MC2]
```

### Cycle dashboard (new tab or settings section)
- Timeline visualization (weeks 1–9 with current highlighted)
- Per-muscle volume completed
- Top lifts trend (last 3 mesocycles)
- Upcoming rotations
- Manual overrides (advance, rewind, restart, force deload)

---

## Auto-regulation logic (precise)

```typescript
function checkAutoRegulation(currentSet: SetLog, lastSession: SetLog[]): AutoRegSuggestion | null {
  if (!lastSession.length) return null;
  
  const lastTopSet = Math.max(...lastSession.map(s => s.weight));
  const todayLoad = currentSet.prescribedWeight;
  const todayActual = currentSet.weight;
  
  // Did they hit at least 80% of yesterday's load?
  if (todayActual < lastTopSet * 0.8) {
    return {
      type: 'load-drop-suggested',
      suggestedLoad: lastTopSet * 0.875,  // -12.5% from last
      message: "Load feels heavy today. Drop ~12% for this session?",
    };
  }
  
  return null;
}

function checkStallDeload(progressionLog: ProgressionRule, mesocycleWeek: number): DeloadSuggestion | null {
  if (progressionLog.consecutiveStalls >= 2 && mesocycleWeek < 9) {
    return {
      type: 'early-deload-suggested',
      message: "Two consecutive stalls on this lift. Consider an early deload for this exercise or the full mesocycle.",
    };
  }
  return null;
}
```

---

## AI integration (cross-cutting with Phase 2)

When Phase 2's AI generates a plan, the output now includes mesocycle structure metadata:

```typescript
interface GeneratedProgram {
  // ... existing fields
  periodization: {
    mesocycleLength: 8 | 12;   // 8 weeks for most, 12 for advanced lifters
    phases: PhaseConfig[];
    rotationSchedule: RotationConfig[];
    deloadProtocol: DeloadConfig;
  };
}
```

For non-hypertrophy goals (strength, athletic performance), the AI generates different periodization:

| Goal | Mesocycle structure |
|---|---|
| Hypertrophy (default) | 8 wk + 1 deload, accumulation → build → peak |
| Strength | 4 wk + 1 deload, intensification cycles |
| Athletic performance | 3 wk + 1 deload, integrated with sport schedule |
| Fat loss only | 6 wk + 1 deload, lower volume, maintenance intensity |

---

## Implementation order

1. **Mesocycle schema + migrations** — add Mesocycle and ProgressionRule tables, extend SetLog
2. **PHASE_RULES constant + week advance logic** — automatic week progression on Sunday or session-complete
3. **Contextual RIR display** — calculate today's target RIR from phase rules, show on exercise cards
4. **Progression suggestion logic** — analyze last session, compute suggested load, render in card
5. **Auto-regulation alerts** — detect heavy days, surface suggestions inline
6. **Rotation prompt UI** — week 2/3/4 banners + selection modal
7. **Deload week mode** — visual treatment + auto-halved prescriptions
8. **Mesocycle complete screen + carryforward** — end-of-block summary + next mesocycle setup
9. **Cycle dashboard tab** — full mesocycle overview with timeline and trends
10. **AI integration update** — modify Phase 2 plan generation to output periodization metadata
11. **Manual overrides** — advance/rewind/restart controls for edge cases

Estimate: 15–20 hours of focused work with Claude Code. Most complex piece is auto-regulation logic and the mesocycle dashboard — budget extra time on those.

---

## Edge cases to handle

### Missed week
User skips a week (vacation, illness). On return:
- App detects last session was >7 days ago
- Surfaces: "It's been 10 days since your last session. How do you want to continue?"
- Options: "Pick up where I left off" / "Restart this week" / "Pause mesocycle for now"

### Manual exercise swap mid-mesocycle (non-scheduled)
User wants to swap an exercise outside the prescribed rotation week:
- Allowed, but warn: "Swapping outside scheduled rotation breaks progression tracking on this lift. Continue?"
- If confirmed, new exercise starts at user-entered load, no progression suggestion for first session
- Old exercise's progression data archived, not deleted

### User wants to extend a mesocycle past 9 weeks
Allowed via manual override. App warns: "Most lifters benefit from a deload every 8–10 weeks. Skip deload anyway?"

### Goal changes mid-mesocycle
User's goal shifts (e.g., from recomp to strength focus). Trigger Phase 2 AI re-generation:
- Save current mesocycle progress
- Generate new program
- User reviews and accepts → new program takes effect at next mesocycle (don't disrupt current week)

### Strength stall on multiple lifts simultaneously
If 3+ exercises trigger stall in same week → suggest early deload for whole mesocycle, not per-exercise.

---

## What this is NOT

- NOT a coaching app — periodization rules are heuristic, not coaching judgment
- NOT a strength sport specialist — works for hypertrophy and general fitness; for powerlifting/oly specifically, send users to specialized programs
- NOT a meal periodization tool — diet adjustments tied to mesocycle phases are out of scope (interesting future feature, not now)
- NOT a perfect autoregulation engine — heuristics will sometimes be wrong; user override is always available

---

## Voice consistency

Periodization messaging should match Frame's voice (see `frame-voice-examples.md`):

- Direct, no fluff — "Deload week. Half the load. Half the sets." not "Time for a well-deserved recovery period!"
- Honest about trade-offs — "Skipping deload often works short-term, accumulates fatigue debt long-term."
- Respect autonomy — every auto-reg suggestion has an "ignore" option, no nagging
- Acknowledge reality — "Two consecutive stalls. Probably need to deload or change exercise — your call."

---

## Prerequisites for build

- Phase 1 live (auth, schemas, training tab functional)
- Phase 2 can be in progress or complete — Phase 3 doesn't strictly require Phase 2's AI features, but the AI integration step (#10 above) requires Phase 2 to be at least partially built

If Phase 2 isn't built yet, Phase 3 can ship with the v7 program hardcoded as the default mesocycle structure. AI integration is the final step that wires the two phases together.

---

*End of Phase 3 spec. Build after or alongside Phase 2. Periodization mechanics are what make Frame's app genuinely useful — without them, it's a logger; with them, it's a coach.*

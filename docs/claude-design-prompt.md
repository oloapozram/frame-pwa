# Claude Design brief — design Frame from scratch

Paste this into a fresh conversation at `claude.ai/design`. Optionally attach 2-3 screenshots of the current Frame screens (workout logging, login, training page) so it has anchors to depart from.

---

# Frame

Frame is a mobile-first PWA for serious lifters tracking gym workouts, protein intake, body weight, and progress photos. The current build exists — Next.js 14 + Tailwind, dark mode native — but I want you to take this brief and design **the version of Frame that would make me delete every other fitness app on my phone**. Fresh canvas, my constraints, your creative range.

## Who uses Frame

A single archetype, not a market:

- Serious lifter — knows what RIR is, follows a written program, deviates only intentionally
- Trains 4–6×/week, sessions 60–90 min
- Tracks because they're recomping, cutting, or chasing a specific physique — not because they want a "fitness journey app"
- Has used Strong, Hevy, FitBod, Boostcamp — finds them all too cluttered, too marketing-coded, too cheerful
- Doesn't want streaks, badges, gamification, social, or pep talks
- Wants: log fast → see the truth → get out

## Voice (this matters as much as the visual)

Like a quietly competent training partner. Anti-sycophancy. No "Great job!" / "You crushed it!" / "Keep going, champ!" — none of that. Examples of what Frame actually says:

- "Three sets in, you're still on last week's weight. Increase 2.5kg or close the lift?"
- "Photo upload reads 3% leaner than 6 weeks ago. Not a fluke — same light, same pose."
- "Your shoulder constraint says no OHP. You logged OHP. Note the reason or swap it."

It tells you what is. It never asks how you feel. Carry this voice into every empty state, every confirmation, every error.

## Visual language (this is where you start — depart if you have a better idea, but explain)

- Background: near-black (`#0c0a09` / stone-950)
- Surfaces: layered dark grey (stone-900 / stone-800), separated by 1px borders not shadows
- Primary accent: orange (`#f97316`) — used sparingly, only for the one thing the user should do next
- Type: mono only — IBM Plex Mono, JetBrains Mono, or Berkeley Mono. No sans-serif anywhere
- Corners: sharp. No `rounded-*`. Ever.
- Type rhythm: 12–14px default, dense. Larger only on the *active* number being entered/edited
- Touch targets: 44px minimum; primary actions in the thumb zone (bottom half of screen)
- Icons: stroke only, 1px (lucide-style). No filled / colored icons
- No emojis in UI

Aesthetic references to pull from (not literally, just the energy): Linear's app, Vercel's dashboard, Soviet brutalist typography posters, military instrument readouts, the side of a Carhartt jacket.

## Constraints I want you to design around

- **One-handed use.** Phone propped on a bench between sets. Other hand chalky, sweaty, holding water.
- **Glance and go.** User sees the screen 4–8 seconds at a time, ~20 times per session.
- **Gym lighting.** Sometimes harsh outdoor (rooftop gyms), sometimes neon-shadow indoor.
- **Offline-first.** PWA, may have no signal in basement gyms. Optimistic UI everywhere — never gate user action on a network round-trip.
- **No notifications except training reminders.** Frame never beeps about hydration goals.

## What I want from you

Design **the daily-use core of Frame** — the screens a lifter touches every workout day:

1. **Home / today** — what session is queued, what's been logged today (weight, protein), latest progress photo glance
2. **Workout in progress** — the exercise card and the set-logging interaction. Your call on the speed-vs-flexibility tradeoff; explain it
3. **Between-exercise screen** — the moment between finishing one lift and starting the next (rest timer? next-lift preview? both?)
4. **Protein log** — fast-add, daily total at a glance, recent foods
5. **Weight log** — chart + add interaction
6. **Photo capture + compare** — two side-by-side, slider or fade
7. **Settings / program switcher** — minimal but complete

For each screen, give me **two distinct creative directions**: one *safe* (a confident execution of the visual language above) and one *risky* (a real departure — earn it). Show both. I'll tell you which to push further.

## Bonus: exercise your stronger capabilities

If the tradeoffs make sense for Frame, try:

- A custom slider for "today's intensity" that lets me drag to recalibrate the session plan inline
- Voice-input affordance on the workout screen (push-to-talk: "ten at sixty, last set was eight")
- Live data — animate a real chart where I drag a projected point and the curve recomputes
- Subtle motion / micro-interactions — but **only as feedback**, never as decoration

## What NOT to do

- No light mode. Frame is dark-only.
- No rounded corners. Anywhere. This is the single hardest constraint.
- No sans-serif.
- No "Great workout!" / "Crushing it!" copy. No exclamation marks in UI strings.
- No social features. No share buttons. No leaderboards.
- No mascots, illustrations, cartoon empty-states.
- No friction the lifter has to think about (modals between sets, confirmations on auto-saves, "are you sure?" dialogs).
- No marketing-app warmth. Frame is a tool, not a friend.

## Output format

- Standalone HTML files, one per screen × two directions (so ~14 files)
- Mobile viewport (390×844), centered on a dark page background so I can preview on desktop
- Click-through interactivity for each direction's core flow
- Tailwind via CDN is fine
- At the top of each file, a comment block (1 paragraph) explaining: **what risk this direction takes** and **what about Frame's voice/audience this leans into**

Optional but valued: a `system.html` showing your distilled design tokens (color swatches, type scale, spacing rhythm, touch-target grid, icon library) so all 14 screens stay consistent.

---

When you're done, I'll pick the directions that land and we'll iterate. If anything in this brief contradicts itself or seems lazy, push back — I'd rather you ask one sharpening question than build the wrong thing.

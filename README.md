# Frame

A mobile-first PWA for serious lifters. Frame tracks workouts, protein, bodyweight, and progress photos, and uses AI to turn a goal photo into an honest, evidence-based training plan that adapts week to week.

Most fitness apps are loggers (they record) or plan generators (they prescribe a static program). Frame does both, and adds a periodization coach on top: it knows what week of the mesocycle you're on, what RIR to target today, when to deload, and what load to attempt based on your last session.

## Features

- **Training** — daily session view with per-exercise set logging, suggested loads from last session, RIR targets, and exercise substitutions.
- **Periodization** — 8-week mesocycles with auto phase progression (accumulation -> build -> peak -> deload), load progression, and rotation prompts.
- **Protein** — daily protein ring against a target, custom foods, and quick-add anchors.
- **Weight** — bodyweight history with trend charting (the real macro feedback loop).
- **Frame** — the hero screen: current physique vs goal, AI body-composition readouts, gap analysis, and a trajectory chart.
- **AI onboarding** — analyze a current photo and a goal photo, run a realistic-expectation assessment, and generate a full program + macros. The AI voice is deliberately anti-sycophantic: it pushes back when goals conflict with anatomy, frame, or training age, and never gives medical advice.
- **PWA** — installable, offline-friendly, mono-only type with a single accent color.
- **Placeholder mode** — runs locally with empty states and no auth gate when Supabase env vars are blank, so you can explore the UI without a backend.

## Stack

- [Next.js](https://nextjs.org) 14 (App Router) + React 18 + TypeScript
- [Supabase](https://supabase.com) — Postgres, Auth (magic link), Storage, Row-Level Security
- [Anthropic](https://docs.anthropic.com) Claude for photo analysis and plan generation
- [TanStack Query](https://tanstack.com/query), [Zustand](https://zustand-demo.pmnd.rs), [Recharts](https://recharts.org)
- Tailwind CSS, `next-pwa`
- Vitest + Testing Library + Playwright

## Local setup

```bash
npm install
cp .env.example .env.local   # fill in your own values (optional — blank runs in placeholder mode)
npm run dev
```

Open http://localhost:3000.

### Environment

Copy `.env.example` to `.env.local`. With every value blank, the app runs in **placeholder mode** (empty states, no auth). To run against a real backend, fill in:

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key |
| `ANTHROPIC_API_KEY` | server-side key for AI photo analysis + plan generation |
| `ANTHROPIC_MODEL` | model alias (defaults to `claude-sonnet-4-5`) |

### Database

SQL migrations live in `supabase/migrations/` and apply in order. Run them against your Supabase project via the SQL editor or the Supabase CLI:

```bash
supabase db push
```

To populate a fully-seeded demo account (program + assessment + onboarding state) after signing in once via `/login`:

```bash
node scripts/seed-demo-account.mjs --email=you@example.com
```

The seed script requires `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` and uses a synthetic demo persona.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | start the dev server |
| `npm run build` | production build |
| `npm run typecheck` | type-check with `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | run the Vitest suite |

## Deploy

Deploys cleanly to [Vercel](https://vercel.com). Set the four environment variables above in the project settings, point auth redirect URLs at your deployment in the Supabase dashboard, and push.

## License

MIT — see [LICENSE](./LICENSE).

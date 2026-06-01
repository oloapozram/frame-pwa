-- Frame Tab MVP: add kind to photo_entries, pose-drift columns to physique_analyses

-- P4 verified: photo_entries has no kind column
-- DEFAULT 'progress' backfills the 1 existing live row safely
alter table photo_entries
  add column if not exists kind text not null default 'progress'
  check (kind in ('progress', 'goal'));

-- Partial unique index: at most one goal photo per user
-- Uses a WHERE clause on kind so progress photos are unconstrained
create unique index if not exists idx_photo_entries_goal_per_user
  on photo_entries (user_id)
  where kind = 'goal';

-- Pose-drift columns for physique_analyses (v2 CV logic populates these)
alter table physique_analyses
  add column if not exists pose_drift_flag boolean not null default false;

alter table physique_analyses
  add column if not exists pose_reference_id uuid null references photo_entries(id) on delete set null;

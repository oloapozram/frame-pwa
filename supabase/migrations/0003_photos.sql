create table if not exists photo_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  type text not null check (type in ('front','side','back','abdomen')),
  storage_path text not null, -- e.g., 'user_id/2026-05-24-front.jpg'
  created_at timestamptz not null default now()
);
create index if not exists idx_photos_user_date on photo_entries(user_id, date);

-- Storage bucket created via Supabase dashboard / CLI separately:
-- bucket name: physique-photos, private, signed URLs only.
-- Storage policy (apply in dashboard or via SQL):
--   create policy "photos own only" on storage.objects for all
--     using (bucket_id = 'physique-photos' and (storage.foldername(name))[1] = auth.uid()::text)
--     with check (bucket_id = 'physique-photos' and (storage.foldername(name))[1] = auth.uid()::text);

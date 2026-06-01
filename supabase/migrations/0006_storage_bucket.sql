-- Create physique-photos bucket and RLS policies for it.
-- Bucket is private; signed URLs are used for display.

insert into storage.buckets (id, name, public)
values ('physique-photos', 'physique-photos', false)
on conflict (id) do nothing;

-- Own-folder policy: object name must start with auth.uid()/...
-- This means upload path convention is "{userId}/{date}-{type}-{uuid}.{ext}"

drop policy if exists "photos own read" on storage.objects;
create policy "photos own read"
  on storage.objects for select
  using (
    bucket_id = 'physique-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "photos own insert" on storage.objects;
create policy "photos own insert"
  on storage.objects for insert
  with check (
    bucket_id = 'physique-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "photos own update" on storage.objects;
create policy "photos own update"
  on storage.objects for update
  using (
    bucket_id = 'physique-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "photos own delete" on storage.objects;
create policy "photos own delete"
  on storage.objects for delete
  using (
    bucket_id = 'physique-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

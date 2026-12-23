-- Journal approval, feedback, and private family evidence storage.
alter table public.daily_logs
  add column status text not null default 'approved',
  add column reviewed_at timestamptz,
  add column reviewed_by uuid references auth.users(id),
  add column feedback text not null default '',
  add column evidence_path text;

alter table public.daily_logs
  add constraint daily_logs_status_check check (status in ('pending', 'approved', 'rejected'));
alter table public.daily_logs alter column status set default 'pending';

drop policy if exists "child writes journal" on public.daily_logs;
drop policy if exists "child updates own daily journal" on public.daily_logs;

create policy "child creates pending journal" on public.daily_logs for insert to authenticated
  with check (daily_logs.family_id = public.current_family_id() and daily_logs.status = 'pending' and exists (
    select 1 from public.children c where c.id = daily_logs.child_id and c.family_id = daily_logs.family_id and c.auth_user_id = auth.uid()));

create policy "child edits pending journal" on public.daily_logs for update to authenticated
  using (daily_logs.family_id = public.current_family_id() and daily_logs.status = 'pending' and exists (
    select 1 from public.children c where c.id = daily_logs.child_id and c.family_id = daily_logs.family_id and c.auth_user_id = auth.uid()))
  with check (daily_logs.family_id = public.current_family_id() and daily_logs.status = 'pending' and exists (
    select 1 from public.children c where c.id = daily_logs.child_id and c.family_id = daily_logs.family_id and c.auth_user_id = auth.uid()));

create policy "parent reviews family journals" on public.daily_logs for update to authenticated
  using (daily_logs.family_id = public.current_family_id() and public.is_family_parent())
  with check (daily_logs.family_id = public.current_family_id() and public.is_family_parent());

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('little-champion-evidence', 'little-champion-evidence', false, 8388608,
  array['image/jpeg','image/png','image/webp','image/heic']::text[])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "family members read evidence" on storage.objects for select to authenticated
  using (bucket_id = 'little-champion-evidence' and split_part(name, '/', 1) = public.current_family_id()::text);

create policy "child uploads own evidence" on storage.objects for insert to authenticated
  with check (bucket_id = 'little-champion-evidence'
    and split_part(name, '/', 1) = public.current_family_id()::text
    and exists (select 1 from public.children c
      where c.id::text = split_part(name, '/', 2) and c.family_id = public.current_family_id() and c.auth_user_id = auth.uid()));

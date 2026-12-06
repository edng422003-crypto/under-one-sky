-- Run this once in Supabase Dashboard > SQL Editor after the original schema.
-- Photo Booth community gallery metadata
create table if not exists public.photo_gallery (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  group_code text not null check (group_code in ('DN1','DN2','DN3','DNBNM')),
  image_url text not null,
  message text not null default '',
  created_at timestamptz not null default now()
);

alter table public.photo_gallery enable row level security;
grant select, insert on public.photo_gallery to anon, authenticated;
drop policy if exists "photo gallery is publicly readable" on public.photo_gallery;
create policy "photo gallery is publicly readable" on public.photo_gallery
  for select to anon, authenticated using (true);
drop policy if exists "participants can share photos" on public.photo_gallery;
create policy "participants can share photos" on public.photo_gallery
  for insert to anon, authenticated with check (
    char_length(name) between 1 and 80 and
    group_code in ('DN1','DN2','DN3','DNBNM')
  );
drop policy if exists "admins manage photo gallery" on public.photo_gallery;
create policy "admins manage photo gallery" on public.photo_gallery
  for all to authenticated using (public.is_uos_admin()) with check (public.is_uos_admin());

-- Public bucket for event photos. Do not upload sensitive/private images.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('uos-photos', 'uos-photos', true, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "public can view uos photos" on storage.objects;
create policy "public can view uos photos" on storage.objects
  for select to anon, authenticated using (bucket_id = 'uos-photos');
drop policy if exists "public can upload uos photos" on storage.objects;
create policy "public can upload uos photos" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'uos-photos');

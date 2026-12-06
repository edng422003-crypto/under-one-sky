-- Under One Sky: schema + Row Level Security
-- Run this entire file in Supabase Dashboard > SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  group_code text not null check (group_code in ('DN1','DN2','DN3','DNBNM')),
  created_at timestamptz not null default now()
);

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  group_code text not null check (group_code in ('DN1','DN2','DN3','DNBNM')),
  type text not null default 'Kỷ niệm đáng nhớ',
  title text not null default '',
  text text not null check (char_length(text) between 1 and 3000),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.wishes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  group_code text not null check (group_code in ('DN1','DN2','DN3','DNBNM')),
  "to" text not null default 'Tất cả mọi người',
  text text not null check (char_length(text) between 1 and 2000),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.visions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  group_code text not null check (group_code in ('DN1','DN2','DN3','DNBNM')),
  title text not null default 'My little dreams',
  items jsonb not null default '[]'::jsonb,
  shared boolean not null default true,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_uos_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_uos_admin() from public;
grant execute on function public.is_uos_admin() to anon, authenticated;

grant usage on schema public to anon, authenticated;
grant select, insert on public.members to anon, authenticated;
grant select, insert on public.memories to anon, authenticated;
grant select, insert on public.wishes to anon, authenticated;
grant select, insert on public.visions to anon, authenticated;
grant select on public.admin_users to authenticated;
grant update, delete on public.members, public.memories, public.wishes, public.visions to authenticated;

alter table public.members enable row level security;
alter table public.memories enable row level security;
alter table public.wishes enable row level security;
alter table public.visions enable row level security;
alter table public.admin_users enable row level security;

-- Members: participants can register and see the member directory; only admins can modify/delete.
drop policy if exists "members are readable" on public.members;
create policy "members are readable" on public.members for select to anon, authenticated using (true);
drop policy if exists "participants can register" on public.members;
create policy "participants can register" on public.members for insert to anon, authenticated with check (true);
drop policy if exists "admins manage members" on public.members;
create policy "admins manage members" on public.members for all to authenticated using (public.is_uos_admin()) with check (public.is_uos_admin());

-- Public can read visible posts and submit new ones. Admins can moderate all rows.
drop policy if exists "visible memories are readable" on public.memories;
create policy "visible memories are readable" on public.memories for select to anon, authenticated using (hidden = false or public.is_uos_admin());
drop policy if exists "participants submit memories" on public.memories;
create policy "participants submit memories" on public.memories for insert to anon, authenticated with check (hidden = false);
drop policy if exists "admins manage memories" on public.memories;
create policy "admins manage memories" on public.memories for all to authenticated using (public.is_uos_admin()) with check (public.is_uos_admin());

drop policy if exists "visible wishes are readable" on public.wishes;
create policy "visible wishes are readable" on public.wishes for select to anon, authenticated using (hidden = false or public.is_uos_admin());
drop policy if exists "participants submit wishes" on public.wishes;
create policy "participants submit wishes" on public.wishes for insert to anon, authenticated with check (hidden = false);
drop policy if exists "admins manage wishes" on public.wishes;
create policy "admins manage wishes" on public.wishes for all to authenticated using (public.is_uos_admin()) with check (public.is_uos_admin());

drop policy if exists "shared visions are readable" on public.visions;
create policy "shared visions are readable" on public.visions for select to anon, authenticated using ((shared = true and hidden = false) or public.is_uos_admin());
drop policy if exists "participants share visions" on public.visions;
create policy "participants share visions" on public.visions for insert to anon, authenticated with check (shared = true and hidden = false);
drop policy if exists "admins manage visions" on public.visions;
create policy "admins manage visions" on public.visions for all to authenticated using (public.is_uos_admin()) with check (public.is_uos_admin());

-- An admin can verify their own allow-list membership after signing in.
drop policy if exists "admins can read own admin record" on public.admin_users;
create policy "admins can read own admin record" on public.admin_users for select to authenticated using (user_id = (select auth.uid()));

-- Enable realtime for the shared tables safely (can be re-run).
-- Skip tables that are already members of supabase_realtime.
do $$
declare
  tbl text;
begin
  foreach tbl in array array['members', 'memories', 'wishes', 'visions'] loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end
$$;

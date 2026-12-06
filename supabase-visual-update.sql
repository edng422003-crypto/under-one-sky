-- Under One Sky visual update migration: Memory Wall stickers
-- Run once in Supabase Dashboard > SQL Editor. Safe to run more than once.
alter table public.memories add column if not exists stickers text[] not null default '{}'::text[];

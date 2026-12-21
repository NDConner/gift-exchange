-- Deeper gift-profile signal (all optional, additive):
--  * likes            — free-form "other things you like" beyond the fixed categories
--  * interest_details — per-category detail map, e.g. {"Clothes":"flannels, vintage tees"}
alter table public.profiles
  add column if not exists likes text[] not null default '{}',
  add column if not exists interest_details jsonb not null default '{}'::jsonb;

-- ============================================================================
-- 0020_profile_preferences.sql — richer, OPTIONAL profiles
--   Adds gift-relevant preference fields to profiles. All optional. Existing
--   rows get empty arrays / nulls — no data migration, nothing required of
--   anyone. profiles is already readable by any authenticated user (0001), so
--   givers can use these brands/interests to shop; updates stay owner-only.
-- Purely additive.
-- ============================================================================

alter table public.profiles
  add column if not exists gender          text,
  add column if not exists age_range       text,
  add column if not exists interests       text[] not null default '{}',
  add column if not exists favorite_brands text[] not null default '{}',
  add column if not exists sizes           text,
  add column if not exists about           text,
  add column if not exists onboarded_at    timestamptz;

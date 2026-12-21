-- Optional gift budget on the profile: a typical price range for gifts, used to
-- tune recommendations (and as the default for the "Budget" field in the generator).
alter table public.profiles
  add column if not exists budget text;

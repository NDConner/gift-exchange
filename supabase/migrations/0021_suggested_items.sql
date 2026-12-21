-- ============================================================================
-- 0021_suggested_items.sql — givers can add gift-idea items to a list,
--   OWNER-BLIND (same invariant as claims/comments).
--
--   THE INVARIANT EXTENDED: a list owner must never see items a giver suggested
--   for them. Enforced here in RLS (owner's SELECT returns zero suggested rows),
--   never in the front end. Other givers see suggestions and can claim/buy them;
--   the suggester manages their own. Verified by scripts/suggested-privacy.mjs.
--
--   suggested_by: NULL = the owner's own item (unchanged behavior);
--                 set   = the giver (auth user) who suggested it.
-- ============================================================================

alter table public.list_items
  add column if not exists suggested_by uuid references auth.users (id) on delete cascade;
create index if not exists list_items_suggested_by_idx on public.list_items (suggested_by);

-- ----------------------------------------------------------------------------
-- Rework list_items RLS.
--   Permissive policies OR together, so EVERY policy that could grant the owner
--   a SELECT must exclude suggested rows. Two do: owner_all and viewer_select.
-- ----------------------------------------------------------------------------

-- Owner: full control, but only of their OWN (non-suggested) items.
drop policy if exists list_items_owner_all on public.list_items;
create policy list_items_owner_all on public.list_items
  for all to authenticated
  using (
    exists (select 1 from public.lists l where l.id = list_id and l.owner_id = auth.uid())
    and suggested_by is null
  )
  with check (
    exists (select 1 from public.lists l where l.id = list_id and l.owner_id = auth.uid())
    and suggested_by is null
  );

-- Read access for anyone who can access the list, EXCEPT the owner is excluded
-- from suggested rows (that is the invariant).
drop policy if exists list_items_viewer_select on public.list_items;
create policy list_items_viewer_select on public.list_items
  for select to authenticated
  using (
    public.can_access_list(list_id)
    and (suggested_by is null or not public.is_list_owner(list_id))
  );

-- The suggester (a giver, never the owner) manages their own suggestion.
drop policy if exists list_items_suggester_insert on public.list_items;
create policy list_items_suggester_insert on public.list_items
  for insert to authenticated
  with check (
    suggested_by = auth.uid()
    and not public.is_list_owner(list_id)
    and public.can_access_list(list_id)
  );

drop policy if exists list_items_suggester_update on public.list_items;
create policy list_items_suggester_update on public.list_items
  for update to authenticated
  using (suggested_by = auth.uid())
  with check (suggested_by = auth.uid());

drop policy if exists list_items_suggester_delete on public.list_items;
create policy list_items_suggester_delete on public.list_items
  for delete to authenticated
  using (suggested_by = auth.uid());

-- ----------------------------------------------------------------------------
-- Notifications: make the item-added trigger suggestion-aware.
--   Owner adds an item → "added" notification to givers (unchanged).
--   Giver suggests an item → "item_suggested" to the OTHER givers; never the
--   owner (owner-blind), never the suggester.
-- ----------------------------------------------------------------------------
create or replace function public.notify_item_added()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_owner uuid; v_title text; v_owner_name text; v_sugg_name text;
begin
  if NEW.deleted_at is not null then return NEW; end if;
  select owner_id, title into v_owner, v_title from public.lists where id = NEW.list_id;
  select display_name into v_owner_name from public.profiles where id = v_owner;

  if NEW.suggested_by is null then
    insert into public.notifications (user_id, type, list_id, item_id, title, body)
    select uid, 'item_added', NEW.list_id, NEW.id, NEW.title,
      coalesce(v_owner_name, 'Someone') || ' added “' || coalesce(NEW.title, 'a gift') || '” to “' || coalesce(v_title, 'a list') || '”.'
    from public.list_shared_user_ids(NEW.list_id) uid
    where uid <> v_owner;
  else
    select display_name into v_sugg_name from public.profiles where id = NEW.suggested_by;
    insert into public.notifications (user_id, type, list_id, item_id, title, body)
    select uid, 'item_suggested', NEW.list_id, NEW.id, NEW.title,
      coalesce(v_sugg_name, 'Someone') || ' suggested “' || coalesce(NEW.title, 'a gift') ||
      '” for ' || coalesce(v_owner_name, 'the recipient') || ' — claim it if you''ll get it.'
    from public.list_shared_user_ids(NEW.list_id) uid
    where uid <> v_owner and uid <> NEW.suggested_by;
  end if;
  return NEW;
exception when others then
  return NEW;
end $$;

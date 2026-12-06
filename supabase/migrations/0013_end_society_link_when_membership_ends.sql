-- 0013: when someone stops being a member of a society, unlink them from it (6 December 2026).
--
-- Who a society's committee can see (profiles, dietary and accessibility needs) and what a
-- society admin can run both go by profiles.society_id. That stayed set after a membership was
-- marked left, suspended or alumni, or was removed, so the old committee kept seeing that
-- person, and a committee member who left kept their powers. Now, when a membership stops being
-- current ('active' or 'committee'), this trigger clears the person's society_id if it pointed at
-- that society, and a society_admin becomes an ordinary student. Staff re-grant committee access
-- if they rejoin.
--
-- Run after 0011. Safe to run more than once.

create or replace function public.memberships_end_society_link()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile uuid := old.profile_id;
  v_society uuid := old.society_id;
  v_row uuid := case when tg_op = 'UPDATE' then new.id end;
begin
  -- Only a change from current to not current matters
  if tg_op = 'UPDATE' and (new.status in ('active', 'committee') or old.status not in ('active', 'committee')) then
    return new;
  end if;

  -- Still a current member through another row for the same society: nothing to undo
  if exists (
    select 1 from public.memberships m
    where m.profile_id = v_profile
      and m.society_id = v_society
      and m.status in ('active', 'committee')
      and m.id is distinct from v_row
  ) then
    return null;
  end if;

  -- Runs as the function's owner, so the 0009 guard on role and society_id lets it through
  update public.profiles
     set society_id = null,
         role = case when role = 'society_admin' then 'student_member'::public.user_role else role end
   where id = v_profile
     and society_id = v_society;

  return null;
end;
$$;

revoke all on function public.memberships_end_society_link() from public, anon, authenticated;

drop trigger if exists memberships_end_society_link on public.memberships;
create trigger memberships_end_society_link
  after update of status or delete on public.memberships
  for each row execute function public.memberships_end_society_link();

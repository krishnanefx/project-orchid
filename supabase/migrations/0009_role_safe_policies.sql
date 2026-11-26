-- 0009: role-safe write rules.
--
-- Closes six holes where any signed-in user could do things only staff should:
--   1. change their own role / verified flag / society / email  (profiles, memberships)
--   2. approve or mark paid their own claim, or edit it after review  (reimbursement_claims)
--   3. file a claim in someone else's name, or already approved
--   4. create or rewrite any society, event, forum board or resource
--   6. check themselves in to an event, and push the check-in counter up
-- (Hole 5, the login redirect, is fixed in app/api/auth/callback/route.ts.)
--
-- Safe to run more than once: every policy is dropped before it is created, functions use
-- CREATE OR REPLACE and triggers are dropped first.
--
-- How the guards tell the app apart from trusted code: requests from the website run as the
-- database user `authenticated` (or `anon` before sign-in). SECURITY DEFINER functions, such as
-- handle_new_user() from 0008 and join_society() below, run as the user who owns them, and the
-- SQL editor and the service role are different users too. The triggers below only police
-- `authenticated` and `anon`, so signup and the functions in this file keep working.
--
-- Needs 0001 to 0007. Doesn't touch handle_new_user() or signup_societies() from 0008.


-- ════════════════════════════════════════════════════════════════════════════
-- Helper: may the caller manage this event?
--   UKSSC staff and super admins: any event.
--   Society admins: events their society runs, linked either through the event_societies table
--   or through the events.society_ids list (the app currently only fills in society_ids).
-- SECURITY DEFINER so it can read event_societies, which ordinary users can't see.
-- ════════════════════════════════════════════════════════════════════════════

create or replace function public.can_manage_event(p_event_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role public.user_role := public.current_profile_role();
  v_society uuid := public.current_profile_society_id();
begin
  if v_role in ('super_admin', 'ukssc_staff') then
    return true;
  end if;
  if v_role is distinct from 'society_admin' or v_society is null then
    return false;
  end if;
  return exists (
           select 1 from public.event_societies es
           where es.event_id = p_event_id and es.society_id = v_society
         )
      or exists (
           select 1 from public.events e
           where e.id = p_event_id and v_society::text = any (e.society_ids)
         );
end;
$$;

revoke all on function public.can_manage_event(uuid) from public, anon;
grant execute on function public.can_manage_event(uuid) to authenticated;


-- ════════════════════════════════════════════════════════════════════════════
-- 1. Profiles and memberships: role, verified, email and society are no longer self-service
-- ════════════════════════════════════════════════════════════════════════════

-- Old update policies. 0007's "profiles_update_admin" let anyone update their own row with no
-- column limit; the others are replaced by the two below.
drop policy if exists "profiles update own basic record" on public.profiles;     -- 0001
drop policy if exists "profiles update admin managed fields" on public.profiles; -- 0004
drop policy if exists "profiles_update_admin" on public.profiles;               -- 0006, 0007

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists "profiles_update_staff" on public.profiles;
create policy "profiles_update_staff" on public.profiles
  for update to authenticated
  using (public.current_profile_role() in ('super_admin', 'ukssc_staff'))
  with check (public.current_profile_role() in ('super_admin', 'ukssc_staff'));

-- Policies pick rows, not columns, so a trigger guards the columns that carry power.
-- Members can still edit their name, course, year, dietary and accessibility needs, etc.
create or replace function public.profiles_guard_admin_columns()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_caller_role public.user_role;
begin
  if current_user not in ('authenticated', 'anon') then
    return new;  -- signup trigger, join_society(), SQL editor, service role
  end if;

  v_caller_role := public.current_profile_role();

  if new.role is distinct from old.role or new.verified is distinct from old.verified then
    if v_caller_role is null or v_caller_role not in ('super_admin', 'ukssc_staff') then
      raise exception 'Only UKSSC staff can change a member''s role or verified status.'
        using errcode = '42501';
    end if;
    -- Stops UKSSC staff from making themselves (or anyone) super admin.
    if new.role is distinct from old.role
       and (new.role = 'super_admin' or old.role = 'super_admin')
       and v_caller_role <> 'super_admin' then
      raise exception 'Only a super admin can make someone a super admin or remove that role.'
        using errcode = '42501';
    end if;
  end if;

  -- The app works out a member's university from their email, and staff verify members by
  -- university, so a self-set "x@ucl.ac.uk" would lead to being verified. Nothing in the app
  -- edits email or account type, so they're staff-only too.
  if new.email is distinct from old.email or new.account_type is distinct from old.account_type then
    if v_caller_role is null or v_caller_role not in ('super_admin', 'ukssc_staff') then
      raise exception 'Only UKSSC staff can change a member''s email or account type.'
        using errcode = '42501';
    end if;
  end if;

  -- society_id decides which society a society admin controls, so it can't be self-set.
  -- Members join through join_society() below (the Join button), which is allowed past this check.
  if new.society_id is distinct from old.society_id then
    if v_caller_role is null or v_caller_role not in ('super_admin', 'ukssc_staff') then
      raise exception 'Use the society page''s Join button to join a society.'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_guard_admin_columns on public.profiles;
create trigger profiles_guard_admin_columns
  before update on public.profiles
  for each row execute function public.profiles_guard_admin_columns();

-- The Join button. Does what joinSocietyAction used to do with three direct writes, which members
-- can no longer make: an active 'member' membership, the profile's society_id, and one more on the
-- society's member count. Changes from before:
--   * already a member of that society: nothing changes and the count isn't bumped again
--   * suspended from that society: refused, instead of quietly becoming active again
--   * society admins can't move themselves to another society (that would hand them its admin
--     rights); UKSSC staff change it for them
-- Leaving a society still doesn't lower its count (unchanged, out of scope here).
create or replace function public.join_society(p_society_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role public.user_role;
  v_current_society uuid;
  v_member_society uuid;
  v_member_status text;
begin
  if v_uid is null then
    raise exception 'You need to be signed in to join a society.' using errcode = '42501';
  end if;
  if p_society_id is null or not exists (select 1 from public.societies where id = p_society_id) then
    raise exception 'That society doesn''t exist.' using errcode = 'P0002';
  end if;

  select role, society_id into v_role, v_current_society
  from public.profiles where id = v_uid;
  if not found then
    raise exception 'No profile found for this account.' using errcode = 'P0002';
  end if;

  if v_role = 'society_admin' and v_current_society is distinct from p_society_id then
    raise exception 'Society admins can''t move themselves to another society. Ask UKSSC staff to change it.'
      using errcode = '42501';
  end if;

  select society_id, status into v_member_society, v_member_status
  from public.memberships where profile_id = v_uid;

  if found and v_member_society = p_society_id then
    if v_member_status = 'suspended' then
      raise exception 'Your membership of this society is suspended.' using errcode = '42501';
    end if;
    if v_member_status is distinct from 'left' then
      -- Already in. Just make sure the profile points at the society.
      update public.profiles set society_id = p_society_id
      where id = v_uid and society_id is distinct from p_society_id;
      return;
    end if;
  end if;

  insert into public.memberships (profile_id, society_id, membership_role, status)
  values (v_uid, p_society_id, 'member', 'active')
  on conflict (profile_id) do update
    set society_id = excluded.society_id,
        membership_role = 'member',
        status = 'active',
        left_at = null;

  update public.profiles set society_id = p_society_id where id = v_uid;
  update public.societies set members = members + 1 where id = p_society_id;
end;
$$;

revoke all on function public.join_society(uuid) from public, anon;
grant execute on function public.join_society(uuid) to authenticated;

-- Memberships: members could insert and edit their own row directly (0005, 0007), so a suspended
-- member could set themselves back to 'active', or to 'left' and rejoin through join_society().
-- Joining now goes only through join_society() (and signup through handle_new_user()), so the
-- self-service write policies go. Staff keep editing memberships (updateMembershipAction).
drop policy if exists "memberships_insert_own" on public.memberships;    -- 0005
drop policy if exists "memberships_update_own" on public.memberships;    -- 0005
drop policy if exists "memberships_update_admin" on public.memberships;  -- 0007 (own row or staff)

drop policy if exists "memberships_update_staff" on public.memberships;
create policy "memberships_update_staff" on public.memberships
  for update to authenticated
  using (public.current_profile_role() in ('super_admin', 'ukssc_staff'))
  with check (public.current_profile_role() in ('super_admin', 'ukssc_staff'));


-- ════════════════════════════════════════════════════════════════════════════
-- 2 + 3. Reimbursement claims
-- ════════════════════════════════════════════════════════════════════════════

-- 3. New claims: only in your own name, and only as 'submitted' with no review fields filled in.
drop policy if exists "claims_insert_auth" on public.reimbursement_claims;          -- 0002
drop policy if exists "claims_insert_own_submitted" on public.reimbursement_claims;
create policy "claims_insert_own_submitted" on public.reimbursement_claims
  for insert to authenticated
  with check (
    claimant_id = auth.uid()
    and status = 'submitted'
    and reviewed_by is null
    and reviewed_at is null
    and paid_at is null
    and reviewer_notes is null
  );

-- The name reviewers see on a claim comes from the claimant's profile, not from the browser.
-- Not SECURITY DEFINER on purpose: it must see current_user as `authenticated`, and a member can
-- read their own profile row.
create or replace function public.claims_set_claimant_name()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.claimant := coalesce(
      (select full_name from public.profiles where id = auth.uid()),
      new.claimant
    );
  end if;
  return new;
end;
$$;

drop trigger if exists claims_set_claimant_name on public.reimbursement_claims;
create trigger claims_set_claimant_name
  before insert on public.reimbursement_claims
  for each row execute function public.claims_set_claimant_name();

-- 2. Updates. 0007's "claims_update_reviewer" let the claimant update anything on their claim,
-- including status. Now there are two separate rules.
drop policy if exists "claims_update_auth" on public.reimbursement_claims;      -- 0002, 0004
drop policy if exists "claims_update_reviewer" on public.reimbursement_claims;  -- 0007

drop policy if exists "claims_update_reviewers" on public.reimbursement_claims;
create policy "claims_update_reviewers" on public.reimbursement_claims
  for update to authenticated
  using (public.current_profile_role() in ('super_admin', 'ukssc_staff', 'finance_reviewer'))
  with check (public.current_profile_role() in ('super_admin', 'ukssc_staff', 'finance_reviewer'));

-- Claimants can still fix their own claim (amount, purpose, receipt...) while it's 'submitted'.
drop policy if exists "claims_update_own_while_submitted" on public.reimbursement_claims;
create policy "claims_update_own_while_submitted" on public.reimbursement_claims
  for update to authenticated
  using (claimant_id = auth.uid() and status = 'submitted')
  with check (claimant_id = auth.uid() and status = 'submitted');

-- The decision columns (status, reviewer, review time, paid time, reviewer notes) change only
-- for reviewers, and never on a reviewer's own claim. Nobody can move a claim to another claimant,
-- and your own claim is frozen once it leaves 'submitted', even if you are a reviewer (otherwise a
-- reviewer could raise the amount on their own approved claim).
create or replace function public.claims_guard_decision_columns()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_caller_role public.user_role;
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if new.claimant_id is distinct from old.claimant_id or new.claimant is distinct from old.claimant then
    raise exception 'A claim can''t be moved to another claimant.' using errcode = '42501';
  end if;

  if old.claimant_id = auth.uid() and old.status <> 'submitted' then
    raise exception 'Your claim can''t be changed once it''s under review.' using errcode = '42501';
  end if;

  if new.status         is not distinct from old.status
     and new.reviewed_by    is not distinct from old.reviewed_by
     and new.reviewed_at    is not distinct from old.reviewed_at
     and new.paid_at        is not distinct from old.paid_at
     and new.reviewer_notes is not distinct from old.reviewer_notes then
    return new;  -- no decision column touched
  end if;

  v_caller_role := public.current_profile_role();
  if v_caller_role is null or v_caller_role not in ('super_admin', 'ukssc_staff', 'finance_reviewer') then
    raise exception 'Only finance reviewers and UKSSC staff can change a claim''s status.'
      using errcode = '42501';
  end if;
  if old.claimant_id = auth.uid() then
    raise exception 'You can''t review or pay out your own claim. Ask another reviewer.'
      using errcode = '42501';
  end if;
  if new.reviewed_by is distinct from old.reviewed_by
     and new.reviewed_by is not null
     and new.reviewed_by <> auth.uid() then
    raise exception 'A claim''s reviewer must be the person reviewing it.' using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists claims_guard_decision_columns on public.reimbursement_claims;
create trigger claims_guard_decision_columns
  before update on public.reimbursement_claims
  for each row execute function public.claims_guard_decision_columns();


-- ════════════════════════════════════════════════════════════════════════════
-- 4. Societies, events, forum boards, resources: writes for staff and their own society's admin
-- ════════════════════════════════════════════════════════════════════════════

-- Societies: only staff create them. Staff edit any; a society admin edits their own.
drop policy if exists "societies_insert_auth" on public.societies;   -- 0002
drop policy if exists "societies_insert_staff" on public.societies;
create policy "societies_insert_staff" on public.societies
  for insert to authenticated
  with check (public.current_profile_role() in ('super_admin', 'ukssc_staff'));

drop policy if exists "societies_update_auth" on public.societies;   -- 0002
drop policy if exists "societies_update_staff_or_own_admin" on public.societies;
create policy "societies_update_staff_or_own_admin" on public.societies
  for update to authenticated
  using (
    public.current_profile_role() in ('super_admin', 'ukssc_staff')
    or (public.current_profile_role() = 'society_admin' and id = public.current_profile_society_id())
  )
  with check (
    public.current_profile_role() in ('super_admin', 'ukssc_staff')
    or (public.current_profile_role() = 'society_admin' and id = public.current_profile_society_id())
  );

-- A society admin edits their society's page, not its approval status or member count.
create or replace function public.societies_guard_staff_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('authenticated', 'anon')
     or public.current_profile_role() in ('super_admin', 'ukssc_staff') then
    return new;  -- join_society() and handle_new_user() bump members as their owner
  end if;
  if new.status is distinct from old.status or new.members is distinct from old.members then
    raise exception 'Only UKSSC staff can change a society''s status or member count.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists societies_guard_staff_columns on public.societies;
create trigger societies_guard_staff_columns
  before update on public.societies
  for each row execute function public.societies_guard_staff_columns();

-- Events: staff create any; a society admin creates events for their own society only.
drop policy if exists "events_insert_auth" on public.events;   -- 0002
drop policy if exists "events_insert_staff_or_own_admin" on public.events;
create policy "events_insert_staff_or_own_admin" on public.events
  for insert to authenticated
  with check (
    public.current_profile_role() in ('super_admin', 'ukssc_staff')
    or (
      public.current_profile_role() = 'society_admin'
      and public.current_profile_society_id() is not null
      and society_ids = array[public.current_profile_society_id()::text]
    )
  );

-- Staff edit any event; a society admin edits events their society runs.
drop policy if exists "events_update_auth" on public.events;   -- 0002
drop policy if exists "events_update_event_managers" on public.events;
create policy "events_update_event_managers" on public.events
  for update to authenticated
  using (public.can_manage_event(id))
  with check (public.can_manage_event(id));

-- That WITH CHECK looks at the event as stored, not the edited row, so it can't stop a society
-- admin retagging their event to another society. This trigger does: only staff change which
-- societies run an event, and the RSVP and check-in counts are only changed by the database
-- (the RSVP trigger and check_in_rsvp() below run as their owner and pass).
create or replace function public.events_guard_staff_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('authenticated', 'anon')
     or public.current_profile_role() in ('super_admin', 'ukssc_staff') then
    return new;
  end if;
  if new.society_ids is distinct from old.society_ids then
    raise exception 'Only UKSSC staff can change which societies run an event.' using errcode = '42501';
  end if;
  if new.rsvps is distinct from old.rsvps or new.checked_in is distinct from old.checked_in then
    raise exception 'RSVP and check-in counts are updated automatically.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists events_guard_staff_columns on public.events;
create trigger events_guard_staff_columns
  before update on public.events
  for each row execute function public.events_guard_staff_columns();

-- Forum boards: staff create any; a society admin creates boards for their own society.
drop policy if exists "forum_boards_insert_auth" on public.forum_boards;   -- 0002
drop policy if exists "forum_boards_insert_staff_or_own_admin" on public.forum_boards;
create policy "forum_boards_insert_staff_or_own_admin" on public.forum_boards
  for insert to authenticated
  with check (
    public.current_profile_role() in ('super_admin', 'ukssc_staff')
    or (
      public.current_profile_role() = 'society_admin'
      and society_id is not null
      and society_id = public.current_profile_society_id()
    )
  );

-- Resources belong to no society, so only staff publish them (as the upload route already says).
drop policy if exists "resources_insert_auth" on public.resources;   -- 0002
drop policy if exists "resources_insert_staff" on public.resources;
create policy "resources_insert_staff" on public.resources
  for insert to authenticated
  with check (public.current_profile_role() in ('super_admin', 'ukssc_staff'));

-- RSVP counter. rsvpEventAction used to write events.rsvps itself, which members can no longer do
-- now that only event managers update events. This trigger keeps the count instead: +1 when a
-- confirmed (not waitlisted) RSVP is added, -1 when one is removed, and flips the event between
-- 'open' and 'waitlist' at capacity, as the action did. Events marked anything else ('closed')
-- keep their status. Waitlist promotion is still not done (out of scope).
create or replace function public.event_rsvps_update_event_counter()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- In SET, "rsvps" means the value before this update.
  if tg_op = 'INSERT' then
    if not new.waitlisted then
      update public.events
         set rsvps = rsvps + 1,
             status = case
               when status in ('open', 'waitlist')
                 then case when rsvps + 1 >= capacity then 'waitlist' else 'open' end
               else status
             end
       where id = new.event_id;
    end if;
  elsif tg_op = 'DELETE' then
    if not old.waitlisted then
      update public.events
         set rsvps = greatest(rsvps - 1, 0),
             status = case
               when status in ('open', 'waitlist')
                 then case when greatest(rsvps - 1, 0) >= capacity then 'waitlist' else 'open' end
               else status
             end
       where id = old.event_id;
    end if;
  end if;
  return null;
end;
$$;

drop trigger if exists event_rsvps_update_event_counter on public.event_rsvps;
create trigger event_rsvps_update_event_counter
  after insert or delete on public.event_rsvps
  for each row execute function public.event_rsvps_update_event_counter();


-- ════════════════════════════════════════════════════════════════════════════
-- 6. Check-in: only the event's managers, once per RSVP, counter moves only on a real check-in
-- ════════════════════════════════════════════════════════════════════════════

-- 0005 let a member insert their own RSVP with any values, already checked in included.
drop policy if exists "event_rsvps_insert_own" on public.event_rsvps;     -- 0005
drop policy if exists "event_rsvps_insert_own_unchecked" on public.event_rsvps;
create policy "event_rsvps_insert_own_unchecked" on public.event_rsvps
  for insert to authenticated
  with check (
    profile_id = auth.uid()
    and checked_in_at is null
    and status in ('confirmed', 'waitlisted')
  );

-- 0006 let any society admin update any RSVP; 0007 also let attendees update their own.
drop policy if exists "rsvps_checkin_update" on public.event_rsvps;       -- 0006
drop policy if exists "event_rsvps_update_admin" on public.event_rsvps;   -- 0007

drop policy if exists "event_rsvps_update_event_managers" on public.event_rsvps;
create policy "event_rsvps_update_event_managers" on public.event_rsvps
  for update to authenticated
  using (public.can_manage_event(event_id))
  with check (public.can_manage_event(event_id));

-- Lets a society admin see the RSVP list for their own society's events. Before, only events
-- linked through event_societies counted, and the app never fills that table in.
drop policy if exists "event_rsvps_select_event_managers" on public.event_rsvps;
create policy "event_rsvps_select_event_managers" on public.event_rsvps
  for select to authenticated
  using (public.can_manage_event(event_id));

-- Checks one person in. Pass the RSVP id, or the attendee's profile id. Marks the RSVP only if it
-- isn't checked in yet, and adds 1 to events.checked_in only when it did.
-- Returns the check-in time, or null when nothing changed (already checked in, or no such RSVP
-- for this event).
create or replace function public.check_in_rsvp(
  p_event_id uuid,
  p_rsvp_id uuid default null,
  p_profile_id uuid default null
)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_changed integer;
begin
  if auth.uid() is null or not public.can_manage_event(p_event_id) then
    raise exception 'Only UKSSC staff, or an admin of a society running this event, can check people in.'
      using errcode = '42501';
  end if;
  if p_rsvp_id is null and p_profile_id is null then
    raise exception 'Say which RSVP or which attendee to check in.' using errcode = '22023';
  end if;

  update public.event_rsvps
     set checked_in_at = v_now,
         status = 'checked_in'
   where event_id = p_event_id
     and (id = p_rsvp_id or (p_rsvp_id is null and profile_id = p_profile_id))
     and checked_in_at is null;
  get diagnostics v_changed = row_count;

  if v_changed = 0 then
    return null;
  end if;

  update public.events set checked_in = checked_in + v_changed where id = p_event_id;
  return v_now;
end;
$$;

revoke all on function public.check_in_rsvp(uuid, uuid, uuid) from public, anon;
grant execute on function public.check_in_rsvp(uuid, uuid, uuid) to authenticated;

-- The old checkInAction called increment_event_checked_in(event_id), with a fallback if it was
-- missing. No migration creates it, but if one was added by hand it would let anyone raise the
-- counter. Nothing calls it any more.
drop function if exists public.increment_event_checked_in(uuid);

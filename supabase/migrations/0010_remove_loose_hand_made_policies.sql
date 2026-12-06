-- 0010: remove hand-made policies that undo 0009.
--
-- The live database has policies that were added by hand in the SQL editor and are not in any
-- migration. Postgres allows a write if ANY policy allows it, so these looser ones reopened holes
-- 0009 closes. Found on 2026-12-06 by running 0009's checks against the live project.
--
-- Safe to run more than once, and on a database that never had the hand-made policies.

-- Members could create or update their own RSVP already checked in.
drop policy if exists "rsvps insert own" on public.event_rsvps;
drop policy if exists "rsvps update own or admin" on public.event_rsvps;

-- A society admin could create events for any society.
drop policy if exists "events insert staff or society admin" on public.events;

-- No status check: a member could file a claim already marked approved or paid.
drop policy if exists "claims insert own" on public.reimbursement_claims;

-- A society admin could link their society to any event, and can_manage_event() (0009) trusts
-- those links, so they could take over someone else's event and its check-ins. Only staff link
-- events to societies now. The app itself never writes this table.
drop policy if exists "event society links manage" on public.event_societies;
drop policy if exists "event_societies_manage_staff" on public.event_societies;
create policy "event_societies_manage_staff" on public.event_societies
  for all to authenticated
  using (public.current_profile_role() in ('super_admin', 'ukssc_staff'))
  with check (public.current_profile_role() in ('super_admin', 'ukssc_staff'));

-- Members could insert their own membership row with any status or committee role, bypassing
-- join_society(). Staff and a society's own admin can still add memberships for that society.
drop policy if exists "memberships insert scoped" on public.memberships;
drop policy if exists "memberships_insert_managers" on public.memberships;
create policy "memberships_insert_managers" on public.memberships
  for insert to authenticated
  with check (
    public.current_profile_role() in ('super_admin', 'ukssc_staff')
    or (public.current_profile_role() = 'society_admin' and society_id = public.current_profile_society_id())
  );

-- The signup trigger creates every profile. A user without a profile row could otherwise insert
-- one as super_admin. A self-insert can now only create an ordinary, unverified profile with no
-- society.
drop policy if exists "profiles insert own" on public.profiles;
drop policy if exists "profiles_insert_own_plain" on public.profiles;
create policy "profiles_insert_own_plain" on public.profiles
  for insert to authenticated
  with check (
    id = auth.uid()
    and role = 'student_member'
    and verified = false
    and society_id is null
  );

-- 0014: tidy-ups after launch (6 December 2026).
--
-- 1. Member counts. join_society() adds 1 on a rejoin, but leaving never took 1 off, so each
--    leave-and-rejoin counted the person twice. Now 0013's trigger lowers societies.members when
--    a current membership ends, and delete_my_account() no longer lowers it itself (it deletes the
--    memberships, which fires the trigger).
-- 2. Supabase's security advisor: functions used by policies get a fixed search_path, and
--    SECURITY DEFINER trigger functions can't be called directly by anyone (triggers still fire;
--    Postgres doesn't check EXECUTE when it runs a trigger).
-- 3. The public "resources" storage bucket that staff uploads (app/api/storage/upload-resource)
--    use, with uploads limited to UKSSC staff.
--
-- Run after 0013. Safe to run more than once.

-- ── 1. Member counts ───────────────────────────────────────────────────────────────────────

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
  -- Only a current membership ending matters: an update from current to not current, or a
  -- current membership being deleted
  if old.status not in ('active', 'committee') then
    return null;
  end if;
  if tg_op = 'UPDATE' and new.status in ('active', 'committee') then
    return null;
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

  update public.societies set members = greatest(members - 1, 0) where id = v_society;

  -- Runs as the function's owner, so the 0009 guard on role and society_id lets it through
  update public.profiles
     set society_id = null,
         role = case when role = 'society_admin' then 'student_member'::public.user_role else role end
   where id = v_profile
     and society_id = v_society;

  return null;
end;
$$;

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'You need to be logged in to delete your account.' using errcode = '42501';
  end if;

  -- Clear their rows while the profile still exists (deleting the memberships lowers each society's
  -- member count, through 0013's trigger as changed below). The live database has an audit trigger
  -- (audit_row_change, added by hand) that logs every change to these tables with
  -- actor_id = auth.uid(); if they were removed by the cascade after the profile had gone, that
  -- log row would point at a missing profile and the whole delete would fail.
  delete from public.memberships where profile_id = v_uid;
  delete from public.event_rsvps where profile_id = v_uid;
  delete from public.consent_records where profile_id = v_uid;
  delete from public.data_deletion_requests where profile_id = v_uid;
  delete from public.profile_needs where profile_id = v_uid;
  update public.reimbursement_claims set claimant_id = null where claimant_id = v_uid;
  update public.reimbursement_claims set reviewed_by = null where reviewed_by = v_uid;
  update public.resources set published_by = null where published_by = v_uid;
  update public.events set created_by = null where created_by = v_uid;
  -- Threads they started stay for other people's replies, without their name or text
  update public.forum_threads set author_id = null, body = '' where author_id = v_uid;

  -- Older projects tie uploaded files to their owner; receipts stay, so the tie is cut
  if exists (
    select 1 from pg_constraint
    where conrelid = 'storage.objects'::regclass and contype = 'f' and confrelid = 'auth.users'::regclass
  ) then
    update storage.objects set owner = null where owner = v_uid;
  end if;

  -- Deleting the login deletes the profile (and its forum posts); log entries keep no link to it
  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ── 2. Security advisor ────────────────────────────────────────────────────────────────────

-- A fixed search_path on the helpers that policies call (some were added by hand on the live
-- database, so they're found by name)
do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        'current_profile_role', 'current_profile_society_id', 'current_profile_is_ukssc',
        'current_profile_is_finance', 'current_profile_can_manage_society', 'signup_email_allowed'
      )
  loop
    execute format('alter function %s set search_path = public', f.sig);
  end loop;
end;
$$;

-- SECURITY DEFINER trigger functions are only for triggers: nobody calls them directly
do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosecdef
      and p.prorettype = 'trigger'::regtype
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
  end loop;
end;
$$;

-- ── 3. The "resources" storage bucket ──────────────────────────────────────────────────────

-- Public, as the guides and announcements are for everyone; 50 MB a file
insert into storage.buckets (id, name, public, file_size_limit)
values ('resources', 'resources', true, 52428800)
on conflict (id) do nothing;

drop policy if exists "resources_insert_staff" on storage.objects;
create policy "resources_insert_staff" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'resources'
    and public.current_profile_role() in ('super_admin', 'ukssc_staff')
  );

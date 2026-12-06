-- 0011: rules for the public launch (6 December 2026).
--
-- 1. Who can make an account: emails at a UK university (ending .ac.uk) or the UKSSC
--    (@theukssc.co.uk). Existing accounts are not affected.
-- 2. Dietary and accessibility needs move out of profiles into their own table. They are special
--    category data under UK GDPR, so they are kept only with explicit consent, and only the
--    person, UKSSC staff and the admin of the person's own society can read them. Needs entered
--    before this (without consent) are deleted; people can enter them again with consent.
-- 3. Who can read a profile: the person, UKSSC staff, their own society's admin, and
--    whoever runs an event they RSVPed to. Before, every member of a society could read every
--    other member's full profile. Forum posts show the author's name through author_name()
--    instead, so names still appear on posts.
-- 4. People can delete their own account (delete_my_account()). Their profile, memberships,
--    RSVPs, forum posts and consent records go. Expense claims stay for 6 years, the usual UK
--    rule for financial records, with the claimant's name but no link to the deleted account.
--
-- 5. Fixes from the launch security review: event organisers can no longer edit RSVP rows
--    directly (they could repoint one at anyone and read that person's profile; check-in goes
--    through check_in_rsvp()); claims and memberships are readable only by the person, staff
--    and their society's admin (before, every member of a society read all its claims and
--    membership notes); forum boards marked members-only are readable and postable only by
--    that society's members and staff, and nobody can reply to a locked thread.
--
-- Run after 0008, 0009 and 0010. Safe to run more than once.

-- ── 1. Sign-up email rule ──────────────────────────────────────────────────────────────────

create or replace function public.signup_email_allowed(p_email text)
returns boolean
language sql
immutable
as $$
  -- One @, then a domain ending .ac.uk, or exactly theukssc.co.uk
  select coalesce(p_email, '') ~* '^[^@[:space:]]+@([a-z0-9-]+\.)+ac\.uk$'
      or coalesce(p_email, '') ~* '^[^@[:space:]]+@theukssc\.co\.uk$';
$$;

-- Runs as its owner: Supabase's auth service, which inserts into auth.users, may not be able to
-- reach functions in the public schema itself.
create or replace function public.auth_users_check_email_domain()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- An update that leaves the email as it was (existing accounts) is never blocked
  if tg_op = 'UPDATE' and new.email is not distinct from old.email then
    return new;
  end if;
  if not public.signup_email_allowed(new.email) then
    raise exception 'Orchid is open to university (.ac.uk) and UKSSC email addresses only.'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

-- On sign-up, and if someone later changes their email
drop trigger if exists auth_users_check_email_domain on auth.users;
create trigger auth_users_check_email_domain
  before insert or update of email on auth.users
  for each row execute function public.auth_users_check_email_domain();

-- ── 2. Dietary and accessibility needs, with consent ───────────────────────────────────────

/** True when the caller is the admin of this profile's society. Reads profiles without RLS, for
 *  use inside policies; it answers only yes or no, so it reveals nothing else if called directly. */
create or replace function public.admins_society_of(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_profile_role() = 'society_admin'
     and public.current_profile_society_id() is not null
     and exists (
       select 1 from public.profiles p
       where p.id = p_profile_id and p.society_id = public.current_profile_society_id()
     );
$$;

revoke all on function public.admins_society_of(uuid) from public, anon;
grant execute on function public.admins_society_of(uuid) to authenticated;
drop function if exists public.profile_society_id(uuid);

create table if not exists public.profile_needs (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  dietary_needs text,
  accessibility_needs text,
  -- When the person ticked the consent box, and which privacy notice it was
  consented_at timestamptz,
  consent_version text,
  updated_at timestamptz not null default now(),
  constraint profile_needs_need_consent check (
    (coalesce(dietary_needs, '') = '' and coalesce(accessibility_needs, '') = '')
    or (consented_at is not null and consent_version is not null)
  )
);

alter table public.profile_needs enable row level security;

drop policy if exists "profile_needs_read_scoped" on public.profile_needs;
create policy "profile_needs_read_scoped" on public.profile_needs
  for select to authenticated
  using (
    profile_id = auth.uid()
    or public.current_profile_role() in ('super_admin', 'ukssc_staff')
    or public.admins_society_of(profile_id)
  );

grant select, insert, update, delete on public.profile_needs to authenticated;

-- Only the person writes their own needs
drop policy if exists "profile_needs_insert_own" on public.profile_needs;
create policy "profile_needs_insert_own" on public.profile_needs
  for insert to authenticated
  with check (profile_id = auth.uid());

drop policy if exists "profile_needs_update_own" on public.profile_needs;
create policy "profile_needs_update_own" on public.profile_needs
  for update to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

drop policy if exists "profile_needs_delete_own" on public.profile_needs;
create policy "profile_needs_delete_own" on public.profile_needs
  for delete to authenticated
  using (profile_id = auth.uid());

-- Needs given before there was a consent step are not kept
alter table public.profiles drop column if exists dietary_needs;
alter table public.profiles drop column if exists accessibility_needs;

-- ── 3. Who can read a profile ──────────────────────────────────────────────────────────────

/** True when the caller runs an event this profile RSVPed to. Reads RSVPs without RLS, so the
 *  profiles and event_rsvps rules can't call each other in a loop. */
create or replace function public.runs_event_attended_by(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.event_rsvps r
    where r.profile_id = p_profile_id and public.can_manage_event(r.event_id)
  );
$$;

revoke all on function public.runs_event_attended_by(uuid) from public, anon;
grant execute on function public.runs_event_attended_by(uuid) to authenticated;

-- Drop every read policy on profiles, including any added by hand in the SQL editor, so only
-- the one below applies (a looser policy would win, because any passing policy is enough).
do $$
declare
  p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'profiles' and cmd in ('SELECT', 'ALL')
  loop
    execute format('drop policy %I on public.profiles', p.policyname);
  end loop;
end;
$$;

create policy "profiles_read_scoped" on public.profiles
  for select to authenticated
  using (
    id = auth.uid()
    -- Finance works from claims, which carry the claimant's name, so it doesn't read profiles
    or public.current_profile_role() in ('super_admin', 'ukssc_staff')
    or (
      public.current_profile_role() = 'society_admin'
      and society_id is not null
      and society_id = public.current_profile_society_id()
    )
    -- Check-in lists: whoever runs an event sees the people who RSVPed to it
    or public.runs_event_attended_by(id)
  );

-- A forum post's author name, for anyone who can read the post. The API reads it as a column
-- (select "author_name"). It returns the name only, never other profile details.
create or replace function public.author_name(public.forum_replies)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select full_name from public.profiles where id = $1.author_id;
$$;

create or replace function public.author_name(public.forum_threads)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select full_name from public.profiles where id = $1.author_id;
$$;

revoke all on function public.author_name(public.forum_replies) from public, anon;
revoke all on function public.author_name(public.forum_threads) from public, anon;
grant execute on function public.author_name(public.forum_replies) to authenticated;
grant execute on function public.author_name(public.forum_threads) to authenticated;

-- ── 4. Deleting your own account ───────────────────────────────────────────────────────────

-- Claims outlive the account, so the claimant link may be empty; so do threads other people
-- have replied to
alter table public.reimbursement_claims alter column claimant_id drop not null;
alter table public.forum_threads alter column author_id drop not null;

-- Every link to a profile says what happens when the profile goes: posts and export requests
-- go with it; claims, reviews, events, resources and log entries stay with the link emptied.
do $$
declare
  r record;
  c record;
begin
  for r in
    select * from (values
      ('reimbursement_claims', 'claimant_id',  'set null'),
      ('reimbursement_claims', 'reviewed_by',  'set null'),
      ('forum_threads',        'author_id',    'set null'),
      ('forum_replies',        'author_id',    'cascade'),
      ('resources',            'published_by', 'set null'),
      ('events',               'created_by',   'set null'),
      ('audit_logs',           'actor_id',     'set null'),
      ('report_exports',       'requested_by', 'cascade')
    ) as v(tbl, col, act)
  loop
    if to_regclass('public.' || r.tbl) is null then
      continue;
    end if;
    for c in
      select k.conname
      from pg_constraint k
      join pg_attribute a on a.attrelid = k.conrelid and a.attnum = any (k.conkey)
      where k.conrelid = ('public.' || r.tbl)::regclass
        and k.contype = 'f'
        and k.confrelid = 'public.profiles'::regclass
        and a.attname = r.col
    loop
      execute format('alter table public.%I drop constraint %I', r.tbl, c.conname);
    end loop;
    execute format(
      'alter table public.%I add constraint %I foreign key (%I) references public.profiles(id) on delete %s',
      r.tbl, r.tbl || '_' || r.col || '_fkey', r.col, r.act
    );
  end loop;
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

  -- One fewer member in each society they were an active member of
  update public.societies s
     set members = greatest(0, s.members - 1)
   where s.id in (
     select m.society_id from public.memberships m
     where m.profile_id = v_uid and m.status = 'active'
   );

  -- Clear their rows while the profile still exists. The live database has an audit trigger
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

-- ── 5. Fixes from the launch security review ───────────────────────────────────────────────

-- Organisers check people in through check_in_rsvp() (0009) only. The direct update rule let them
-- change an RSVP's profile_id to anyone and so read that person's profile.
drop policy if exists "event_rsvps_update_event_managers" on public.event_rsvps;

/** Drops every policy of the given commands on a table, including any added by hand. */
create or replace function pg_temp.drop_policies(p_table text, p_cmds text[])
returns void
language plpgsql
as $$
declare
  p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = p_table and cmd = any (p_cmds)
  loop
    execute format('drop policy %I on public.%I', p.policyname, p_table);
  end loop;
end;
$$;

-- Claims: the claimant, UKSSC staff and finance, and the admin of the claim's society
select pg_temp.drop_policies('reimbursement_claims', array['SELECT']);
create policy "claims_read_scoped" on public.reimbursement_claims
  for select to authenticated
  using (
    claimant_id = auth.uid()
    or public.current_profile_role() in ('super_admin', 'ukssc_staff', 'finance_reviewer')
    or (public.current_profile_role() = 'society_admin' and society_id = public.current_profile_society_id())
  );

-- Memberships: the member, UKSSC staff, and the admin of that society
select pg_temp.drop_policies('memberships', array['SELECT']);
create policy "memberships_read_scoped" on public.memberships
  for select to authenticated
  using (
    profile_id = auth.uid()
    or public.current_profile_role() in ('super_admin', 'ukssc_staff')
    or (public.current_profile_role() = 'society_admin' and society_id = public.current_profile_society_id())
  );

/** True when the caller may read and post on this board: staff always; anyone signed in on an
 *  open board; only active members of the board's society on a members-only board. */
create or replace function public.can_use_board(p_board_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.forum_boards b
    where b.id = p_board_id
      and (
        public.current_profile_role() in ('super_admin', 'ukssc_staff')
        or b.visibility = 'open_to_verified_users'
        or (
          b.visibility = 'membership_restricted'
          and b.society_id is not null
          and exists (
            select 1 from public.memberships m
            where m.society_id = b.society_id and m.profile_id = auth.uid() and m.status = 'active'
          )
        )
      )
  );
$$;

/** The same, for a thread's board; `for_reply` also requires the thread not to be locked. */
create or replace function public.can_use_thread(p_thread_id uuid, p_for_reply boolean default false)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.forum_threads t
    where t.id = p_thread_id
      and public.can_use_board(t.board_id)
      and (not p_for_reply or not coalesce(t.locked, false))
  );
$$;

revoke all on function public.can_use_board(uuid) from public, anon;
revoke all on function public.can_use_thread(uuid, boolean) from public, anon;
grant execute on function public.can_use_board(uuid) to authenticated;
grant execute on function public.can_use_thread(uuid, boolean) to authenticated;

select pg_temp.drop_policies('forum_threads', array['SELECT', 'INSERT']);
create policy "forum_threads_read_by_board" on public.forum_threads
  for select to authenticated
  using (public.can_use_board(board_id));
create policy "forum_threads_insert_by_board" on public.forum_threads
  for insert to authenticated
  with check (author_id = auth.uid() and public.can_use_board(board_id));

select pg_temp.drop_policies('forum_replies', array['SELECT', 'INSERT']);
create policy "forum_replies_read_by_board" on public.forum_replies
  for select to authenticated
  using (public.can_use_thread(thread_id));
create policy "forum_replies_insert_by_board" on public.forum_replies
  for insert to authenticated
  with check (author_id = auth.uid() and public.can_use_thread(thread_id, true));

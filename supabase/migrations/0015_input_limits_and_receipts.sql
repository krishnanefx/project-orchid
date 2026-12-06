-- 0015: limits, so one signed-up person can't fill the free database or storage, or flood the
-- forums (6 December 2026).
--
-- 1. Length limits on the text people write. The numbers match lib/limits.ts, which the forms use
--    as maxLength. A limit is only added if no existing row is over it; otherwise it's skipped with
--    a warning, because a half-added limit would block every later update of that row (a society
--    over its limit couldn't have its member count changed, so nobody could join it).
-- 2. The receipts bucket takes PDFs and photos up to 10 MB. Receipts are uploaded from the browser
--    straight to storage (lib/receipts.ts), into the person's own folder.
-- 3. Audit log rows can only be written by UKSSC staff and finance (the actions that write them).
--    Before, any signed-in person could add rows in their own name.
-- 4. Member counts: switching society through join_society() moved the membership to the new
--    society and added 1 there, but never took 1 off the old one.
-- 5. Forums: at most 30 new threads and replies per person per hour.
--
-- Run after 0014. Safe to run more than once.

-- ── 1. Length limits ─────────────────────────────────────────────────────────────────────────

create or replace function pg_temp.limit_length(p_table text, p_column text, p_max int, p_measure text default null)
returns void
language plpgsql
as $$
declare
  v_name text := left(p_table || '_' || p_column || '_length', 63);
  v_measure text := coalesce(p_measure, format('char_length(%I)', p_column));
  v_over bigint;
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = p_table and column_name = p_column
  ) then
    raise notice 'Skipped %.%: no such column', p_table, p_column;
    return;
  end if;

  execute format('alter table public.%I drop constraint if exists %I', p_table, v_name);
  execute format('select count(*) from public.%I where %I is not null and %s > %s', p_table, p_column, v_measure, p_max)
    into v_over;
  if v_over > 0 then
    raise warning 'Not limited %.%: % existing row(s) are over %. Shorten them, then run this again.', p_table, p_column, v_over, p_max;
    return;
  end if;
  execute format('alter table public.%I add constraint %I check (%I is null or %s <= %s)', p_table, v_name, p_column, v_measure, p_max);
end;
$$;

-- Lists and JSON are measured as a whole
create or replace function pg_temp.limit_list(p_table text, p_column text, p_max int)
returns void
language sql
as $$
  select pg_temp.limit_length(p_table, p_column, p_max, format('char_length(array_to_string(%I, chr(10)))', p_column));
$$;

select pg_temp.limit_length('profiles', 'full_name', 200);
select pg_temp.limit_length('profiles', 'first_name', 100);
select pg_temp.limit_length('profiles', 'last_name', 100);
select pg_temp.limit_length('profiles', 'course', 150);
select pg_temp.limit_length('profiles', 'study_year', 50);
select pg_temp.limit_length('profiles', 'emergency_event_contact', 300);

select pg_temp.limit_length('profile_needs', 'dietary_needs', 500);
select pg_temp.limit_length('profile_needs', 'accessibility_needs', 500);

select pg_temp.limit_length('forum_boards', 'name', 100);
select pg_temp.limit_length('forum_boards', 'description', 1000);
select pg_temp.limit_length('forum_threads', 'title', 200);
select pg_temp.limit_length('forum_threads', 'body', 10000);
select pg_temp.limit_length('forum_replies', 'body', 10000);

select pg_temp.limit_length('reimbursement_claims', 'claimant', 200);
select pg_temp.limit_length('reimbursement_claims', 'purpose', 500);
select pg_temp.limit_length('reimbursement_claims', 'receipt_name', 200);
select pg_temp.limit_length('reimbursement_claims', 'receipt_path', 300);
select pg_temp.limit_length('reimbursement_claims', 'reviewer_notes', 2000);

select pg_temp.limit_length('events', 'title', 200);
select pg_temp.limit_length('events', 'location', 300);
select pg_temp.limit_length('events', 'description', 5000);

select pg_temp.limit_length('societies', 'name', 100);
select pg_temp.limit_length('societies', 'description', 300);
select pg_temp.limit_length('societies', 'bio', 5000);
select pg_temp.limit_list('societies', 'tags', 1000);
select pg_temp.limit_list('societies', 'links', 3000);
select pg_temp.limit_list('societies', 'committee', 3000);
select pg_temp.limit_list('societies', 'gallery_urls', 5000);

select pg_temp.limit_length('resources', 'title', 200);
select pg_temp.limit_length('resources', 'body', 20000);

select pg_temp.limit_length('memberships', 'notes', 2000);
select pg_temp.limit_length('data_deletion_requests', 'notes', 2000);

select pg_temp.limit_length('audit_logs', 'action', 100);
select pg_temp.limit_length('audit_logs', 'entity_type', 100);
select pg_temp.limit_length('audit_logs', 'metadata', 8192, 'pg_column_size(metadata)');

-- ── 2. Receipts ──────────────────────────────────────────────────────────────────────────────

update storage.buckets
   set file_size_limit = 10485760,
       allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
 where id = 'receipts';

-- The same rule as 0006, made again in case it was changed by hand: you upload only into the
-- folder named after you. No update rule, so a stored receipt can't be replaced.
drop policy if exists "receipts_upload" on storage.objects;
create policy "receipts_upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'receipts'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- ── 3. Audit log ─────────────────────────────────────────────────────────────────────────────

do $$
declare
  p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'audit_logs' and cmd = 'INSERT'
  loop
    execute format('drop policy %I on public.audit_logs', p.policyname);
  end loop;
end;
$$;

create policy "audit_logs_insert_staff_finance" on public.audit_logs
  for insert to authenticated
  with check (
    actor_id = auth.uid()
    and public.current_profile_role() in ('super_admin', 'ukssc_staff', 'finance_reviewer')
  );

-- ── 4. Member counts when switching society ──────────────────────────────────────────────────

-- As in 0014, plus: a current membership that moves to another society has ended for the old one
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
  -- Only a current membership ending matters: an update from current to not current or to
  -- another society, or a current membership being deleted
  if old.status not in ('active', 'committee') then
    return null;
  end if;
  if tg_op = 'UPDATE' and new.status in ('active', 'committee') and new.society_id is not distinct from old.society_id then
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

  -- Runs as the function's owner, so the 0009 guard on role and society_id lets it through.
  -- join_society() then points the profile at the new society.
  update public.profiles
     set society_id = null,
         role = case when role = 'society_admin' then 'student_member'::public.user_role else role end
   where id = v_profile
     and society_id = v_society;

  return null;
end;
$$;

drop trigger if exists memberships_end_society_link on public.memberships;
create trigger memberships_end_society_link
  after update of status, society_id or delete on public.memberships
  for each row execute function public.memberships_end_society_link();

revoke all on function public.memberships_end_society_link() from public, anon, authenticated;

-- ── 5. Forum posting limit ───────────────────────────────────────────────────────────────────

create index if not exists forum_threads_author_created on public.forum_threads (author_id, created_at);
create index if not exists forum_replies_author_created on public.forum_replies (author_id, created_at);

-- SECURITY DEFINER so it counts every post, whichever boards the person can still see
create or replace function public.forum_posting_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  -- The SQL editor and the service role (no signed-in user) aren't limited
  if v_uid is null then
    return new;
  end if;
  if (select count(*) from public.forum_threads where author_id = v_uid and created_at > now() - interval '1 hour')
   + (select count(*) from public.forum_replies where author_id = v_uid and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'You''re posting a lot. Wait a few minutes and try again.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.forum_posting_limit() from public, anon, authenticated;

drop trigger if exists forum_threads_posting_limit on public.forum_threads;
create trigger forum_threads_posting_limit
  before insert on public.forum_threads
  for each row execute function public.forum_posting_limit();

drop trigger if exists forum_replies_posting_limit on public.forum_replies;
create trigger forum_replies_posting_limit
  before insert on public.forum_replies
  for each row execute function public.forum_posting_limit();

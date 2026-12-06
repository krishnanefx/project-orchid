-- Join a society at signup.
--
-- 1. The Join page lists the societies to pick from, but visitors aren't signed in and the
--    societies table is readable only by signed-in users. This function hands the signup page
--    just each society's id and name, and nothing else from the table.
-- 2. The signup form (and an invite link, /register?society=<id>) sends society_id in the new
--    user's metadata. Until now handle_new_user ignored it, so invite links joined nobody.
--    It now does what the society page's Join button does (joinSocietyAction in lib/actions.ts):
--    an active 'member' membership, the profile's society_id, and one more on the society's
--    member count. The metadata is the user's own input, so it can only ever make them an
--    ordinary member of an existing society, exactly as the Join button can; it never sets a role.

create or replace function public.signup_societies()
returns table (id uuid, name text)
language sql
stable
security definer
set search_path = public
as $$
  select s.id, s.name from public.societies s order by s.name;
$$;

revoke all on function public.signup_societies() from public;
grant execute on function public.signup_societies() to anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_society uuid;
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), split_part(new.email, '@', 1)),
    new.email
  )
  on conflict (id) do nothing;

  -- A society picked at signup. Anything that isn't the id of an existing society is ignored,
  -- so a bad value never blocks the account from being created.
  begin
    v_society := nullif(trim(new.raw_user_meta_data->>'society_id'), '')::uuid;
  exception when invalid_text_representation then
    v_society := null;
  end;

  if v_society is not null and exists (select 1 from public.societies where id = v_society) then
    update public.profiles set society_id = v_society where id = new.id;

    insert into public.memberships (profile_id, society_id, membership_role, status)
    values (new.id, v_society, 'member', 'active')
    on conflict (profile_id) do nothing;

    if found then
      update public.societies set members = members + 1 where id = v_society;
    end if;
  end if;

  return new;
end;
$$;

-- The trigger itself is unchanged (0003 attached it); re-attach so this file stands alone.
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

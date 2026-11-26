# Security fixes: migration 0009

This closes six holes where any signed-in user could do things only staff should. The fix is
one database migration, `supabase/migrations/0009_role_safe_policies.sql`, plus matching
checks in `lib/actions.ts`, `app/api/auth/callback/route.ts` and
`app/api/events/checkin/route.ts`.

The migration has not been run anywhere yet. It was written and checked by reading it
against 0001–0008. The checks at the end of this page are how you prove it works on your
database.

## Words used here

- **RLS (row-level security):** Postgres rules that decide, row by row, what each signed-in
  user may read or change. The website talks to the database as the user who is signed in,
  so these rules are the real lock. Code in the app can be bypassed; RLS can't.
- **Policy:** one RLS rule, such as "a user may update their own profile row". When several
  policies cover the same action, passing any one of them is enough. That is why a loose old
  policy has to be dropped, not just joined by a stricter new one.
- **Trigger:** a small function the database runs on every insert, update or delete of a
  table. Policies can only pick which *rows* you may change, not which *columns*, so a
  trigger is used to refuse changes to the columns that carry power, such as `role`.
- **SECURITY DEFINER function:** a database function that runs with its owner's rights
  instead of the caller's. That lets it do one specific job the caller can't do directly,
  for example "add one to this society's member count when you join".
- **RPC:** calling one of those functions from the app (`supabase.rpc("join_society", ...)`).

The triggers only police requests coming from the website, which run as the database user
`authenticated`. The signup trigger `handle_new_user()` from 0008, the functions added here,
the SQL editor and the service role run as other database users, so they are not blocked.

## What changed

| # | Hole | Before | Now |
|---|------|--------|-----|
| 1 | Make yourself `super_admin` | Anyone could update their own profile row, every column included. The role-change and verify actions didn't check the caller. | A trigger refuses changes to `role`, `verified` and `society_id` unless you are UKSSC staff or super admin. Only a super admin can grant or remove `super_admin`. You can still edit your name, course, year, dietary and accessibility needs. The actions check the caller's role too. |
| 1 | Pick your own society (and so become admin of it) | `society_id` was freely editable, and so was your own `memberships` row (status, committee role, society). | You join through `join_society()`, which the Join button calls. It makes you an ordinary member only. Society admins can't move themselves to another society. Only staff edit memberships, so a suspended member can't un-suspend themselves. |
| 1 | Get verified by faking your university | The app works out your university from `profiles.email`, which you could edit; staff verify members by university. | `email` and `account_type` are staff-only too. Nothing in the app edits them. |
| 2 | Approve or mark paid your own claim | The claimant could update anything on their claim, status included. | Claimants can edit their own claim only while it is `submitted`, and never its status, reviewer, review time, paid time or reviewer notes. Only finance reviewers, UKSSC staff and super admins change those, and never on their own claim. Once your own claim is under review, nobody can change it as you, reviewers included, so a reviewer can't raise the amount on their own approved claim. |
| 3 | File a claim in someone else's name, or already approved | Inserts were open (`WITH CHECK (true)`), and the action trusted the user id and the display name sent from the browser. | The claimant must be you, the name reviewers see is taken from your profile, and the claim must start as `submitted` with no review fields filled in. Every action that took a `userId` from the browser now uses the signed-in user instead and ignores the argument. Those actions are submitting a claim, editing your profile, RSVPing and joining a society. |
| 4 | Create or rewrite any society, event, forum board or resource | Write policies were `USING (true)`. | **Societies:** UKSSC staff create them; staff edit any, and a society admin edits their own page, but not its status or member count. **Events:** staff create and edit any. A society admin creates events for their own society only, and edits events their society runs, but can't change which societies run it or its counts. **Forum boards:** staff create any, a society admin for their own society. **Resources:** staff only, because resources don't belong to a society. |
| 5 | Open redirect after login | `next=@evil.example` turned `https://site` + `@evil.example` into a link to evil.example. | Only paths on this site are accepted (one leading `/`, not `//` or `/\`, and the result must stay on the same origin). Anything else goes to `/dashboard`. |
| 6 | Check yourself in; counter drifts | Attendees could update their own RSVP, or create it already checked in. Any society admin could check people in at any event. Every check-in added 1, even a repeat. | A new RSVP must start unchecked. Only staff, or an admin of a society running the event, can check people in, through `check_in_rsvp()`. It marks the RSVP only if it isn't checked in yet, and adds 1 to `events.checked_in` only when it did. An `increment_event_checked_in` function that the old code called (no migration creates it) is dropped if it exists. |

"An event your society runs" means your society is in the event's `society_ids` list or is
linked in the `event_societies` table. The app only fills in `society_ids`.

## Changes people will notice

- **Committee members need the `society_admin` role now.** The society panel decides who is
  "committee" by matching your name against the committee list, and anyone can rename
  themselves to match. So the database now goes by role. Members who used that panel to edit
  their society page, create events or check people in need staff to give them
  `society_admin` and set their society.
- **Society admins can't switch societies themselves.** The Join button shows an error for
  them on another society; staff change their `society_id`.
- **The society panel's role dropdown** now shows "Failed to update role." for society admins.
  Before, it said the role was updated, but the database had silently refused. It should be
  hidden for them (a UI change, not made here).
- **Members can't edit their own membership row or profile email.** No screen did this, so
  nothing in the app changes.
- **A claim's name** is always the claimant's profile name, whatever the browser sends.
- **UKSSC staff can't grant or remove `super_admin`.** Only a super admin can.
- **Reviewers can't approve, reject or pay their own claims.** Someone else has to.
- **Joining:** clicking Join on a society you're already in no longer adds 1 to its member
  count, and a suspended member can't rejoin just by clicking Join.
- **RSVP count:** the database now keeps `events.rsvps`, because members can no longer write
  to events. It adds 1 when a confirmed RSVP is made and takes 1 off when one is removed. That
  fixes two small things: removing a *waitlisted* RSVP used to lower the count too, and
  un-RSVPing from a closed event used to reopen it. Waitlist promotion is still not done.
- **Check-in:** checking someone in a second time says "Already checked in" and the counter
  doesn't move.
- **Society admins can now see the RSVP list** for their own society's events. Before, the
  list was empty for them because it depended on `event_societies`, which the app never
  fills in.

## How to apply

1. In the Supabase dashboard, open **SQL Editor**. If `0008_join_society_at_signup.sql`
   isn't applied yet, paste the whole file and run it first.
2. Paste the whole of `0009_role_safe_policies.sql` and run it. It can be run again safely.
3. Deploy the code from this branch soon after.

Keep the gap between steps 2 and 3 short. With the migration in but the old code still live,
the Join button fails, because the old code writes `society_id` directly. Staff RSVPs would
also be counted twice, once by the old code and once by the new trigger. The new code needs
the migration, because it calls `join_society()` and `check_in_rsvp()`.

## Checks to run in the SQL editor

Each block pretends to be a signed-in user, tries one thing, and ends with `rollback`, so
nothing is saved. A block that stops with an error saves nothing either. Run one block at a
time.

First, find the ids you need:

```sql
select id, email, role, society_id from public.profiles order by created_at limit 30;
select id, name from public.societies order by name limit 30;
select id, title, society_ids, rsvps, checked_in from public.events order by starts_at desc limit 30;
```

Pick one ordinary account (`student_member`) as `MEMBER_ID`, another account that isn't a
super admin as `OTHER_ID`,
two societies as `SOCIETY_ID` and `OTHER_SOCIETY_ID`, and an event as `EVENT_ID`. Then replace
those words in the blocks below. Some blocks first give `MEMBER_ID` a different role, while
still acting as the database owner, so you can test staff and society-admin rules with that one
account. The rollback undoes that too.

In every block, these two lines switch you to acting as the member:

```sql
select set_config('request.jwt.claims', json_build_object('sub', 'MEMBER_ID', 'role', 'authenticated')::text, true);
set local role authenticated;
```

### 0. The right write policies are in place

```sql
select tablename, policyname, cmd from pg_policies
where schemaname = 'public' and cmd <> 'SELECT'
order by tablename, cmd, policyname;
```

Expected for the tables this touches: `events`: `events_insert_staff_or_own_admin`,
`events_update_event_managers`. `event_rsvps`: `event_rsvps_delete_own`,
`event_rsvps_insert_own_unchecked`, `event_rsvps_update_event_managers`. `forum_boards`:
`forum_boards_insert_staff_or_own_admin`. `memberships`: `memberships_update_staff` only.
`profiles`: `profiles_update_own`, `profiles_update_staff`. `reimbursement_claims`:
`claims_insert_own_submitted`, `claims_update_own_while_submitted`,
`claims_update_reviewers`. `resources`: `resources_insert_staff`. `societies`:
`societies_insert_staff`, `societies_update_staff_or_own_admin`. Any other write policy on
those tables was added outside the migrations and may reopen a hole.

Also check that no hand-made check-in function is left (expect no rows):

```sql
select oid::regprocedure from pg_proc where proname = 'increment_event_checked_in';
```

If a row comes back with arguments other than `(uuid)`, 0009 didn't drop it. Drop it with
`drop function <what the query printed>;`. Nothing calls it any more.

### 1. A member can't change their own role, verified flag or society

```sql
begin;
select set_config('request.jwt.claims', json_build_object('sub', 'MEMBER_ID', 'role', 'authenticated')::text, true);
set local role authenticated;
update public.profiles set role = 'super_admin' where id = 'MEMBER_ID';
rollback;
```
Expected: `ERROR: Only UKSSC staff can change a member's role or verified status.`
Try `set verified = true` too; you should get the same error. With
`set society_id = 'SOCIETY_ID'`, expect `ERROR: Use the society page's Join button to join a society.`
With `set email = 'someone@ucl.ac.uk'`, expect
`ERROR: Only UKSSC staff can change a member's email or account type.` And
`update public.memberships set status = 'active' where profile_id = 'MEMBER_ID' returning id;`
should return **no rows**.

### 1b. A member can still edit their own details, and join a society

```sql
begin;
select set_config('request.jwt.claims', json_build_object('sub', 'MEMBER_ID', 'role', 'authenticated')::text, true);
set local role authenticated;
update public.profiles set course = 'Test course' where id = 'MEMBER_ID' returning full_name, course;
select public.join_society('SOCIETY_ID');
select society_id from public.profiles where id = 'MEMBER_ID';
select society_id, status from public.memberships where profile_id = 'MEMBER_ID';
rollback;
```
Expected: one row with the new course, then `SOCIETY_ID` on both the profile and the membership.

### 1c. UKSSC staff can't make anyone super admin

```sql
begin;
update public.profiles set role = 'ukssc_staff' where id = 'MEMBER_ID';  -- as owner, undone below
select set_config('request.jwt.claims', json_build_object('sub', 'MEMBER_ID', 'role', 'authenticated')::text, true);
set local role authenticated;
update public.profiles set role = 'super_admin' where id = 'OTHER_ID';
rollback;
```
Expected: `ERROR: Only a super admin can make someone a super admin or remove that role.`

### 2. A member can't approve their own claim

```sql
begin;
select set_config('request.jwt.claims', json_build_object('sub', 'MEMBER_ID', 'role', 'authenticated')::text, true);
set local role authenticated;
insert into public.reimbursement_claims (claimant_id, society_id, amount, purpose, claimant)
values ('MEMBER_ID', 'SOCIETY_ID', 10, 'rls test', 'Someone Else') returning id, status, claimant;
update public.reimbursement_claims set amount = 12 where purpose = 'rls test' returning amount;
update public.reimbursement_claims set status = 'approved' where purpose = 'rls test';
rollback;
```
Expected: the insert works, with status `submitted` and the member's own profile name as
`claimant` (not "Someone Else"). The amount edit works. Then the status change fails with
`ERROR: Only finance reviewers and UKSSC staff can change a claim's status.`

### 2b. A finance reviewer can't approve their own claim

Same as block 2, but add this as the first line after `begin;`:
`update public.profiles set role = 'finance_reviewer' where id = 'MEMBER_ID';`
Expected on the status update: `ERROR: You can't review or pay out your own claim. Ask another reviewer.`

### 2c. A reviewer can't change their own claim once it's under review

```sql
begin;
update public.profiles set role = 'finance_reviewer' where id = 'MEMBER_ID';
insert into public.reimbursement_claims (claimant_id, society_id, amount, purpose, status)
values ('MEMBER_ID', 'SOCIETY_ID', 10, 'rls test', 'approved');  -- as owner, undone below
select set_config('request.jwt.claims', json_build_object('sub', 'MEMBER_ID', 'role', 'authenticated')::text, true);
set local role authenticated;
update public.reimbursement_claims set amount = 9999 where purpose = 'rls test';
rollback;
```
Expected: `ERROR: Your claim can't be changed once it's under review.`

### 3. No claims in someone else's name, and none already approved

```sql
begin;
select set_config('request.jwt.claims', json_build_object('sub', 'MEMBER_ID', 'role', 'authenticated')::text, true);
set local role authenticated;
insert into public.reimbursement_claims (claimant_id, society_id, amount, purpose)
values ('OTHER_ID', 'SOCIETY_ID', 10, 'rls test');
rollback;
```
Expected: `ERROR: new row violates row-level security policy for table "reimbursement_claims"`.
Then change it to `('MEMBER_ID', ...)` and add `status` to the columns with the value
`'approved'`: you should get the same error.

### 4. A member can't create or rewrite societies, events, boards or resources

```sql
begin;
select set_config('request.jwt.claims', json_build_object('sub', 'MEMBER_ID', 'role', 'authenticated')::text, true);
set local role authenticated;
update public.societies set name = 'Hacked' where id = 'SOCIETY_ID' returning id;
update public.events set title = 'Hacked' where id = 'EVENT_ID' returning id;
insert into public.societies (name) values ('Fake society');
rollback;
```
Expected: both updates return **no rows** (RLS hides rows you can't change, so it isn't an
error), then the insert fails with `new row violates row-level security policy`. Inserts into
`events`, `forum_boards` and `resources` fail the same way, for example
`insert into public.resources (title, body, category, audience) values ('x', 'x', 'x', 'x');`.

### 4b. A society admin is limited to their own society

```sql
begin;
update public.profiles set role = 'society_admin', society_id = 'SOCIETY_ID' where id = 'MEMBER_ID';
select set_config('request.jwt.claims', json_build_object('sub', 'MEMBER_ID', 'role', 'authenticated')::text, true);
set local role authenticated;
update public.societies set bio = 'test' where id = 'SOCIETY_ID' returning id;        -- 1 row
update public.societies set bio = 'test' where id = 'OTHER_SOCIETY_ID' returning id;  -- no rows
insert into public.events (title, event_type, location, starts_at, capacity, society_ids)
values ('rls test', 'society', 'Test', now(), 10, array['SOCIETY_ID']) returning id;  -- works
insert into public.events (title, event_type, location, starts_at, capacity, society_ids)
values ('rls test', 'society', 'Test', now(), 10, array['OTHER_SOCIETY_ID']);         -- ERROR
rollback;
```

And they can't retag their own event or touch their society's status:

```sql
begin;
update public.profiles set role = 'society_admin', society_id = 'SOCIETY_ID' where id = 'MEMBER_ID';
insert into public.events (title, event_type, location, starts_at, capacity, society_ids)
values ('rls test', 'society', 'Test', now(), 10, array['SOCIETY_ID']);  -- as owner, undone below
select set_config('request.jwt.claims', json_build_object('sub', 'MEMBER_ID', 'role', 'authenticated')::text, true);
set local role authenticated;
update public.events set society_ids = array['OTHER_SOCIETY_ID'] where title = 'rls test';
rollback;
```
Expected: `ERROR: Only UKSSC staff can change which societies run an event.` Replacing the
update with `update public.societies set status = 'active' where id = 'SOCIETY_ID';` gives
`ERROR: Only UKSSC staff can change a society's status or member count.`

### 5. Login redirect

This can't be checked in SQL. The filter in `app/api/auth/callback/route.ts` was tested on
its own against `@evil.example`, `//evil.example`, `/\evil.example`, `https://evil.example`,
`javascript:...` and paths with hidden tabs or newlines; all of them land on `/dashboard`.
Normal paths such as `/events?id=3` still work.

### 6. Only an event's managers can check people in, and only once

A member trying to RSVP already checked in:

```sql
begin;
delete from public.event_rsvps where event_id = 'EVENT_ID' and profile_id = 'MEMBER_ID';  -- as owner, undone below
select set_config('request.jwt.claims', json_build_object('sub', 'MEMBER_ID', 'role', 'authenticated')::text, true);
set local role authenticated;
insert into public.event_rsvps (event_id, profile_id, status, checked_in_at)
values ('EVENT_ID', 'MEMBER_ID', 'checked_in', now());
rollback;
```
Expected: `ERROR: new row violates row-level security policy for table "event_rsvps"`.

A member trying to check themselves in:

```sql
begin;
insert into public.event_rsvps (event_id, profile_id) values ('EVENT_ID', 'MEMBER_ID')
on conflict do nothing;  -- as owner, undone below
select set_config('request.jwt.claims', json_build_object('sub', 'MEMBER_ID', 'role', 'authenticated')::text, true);
set local role authenticated;
update public.event_rsvps set checked_in_at = now()
where event_id = 'EVENT_ID' and profile_id = 'MEMBER_ID' returning id;
select public.check_in_rsvp('EVENT_ID', null, 'MEMBER_ID');
rollback;
```
Expected: the update returns **no rows**, then `ERROR: Only UKSSC staff, or an admin of a
society running this event, can check people in.` The same error appears for a society
admin whose society doesn't run the event: put
`update public.profiles set role = 'society_admin', society_id = 'OTHER_SOCIETY_ID' where id = 'MEMBER_ID';`
before the `set_config` line, with an `OTHER_SOCIETY_ID` that isn't in the event's
`society_ids`.

Staff checking someone in twice:

```sql
begin;
update public.profiles set role = 'ukssc_staff' where id = 'MEMBER_ID';
insert into public.event_rsvps (event_id, profile_id) values ('EVENT_ID', 'MEMBER_ID')
on conflict do nothing;
update public.event_rsvps set checked_in_at = null
where event_id = 'EVENT_ID' and profile_id = 'MEMBER_ID';
select set_config('request.jwt.claims', json_build_object('sub', 'MEMBER_ID', 'role', 'authenticated')::text, true);
set local role authenticated;
select checked_in from public.events where id = 'EVENT_ID';
select public.check_in_rsvp('EVENT_ID', null, 'MEMBER_ID');  -- a time
select public.check_in_rsvp('EVENT_ID', null, 'MEMBER_ID');  -- null: already checked in
select checked_in from public.events where id = 'EVENT_ID';  -- exactly 1 more than before
rollback;
```

### 7. RSVPs still count for ordinary members

```sql
begin;
delete from public.event_rsvps where event_id = 'EVENT_ID' and profile_id = 'MEMBER_ID';  -- as owner, undone below
select set_config('request.jwt.claims', json_build_object('sub', 'MEMBER_ID', 'role', 'authenticated')::text, true);
set local role authenticated;
select rsvps from public.events where id = 'EVENT_ID';
insert into public.event_rsvps (event_id, profile_id) values ('EVENT_ID', 'MEMBER_ID');
select rsvps from public.events where id = 'EVENT_ID';  -- 1 more
delete from public.event_rsvps where event_id = 'EVENT_ID' and profile_id = 'MEMBER_ID';
select rsvps from public.events where id = 'EVENT_ID';  -- back to the first number
rollback;
```

## Not changed here

Briefed as out of scope: checking university email domains at signup, RSVP waitlist
promotion, the Settings page's reset link using `next=/dashboard`, and society member counts
that never go down.

Noticed while doing this, still open:

- A member can still RSVP as confirmed (not waitlisted) to a full or closed event by writing
  to the database directly, which pushes `rsvps` past capacity. That belongs with the
  waitlist work.
- Claims can be filed against any society, not just your own. Whether that should be allowed
  is your call.
- Switching societies A → B → A adds 1 to A's count twice and never takes 1 off. This is part
  of "member counts never go down".
- Anyone who joins a society can read that society's claims (amounts and purposes), through
  the claims read policy from 0001.
- Forum board thread and reply counters never update, because `forum_boards` has no update
  policy at all. This was already true before 0009.

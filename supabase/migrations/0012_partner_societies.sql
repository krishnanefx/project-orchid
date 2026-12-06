-- 0012: the real UKSSC partner societies, replacing the test societies (6 December 2026).
--
-- The 33 university societies listed on theukssc.co.uk (copied 25 November 2026; the same list
-- as lib/partner-societies.ts). The 7 affiliated organisations on that page (alumni groups and
-- professional societies) are left out, because Orchid's sign-up asks for your university
-- society; add them later if wanted.
--
-- A society already in the database with the same name as a partner is kept, with its members
-- (the test society called "UCL Singapore Society" is renamed to its partner name first).
-- Every other society is test data and is deleted, together with its memberships, forum boards
-- and the events only it ran. If one of them has expense claims, nothing runs (claims are kept
-- for 6 years). UKSSC events are kept. Profiles that pointed at a deleted society get none.
--
-- BEFORE RUNNING, list what will be deleted with the preview at the bottom of this file.
-- Run once, in the SQL editor (it runs as the database owner, so the 0009 guards allow it).

begin;

create temporary table partner_societies (name text primary key, university_slug text, link text) on commit drop;

insert into partner_societies (name, university_slug, link) values
  ('Goldsmiths Singapore Society', '', 'https://gsssingsoc.wixsite.com/goldsmiths/about'),
  ('Imperial College Singapore Society', 'imperial', 'https://www.imperialcollegeunion.org/activities/a-to-z/singapore'),
  ('King''s College London Singapore Society', 'kcl', 'https://www.kclsingsoc.com/'),
  ('London School of Economics and Political Science Singapore Society', 'lse', 'https://lsesingsoc.wixsite.com/lsesingsoc'),
  ('School of Oriental and African Studies Singapore Society', '', 'https://www.facebook.com/soassingsoc'),
  ('Queen Mary Singapore Society', '', 'https://www.qmsu.org/organisation/6833/'),
  ('University College London Singapore Society', 'ucl', 'https://studentsunionucl.org/clubs-societies/singapore-society'),
  ('Cambridge University Malaysia and Singapore Association', 'cambridge', 'https://cumsa.org/'),
  ('Oxford University Malaysian and Singaporean Students’ Association', 'oxford', 'https://www.oumssa.org/'),
  ('University of Bristol Malaysian and Singaporean Students'' Association', 'bristol', 'https://www.bristolsu.org.uk/groups/mssa-malaysian-and-singaporean-students-association-264a'),
  ('University of Exeter Singapore Society', '', 'https://uoesingaporesociet.wixsite.com/website'),
  ('University of Southampton Singapore Society', '', 'https://www.susu.org/groups/singsoc'),
  ('University of Surrey Singapore Society', '', 'https://www.facebook.com/surreysingsoc/'),
  ('University of Sussex Malaysian, Bruneian & Singaporean Society', '', 'https://www.facebook.com/groups/usmbssoc/'),
  ('Loughborough Students Union Malaysian & Singaporean Society', '', 'https://www.facebook.com/groups/lsumss/'),
  ('University of Birmingham Singapore Society', '', 'https://www.facebook.com/groups/uobsingsoc/'),
  ('University of Leicester Singapore Society', '', 'https://www.facebook.com/groups/UniLeicSingSoc/'),
  ('University of Nottingham Singapore Society', '', 'https://www.facebook.com/groups/uonsingsoc/'),
  ('University of Sheffield Singapore Society', '', 'https://www.facebook.com/groups/sheffieldsingaporesociety/'),
  ('University of Warwick Singapore Society', 'warwick', 'https://warwicksingsoc.wixsite.com/wearewarwicksg'),
  ('Durham University Singapore Society', '', 'https://www.facebook.com/groups/durhamunisingsoc/'),
  ('Leeds Malaysian & Singaporean Society (MASSoc)', '', 'https://www.facebook.com/luu.massoc/'),
  ('Newcastle University Singapore Students’ Society', '', 'https://www.facebook.com/groups/newcastlesingaporesociety/'),
  ('Singapore Students’ Society of Manchester', 'manchester', 'https://www.facebook.com/SSSMUK/'),
  ('University of Lancaster Singapore Society', '', 'https://www.facebook.com/LUSingaporeSociety/'),
  ('University of York Singapore Society', '', 'https://uoysingsoc.wixsite.com/uoysingapore'),
  ('Edinburgh University Singapore Students’ Society', 'edinburgh', 'https://www.facebook.com/groups/edinburghuniversitysingaporesociety/'),
  ('Glasgow University Singapore Society', '', 'https://www.facebook.com/GUSingSoc/'),
  ('Robert Gordon University Malaysian, Bruneian & Singaporean Society', '', null),
  ('Singaporeans of Queen’s University Belfast', '', 'https://www.facebook.com/belfastsingsoc/'),
  ('University of St Andrews Singapore Society', '', 'https://www.yourunion.net/activities/societies/explore/singapore/API/'),
  ('University of Aberdeen Singapore Society', '', null),
  ('University of Dundee Singapore Society', '', 'https://www.facebook.com/dundeesingsoc/');

-- The society made during testing under a short name is the real UCL society: rename it so it's
-- kept, with its members
update public.societies
   set name = 'University College London Singapore Society', university_slug = 'ucl'
 where lower(trim(name)) in ('ucl singapore society', 'ucl singsoc', 'ucl singapore society (singsoc)')
   and not exists (select 1 from public.societies where name = 'University College London Singapore Society');

-- Societies to delete: anything that isn't a partner (names compared without case)
create temporary table doomed_societies on commit drop as
  select s.id from public.societies s
  where not exists (select 1 from partner_societies p where lower(p.name) = lower(s.name));

-- Claims are kept for 6 years, so a society with claims is never deleted here
do $$
begin
  if exists (select 1 from public.reimbursement_claims c where c.society_id in (select id from doomed_societies)) then
    raise exception 'A society to be deleted has expense claims. Sort those out by hand first.';
  end if;
end;
$$;

update public.profiles set society_id = null where society_id in (select id from doomed_societies);
delete from public.forum_boards where society_id in (select id from doomed_societies);
delete from public.memberships where society_id in (select id from doomed_societies);
delete from public.societies where id in (select id from doomed_societies);

-- Events run only by deleted societies go; UKSSC events (no society) and joint events with a
-- remaining society stay. (society_ids is text[], so ids are compared as text.)
delete from public.events e
where cardinality(coalesce(e.society_ids, '{}')) > 0
  and not exists (
    select 1 from public.societies s where s.id::text = any (coalesce(e.society_ids, '{}'))
  );

-- Add the partners that aren't there yet
insert into public.societies (name, university_slug, links, status, description, logo, members)
select p.name, p.university_slug, case when p.link is null then '{}' else array[p.link] end, 'active', '', '', 0
from partner_societies p
where not exists (select 1 from public.societies s where lower(s.name) = lower(p.name));

-- Member counts from the memberships that are left
update public.societies s
   set members = (select count(*) from public.memberships m where m.society_id = s.id and m.status = 'active');

commit;

-- ── Preview (run this on its own first; it changes nothing) ────────────────────────────────
-- with partner(name) as (values
--   -- paste the 33 names from the list above
-- )
-- select 'society' as kind, s.name from public.societies s
--   where lower(s.name) not in (select lower(name) from partner)
-- union all
-- select 'event', e.title from public.events e
-- union all
-- select 'claim', c.purpose || ' (' || c.amount || ')' from public.reimbursement_claims c
--   join public.societies s on s.id = c.society_id
--   where lower(s.name) not in (select lower(name) from partner);

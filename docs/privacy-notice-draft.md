# Orchid privacy notice: draft for the UKSSC to complete

> **Superseded.** The notice is live at `/privacy` (`app/(marketing)/privacy/page.tsx`), published on 6 December 2026 with the UKSSC's answers to Part 2: contact enquiries@theukssc.co.uk; dietary and accessibility needs only with explicit consent, visible to the person, UKSSC staff and their own society's committee; accounts kept until deleted or 2 years unused; claims kept 6 years; age 16 and over; data in London. Edit that page, not this draft.

The Join form collects names and emails, and the app stores more once people are in. A privacy notice has to say what is collected, why, who sees it, how long it's kept and how to get it removed. Part 1 below is taken from Orchid's code (`supabase/migrations/`, `lib/actions.ts`), so it's accurate today. Part 2 lists what only the UKSSC can decide. The notice goes on a `/privacy` page, linked from the Join form and the footer, only once Part 2 is answered and the security fixes below are in.

## Before this can be published

1. **Fix the database access rules first.** The code review (25 November 2026) found that any signed-in user can make themselves `super_admin`, approve their own claims, and edit any society or event. Until that's fixed, the notice can't truthfully say who can see people's details. This is item 1 in `docs/ui-redesign-plan.md`.
2. **Two kinds of data need extra care.** Accessibility needs are health information, and dietary needs can show someone's religion. UK GDPR calls these "special category data", which needs its own legal condition (usually explicit consent) on top of the ordinary legal basis. The UKSSC should decide whether Orchid asks for them at all, and if so, how people consent.

## Part 1: what Orchid holds (from the code)

| What | Where it's kept | Why |
|---|---|---|
| Name and email, and a password (stored by Supabase as a hash, never readable) | Supabase Auth, `profiles` | To make and log in to an account |
| University, society, course, year of study, account type (student, alumni, sponsor…), role, a "verified" flag | `profiles` | To show the right society and events, and the right tools for each role |
| Membership of a society, and when you joined | `memberships` | So your society's page and its committee know you're a member |
| Dietary needs, accessibility needs, an emergency contact for events | `profiles` | For event organisers (see "Before this can be published", point 2) |
| Which events you RSVP'd to, and when you were checked in | `event_rsvps` | Tickets, capacity, check-in at the door |
| Forum threads and replies you write | `forum_threads`, `forum_replies` | The forums |
| Expense claims: amount, what it was for, the receipt file, who reviewed and paid it | `reimbursement_claims`; receipts in a private storage bucket, `receipts` | Society expense claims, reviewed by UKSSC finance |
| Consent you've given or refused, and the policy version | `consent_records` | A record of consent |
| Requests to delete your data | `data_deletion_requests` | To act on them |
| A log of actions (who did what, and when) | `audit_logs` | Security and accountability |

**Services that handle this data for the UKSSC:**
- Supabase: database, logins and file storage.
- Vercel: hosts the site.

## Part 2: what the UKSSC needs to decide

1. **Who's responsible.** The UKSSC is the data controller. Is enquiries@theukssc.co.uk the contact for data requests, or a named committee role?
2. **The legal basis for each row in Part 1.** For example: consent, legitimate interests, or what's needed to provide the service. Also the special-category condition for dietary and accessibility needs.
3. **How long each kind of data is kept.** For example: after someone graduates or leaves a society, after an event, after a claim is paid (finance records may have their own rules).
4. **Where the data is stored.** Which Supabase region (UK or EU, or elsewhere) and which Vercel region? If either is outside the UK, the notice has to say so.
5. **Who can see what, once the access rules are fixed.** For example: a society's committee sees its members' names, emails and event details; UKSSC finance sees claims; UKSSC staff see everything.
6. **People's rights and how to use them.** Seeing a copy of your data, correcting it, deleting it, objecting, and complaining to the ICO (ico.org.uk). How are deletion requests handled, and how quickly?
7. **Under-18s.** Can anyone under 18 join (for example, school alumni groups)?
8. **The policy version.** `consent_records` stores a policy version. What does this first notice count as?

# Project Orchid

A centralised digital platform for UK-based Singaporean students, operated by the **UK Singapore Students' Council (UKSSC)**. It unifies society membership, event discovery, peer forums, reimbursement workflows, and admin oversight in a single product.

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router, Server Actions) |
| Auth & Database | Supabase (PostgreSQL + Row Level Security) |
| Storage | Supabase Storage (receipts bucket, resources bucket) |
| Styling | Custom "Stitch" design system (CSS variables in `app/globals.css`); Tailwind CSS for the marketing pages |
| Icons | Phosphor Icons |
| Validation | Zod |
| Testing | Vitest + Testing Library |
| Hosting | Vercel |

## Features

- **University-only sign-up** — accounts for emails ending `.ac.uk` (and `@theukssc.co.uk`), checked by the form and by a database trigger; every new account is a student. Cloudflare Turnstile guards sign-up, log-in and password reset
- **Profiles** — course and year; dietary and accessibility needs kept only with explicit consent and visible only to the person, UKSSC staff and their own society's committee
- **Delete your account** — from Settings; expense claims are kept for 6 years without a link to the account
- **Society hubs** — per-society pages with committee info, gallery, bio, and links; admins can edit from the dashboard
- **Events** — RSVP, waiting list, and check-in by name for staff and the society running the event
- **Forums** — threaded discussion boards with per-thread reply composer; board-level visibility controls
- **Reimbursement portal** — claim submission with receipt upload to Supabase Storage, reviewer approval panel, budget categories, CSV export
- **Member management** — membership status lifecycle (active → committee → alumni), platform role assignment, admin notes
- **Admin data panel** — create/edit societies, events, resources, forum boards; global members view with search and role management
- **Audit log** — every role change, claim review, and membership update is recorded
- **Permission matrix** — per-role feature flags that super admins can toggle in the Access Control view (held in client state for the session; not yet persisted)
- **Password reset** — email-triggered reset flow via Supabase Auth

## Roles

| Role | Access |
|---|---|
| `super_admin` | Full access to everything, bypasses all permission checks |
| `ukssc_staff` | Admin panel, all society data, claim review, member management |
| `society_admin` | Own society hub, events, member list, check-in |
| `finance_reviewer` | Claims review and approval |
| `student_member` | Events, forums, society join, own claims |
| `alumni` | Read-only events and forums |
| `sponsor` | Limited read access |

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000` for the landing page; sign in at `/login` to reach `/dashboard`. Point the app at a Supabase project via the env vars below. If the Supabase vars are unset, the app runs in demo mode: `/dashboard` shows made-up sample data (`lib/sample-data.ts`) with a switcher to see each role's screens, and nothing is saved.

## Environment Variables

Copy `.env.example` to `.env.local` and fill in:

| Variable | Used by |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | App, middleware, tests |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | App, middleware |
| `SUPABASE_SERVICE_ROLE_KEY` | Only the RLS integration tests (`tests/rls.test.ts`); never expose it to the client |
| `NEXT_PUBLIC_SITE_URL` | The site's address for metadata and email links (defaults to `https://project-orchid.vercel.app`) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare Turnstile site key (public). Unset: the forms show no bot check. Cloudflare's always-pass test key is `1x00000000000000000000AA` |

## Database Setup

Run migrations in order against your Supabase project via **Dashboard → SQL Editor**:

| File | Purpose |
|---|---|
| `0001_project_orchid.sql` | Core schema: profiles, societies, events, forum boards/threads, reimbursement claims, memberships, resources |
| `0002_extend_for_app.sql` | Extended columns, helper functions (`current_profile_role`, `current_profile_society_id`) |
| `0003_fix_trigger_backfill.sql` | Profile insert trigger fix and backfill |
| `0004_admin_policy_updates.sql` | Lets privileged roles update member role/verification fields |
| `0004_nullable_university_id.sql` | Relax university_id constraint for staff accounts |
| `0005_write_policies.sql` | Full RLS write policies across all tables |
| `0006_feature_completions.sql` | Forum replies RLS; receipts storage bucket and policies; RSVP read/check-in policies |
| `0007_product_tracks.sql` | Adds `reviewer_notes`, `budget_category`, `waitlisted`, `left_at`, `notes`, `file_path` columns; claim/membership/profile update policies; audit log insert policy |
| `0008_join_society_at_signup.sql` | The signup trigger joins the society picked on the Join form; `signup_societies()` lists societies for the form |
| `0009_role_safe_policies.sql` | Closes role, claim and write holes (see `docs/security-fixes-0009.md`); `join_society()` and `check_in_rsvp()` |
| `0010_remove_loose_hand_made_policies.sql` | Drops looser policies that were added by hand in the SQL editor and undid 0009 |
| `0011_launch_rules.sql` | Sign-up email rule; `profile_needs` with consent; tighter profile reads; `author_name()`; `delete_my_account()` |
| `0012_partner_societies.sql` | Loads the UKSSC partner societies and removes test societies and events (read its preview first) |
| `0013_end_society_link_when_membership_ends.sql` | When a membership ends, the person is unlinked from that society (a society admin becomes a student), so the old committee stops seeing them |
| `0014_tidy_counts_functions_resources_bucket.sql` | Member counts drop when a membership ends; fixed search paths and no direct calls to trigger functions; the public `resources` storage bucket for staff uploads |
| `0015_input_limits_and_receipts.sql` | Length limits on everything people write (matching `lib/limits.ts`); receipts up to 10 MB, PDFs and photos only; audit rows written only by staff and finance; member counts right when someone switches society; at most 30 forum posts per person per hour |

### Auth settings (Supabase dashboard)

These live in Supabase, not in the code:

- **URL configuration:** Site URL `https://project-orchid.vercel.app`; redirect URLs `https://project-orchid.vercel.app/**` and `http://localhost:3000/**`.
- **Email:** confirmation required; minimum password length 8; custom SMTP (Google Workspace, `smtp.gmail.com`, port 465, an app password).
- **Email templates:** links point to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=…` (`email`, `recovery`, `email_change`, `magiclink`). That page verifies only when the button is pressed, so university mail scanners can't use up the link.
- **Secure password change:** on. Changing a password more than a day after logging in needs a 6-digit code from email; `/reset-password` asks for it.
- **Attack protection:** CAPTCHA on, Turnstile, with the widget's secret key. With it on, every sign-up, log-in and reset needs a Turnstile token, so the site key must be set in the deployment.

### Content-Security-Policy

`middleware.ts` sends a strict CSP with a fresh nonce on every page: scripts run only with the nonce (or when loaded by one that has it), connections go only to this site, Supabase and Cloudflare Turnstile, and the site can't be framed. Because of the nonce, every page renders per request (the root layout reads headers).

### Keeping the free project awake

Free Supabase projects pause after about a week without activity. `vercel.json` has Vercel call `/api/keep-alive` once a day, which makes one small read. Functions run in London (`lhr1`), next to the database (`eu-west-2`).

### Storage Buckets

`0006_feature_completions.sql` creates the `receipts` bucket and its policies. Create `resources` (and `receipts`, if the migration couldn't) in **Supabase Dashboard → Storage**:

| Bucket | Visibility | Use |
|---|---|---|
| `receipts` | Private | Reimbursement receipt files, scoped to uploader's UID path |
| `resources` | Public | Staff-uploaded guides and announcements |

Size limits and storage RLS for both buckets are listed in the comments at the end of `0007_product_tracks.sql`.

## Verification

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # next lint
npm test            # vitest run
npm run build       # production build check
```

`tests/rls.test.ts` exercises the RLS policies against a real Supabase project and skips itself unless `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and the per-role test-user credentials are set (see the header of that file).

`scripts/verify-ui.mjs` is a Playwright smoke check that screenshots the running app at `http://127.0.0.1:3000` (start `npm run dev` first, then `node scripts/verify-ui.mjs`).

## Project Structure

```
app/
  (marketing)/      # Public pages: landing (/), login, register, forgot/reset password
  (app)/dashboard/  # Authenticated app shell
  api/
    auth/           # Supabase Auth callback + sign-out
    events/checkin/ # Check-in API route
    storage/        # Receipt and resource upload routes
middleware.ts       # Session refresh; guards /dashboard, bounces signed-in users off /login and /register

components/
  orchid-app.tsx    # Client app shell that switches between views
  layout/           # Sidebar, top bar
  marketing/        # Landing-page header
  views/            # One file per major view (dashboard, forums, claims, etc.)
  ui/               # Shared primitives, ticket modal

lib/
  actions.ts        # Server Actions (mutations, uploads, password reset)
  orchid-service.ts # Supabase queries + row → type mappers
  supabase.ts / supabase-server.ts  # Browser and server Supabase clients
  app-context.tsx   # Global React context (view state, current user, local data)
  permissions.ts    # Feature flag matrix and ROLE_DISPLAY map
  types.ts          # All TypeScript types
  data.ts           # Static seed data (universities)
  utils.ts          # CSV and .ics export helpers

supabase/
  migrations/       # Ordered SQL migration files

tests/              # Vitest unit tests + RLS integration tests
docs/product-brief.md
```

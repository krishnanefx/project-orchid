# Orchid UI redesign: plan

Agreed direction (25 November 2026):

- **Palette:** Vanda Miss Joaquim on a petal-white ground.
  | Use | Hex | From the flower |
  |---|---|---|
  | Ground | `#fcf7f8` | petal white |
  | Text | `#2b1a2a` | violet-black |
  | Primary | `#7d2a73` | lip violet-magenta |
  | Deep | `#3f0f3a` | the lip's spots |
  | Soft | `#f3dcec` | petal mauve |
  | Accent | `#8a5200` | throat gold |
  | Success | `#2f6b3c` | stem green |
- **Look:** a loose family resemblance to theukssc.co.uk. It shares the UKSSC name, crest and plain writing voice, and uses DM Sans, but has its own layouts.
- **Direction:** society-first. Pages are built from the societies themselves (their names, people, photos and events) rather than feature cards and icons.
- **Dashboard:** rethought around each role's main job.
- **Photos:** real UKSSC event photos only.

## Done in this round (branch `ukssc-look`, uncommitted)

- **Palette everywhere.**
  - Tailwind (`tailwind.config.ts`) and the app stylesheet (`app/globals.css`, light and dark) use the orchid palette.
  - Stitch's lilac hairlines, purple glows and violet hex values are gone, including 19 component files.
  - Progress-bar gradients are now one solid colour.
  - Button text colour follows the theme.
- **Type.**
  - DM Sans replaces Plus Jakarta Sans and Inter (`app/layout.tsx`).
  - `lang="en-GB"`.
- **Decoration off.** Stitch's gradient wash, frosted glass and botanical pattern are switched off in `app/landing.css`.
- **Landing page rebuilt** (`app/(marketing)/page.tsx`):
  - The 40 real UKSSC partner societies and organisations are listed by region directly under the heading, from `lib/partner-societies.ts`, copied from the UKSSC website.
  - Three real UKSSC event photos replace the AI-generated ones.
  - "What members do" is written from the features the app actually has.
  - A "Run by the UKSSC" section carries the crest.
  - Removed:
    - the AI photos of people hotlinked from Google
    - the blurred colour blobs and the bento grid
    - the fake "Endorsed by" logo wall
    - "Celebrating 27 years" (it's 28)
    - "Ready to bloom in the UK?"
    - the footer link to a `/privacy` page that doesn't exist
- **Nav rebuilt** (`components/marketing/navigation-header.tsx`): crest and wordmark, section links, "Log in" and "Join".

## Round 2: antialgorithm + taste-skill applied to the landing page

Both skills' rules were applied by hand; neither skill's scripts were run. The orchid palette stays even though taste-skill bans violet, by your choice.

- **Taste-skill's page order.** Each section is about one screen at 1440x900:
  1. the opening heading, alone on the first screen
  2. Orchid's real interface: UCL's society page with this term's real London events and a scannable QR ticket
  3. the 40-society directory
  4. committee tools beside a real photo
  5. expense claims as four steps
  6. the UKSSC statement on the one dark band
  7. questions and the closing section, sharing the last screen
- **Copy.**
  - The headline names what Orchid is and who it's for.
  - The first screen has one hard fact (since 1998).
  - Buttons are a verb plus an object, and "Join Orchid" is the one main action everywhere.
  - No captions under images.
  - Every claim was checked against the code. It doesn't say tickets are scanned: check-in is by clicking a name.
- **Two versions to compare.**
  - `/` is quiet: the opening heading fades in once, link underlines draw, buttons step and press.
  - `/motion` is full: the UKSSC statement lights up word by word as it's read, a line fills along the claim steps, and the RSVP preview loops into a ticket every 3 s with a pause button. It's hidden from search engines.
  - Both rest completely under the reduced-motion setting.
- **Checked** at 1440, 1024, 768 and 390: no sideways scrolling, and tap targets of 44px or more.

New findings for the plan:
- Event tickets carry a QR code, but the check-in screen can't scan it; committees click names. Either add scanning or drop the QR.
- `components/views/checkin-view.tsx` hard-codes `Plus Jakarta Sans` inline, so it ignores the new font.

## Round 3: members first, leaders split off, a relaxed voice

- **`/` is for members.**
  1. "Your SingSoc, wherever you’re studying in the UK"
  2. what a society page looks like
  3. "Find your SingSoc" (all 40)
  4. what you can do once you’re in
  5. a separate "Running a SingSoc?" band linking to `/leaders`
  6. the UKSSC statement
  7. members’ questions
  8. "See you at the next social"
- **`/leaders` is for committees.**
  1. the committee tools
  2. claims from receipt to reimbursed
  3. getting set up (how admin access works)
  4. "Less admin, more makan"
- **The nav** has "For committees" and marks the current page.
- **Motion is a mix.** Both pages keep the quiet base. The home page adds the looping RSVP-to-ticket preview (with a pause button) and the word-by-word UKSSC statement; `/leaders` adds the claims line. `/motion` is gone.
- **The copy is warmer and more relaxed, but still true to the app.**
  - The forum questions ("a cab from Heathrow", "pandan leaves in Leeds") are examples of what people could ask, not real posts.
  - The committees band is shorter than one screen, on purpose. It's a signpost, which taste-skill would flag.

## Still to do, in order

### 1. Before anything role-based ships

1. **Fix the database access rules from the code review.** Any signed-in user can:
   - make themselves `super_admin`
   - approve their own claims
   - edit any society or event

   Role-based dashboards mean nothing until roles can't be self-assigned. This needs a new Supabase migration, plus role checks in `lib/actions.ts`.
2. **Write a real privacy notice page.** The app stores dietary needs, accessibility needs and emergency contacts. Nothing links to a privacy notice that exists.

### 2. Login and signup: done (round 4)

- Log in, Join, Forgot password and Reset password share one frame (`components/marketing/auth-shell.tsx`): the site's nav and footer, the form beside a real UKSSC photo from 1024px, the form alone on phones. The glass card, gradient, Material icons, fake "Secure Login / Data Protected" badges, "© 2024", the wrong council name and the `hello@ukssc.org` links are gone.
- Labels say what goes in; no placeholders; hints are read out with their fields. Supabase errors are shown in plain words, and any unrecognised `?error=` text is replaced by the page's own line, so a crafted link can't put its own message on the page.
- The "use your .ac.uk email" line is gone, since nothing checks it.
- **Join asks for your SingSoc first.** It needs `supabase/migrations/0008_join_society_at_signup.sql` applied: a `signup_societies()` function that gives signed-out visitors each society's id and name (the table itself stays signed-in only), and a signup trigger that turns the picked society into a membership, as the society page's Join button does. This also makes invite links (`/register?society=<id>`) work; before, the trigger ignored the society. Until it's applied, the picker hides itself and signup works as before.
- **The forms follow taste-skill's form recipe** (`components/marketing/auth-forms.tsx`, `lib/auth-actions.ts`):
  - They're checked on submit, never while typing. Each failed field gets its reason in red under it, and the first one takes the focus. One line under the button says how many fields to fix, or what went wrong with the whole form.
  - A failed try keeps everything typed: the form is sent through a transition, so nothing is reset and nothing typed goes into the URL. Without JavaScript the form still posts.
  - The button says what it's doing while it waits ("Logging in…").
  - The browser's own validation popups are off.
- **Layout.** From 640 to 1023px the photo is a wide strip above the form, and everything starts at the top below 1024px. The nav's Join is outlined on these pages, so the form's button is the only filled one. The photo loads first, and the words enter once.
- The reset page and the "check your email" screen are kept out of search results.
- **Still to do: the privacy notice.** `docs/privacy-notice-draft.md` lists what Orchid holds (taken from the code) and what the UKSSC must decide before it can go live: the legal basis for each kind of data, how long it's kept, where it's stored, who handles requests, and the special-category data (dietary and accessibility needs). The database access fixes (section 1, item 1) have to land first.

### 3. Dashboard: done (round 5), except items 9 and 10

- **One home screen per role** (`components/views/home/`, picked in `components/views/dashboard-view.tsx`). They're plain sections: a heading, rows with thin lines between them, tables where the job is numbers. There are no boxed cards, and each screen has one filled button.
  - **Student:** their SingSoc is the page: its name, photo and member count, the next event (with "You're going" and Add to your calendar, or an RSVP button), what's coming up, notices and the forums. Without a society, "Find your SingSoc" lists the societies.
  - **Society committee:** "This term: N joined, N events held, N claims with the UKSSC". Then the next event's places taken with Open check-in (it opens Manage society on its Events tab), the society's claims with each one's status, who joined lately, and the invite link with a copy button. Joining is instant in Orchid (there's no approval step), so it shows who joined, not who is waiting.
  - **UKSSC finance:** the claims still waiting, oldest first, with how long each has waited (gold from 14 days), the total, and totals by society. Open the claims queue, and Export all claims (CSV).
  - **UKSSC staff and super admins:** every society this term (members, events held, next event, claims open, and "Setting up" or "Needs a look"), plus the latest audit log entries.
  - **Alumni and sponsors:** upcoming events and the societies, nothing else.
- **Empty states say who acts next**, e.g. "Your committee hasn't posted an event yet."
- **Navigation** (`components/layout/sidebar.tsx`): a slim column from 1024px, and a top bar with a Menu button below that. Links per role: Home, Events, Forums, Societies and Resources, then Manage society (committees), Claims and Admin where the role has them. You (to Settings) and Log out sit at the bottom.
  - Removed: the top bar with its search, bell, shortcut help and avatar (`components/layout/topbar.tsx` is deleted), and the app footer with its four dead links.
  - The "University email verified" message on every load is gone, because nothing checks the email.
- **Fixed on the way:** finance reviewers and UKSSC staff couldn't open the claims queue at all, because it was gated on permission to submit claims. Reviewers can open it now.
- **Sample data** (`lib/sample-data.ts`): with no database connected, `/dashboard` shows made-up people, events, posts and claims for eight real partner societies. The sidebar labels it and has a "See Orchid as" switcher for the six roles. Nothing is saved in this mode.
- **Checked** at 1440, 1024, 820 and 375 for every role: no sideways scrolling, tap targets of 44px or more, and the Menu opens, closes on Escape and returns focus. Below 640px, table rows stack. Dark mode follows the tokens. No console errors on a clean load.
- **Still to do here:**
  - Students still get the Manage society screen through the permission matrix's defaults (`lib/permissions.ts`: `nav_society_admin` and `edit_society_profile` are on for `student_member`). The nav hides it, but the matrix should change too.
  - Event QR passes said staff scan them, but check-in is by name (see round 2's findings). Done on the Events page: the pass is gone (see below).

### Events page: done (round 6)

- `components/views/events-hub.tsx` uses the home screens' plain rows: "Events", a filter (All, Your SingSoc when you have one, UKSSC), upcoming events grouped by month, then the last five past events.
- Each row: the day, what, when and where, who runs it, the description, and on the right whether you're going, the RSVP or waiting-list button, and Check in on events you run (staff: all; a society admin: their society's).
- **The QR pass is gone.** Nothing in Orchid scans it; check-in is by name. If you're going, the row says "You're on the list: give your name at the door" with Add to your calendar. Bring the pass back only together with scanning on the check-in screen. `components/ui/ticket-modal.tsx` was already unused.
- Attendance ("60 of 66 came") shows only on past events the viewer runs. Students, alumni and sponsors don't see it.
- Removed: the "Events Hub" header and its tagline, the "Next Up" hero card, the type and status pills with Bootstrap yellows, and the icons in every row.
- Fixed: Check in for a society admin used to open a blank page (the check-in view needs the Admin permission). Round 7 gives both roles the same check-in screen.
- On narrow screens an event row's status and buttons sit under its details.

### Check-in and Manage society: done (round 7)

- **One check-in screen** (`components/views/checkin-view.tsx`) for UKSSC staff (any event) and a society admin (events their society runs). It opens from Events, from Manage society's Events tab and from the committee home's "Open check-in", and its back link returns to whichever one it came from (`openCheckIn(eventId, from)` in `lib/app-context.tsx`, instead of `sessionStorage`). Manage society's own copy of check-in, which used a different server call, is gone.
- The screen: the event, when and where, "31 of 46 checked in", a "Find a name" search, the list A to Z with Check in on each row, then the waiting list in the order people joined it, with Let in. Checking someone in twice says they're already in.
- **An event counts as coming up until 6 hours after it starts** (`isOver` and `upcoming` in `components/views/home/shared.tsx`). Before, an event moved to "Past" the minute it started, so its check-in disappeared while people were still arriving.
- **Manage society** (`components/views/society-admin.tsx`) has three tabs: Society page, Events, Members. Who may use it goes by role (staff, or `society_admin` for their own society), as the database does since 0009, not by name-matching the committee list.
  - **Society page:** plain labelled fields; the committee is a name and a role per person, not the raw `Name|Role` text. It says "Saved" only after the database has the change, and shows the error if not. The founded year now saves (`updateSocietyAction` used to drop it).
  - **Events:** Add an event (name, start, places, place, what to expect), Edit, and Check in. Times are entered and shown in UK time. Edits now save to the database (they used to change only the screen). Events can carry a description (`createEventAction` and `updateEventAction` take one).
  - **Members:** a searchable table (name, course, year, joined) with "Committee access" marked, a CSV download, and the invite link. The role dropdown is gone: since 0009 it errored for society admins, and staff change roles in Admin.
- **Removed, and why:**
  - **Delete event:** there's no server action, so the event came back on reload.
  - **The Media tab:** uploads were never saved. They lived in the browser as data URLs. The Society page tab now says photos can't be uploaded yet.
- Demo mode makes no server calls on these screens: sample RSVP lists and member lists come from `sampleRsvpsFor` and `sampleMembersFor` in `lib/sample-data.ts`.
- Switching screens now starts at the top of the page, as a page load would.
- Still to do here: real photo uploads (a storage bucket for society media, an upload action, and policies), and deleting or cancelling an event (a server action, and telling the people who RSVPed).

9. **Status colours.** About 40 inline styles still use Bootstrap-style yellows, greens and reds (`#856404`, `#fff3cd`, `#15803d`, `#b91c1c` …). Move them to the orchid tokens (`--success`, `--warning-*`, `--danger-*`).
10. **Move inline `style={{…}}` blocks into the stylesheet** while each view is rebuilt, so the design system is in one place.
11. **App footer: done.** It's no longer shown in the app. `Footer` in `components/ui/primitives.tsx` is now unused.

### 4. Public pages for society-first

12. **A public page for each society** (`/societies/[slug]`): university, committee, next events, photos and a "Join" button. The `societies` table already has `bio`, `committee`, `links`, `banner_url` and `gallery_urls`. The landing page's directory should then link to these instead of to external sites.
13. **Search on the landing-page directory**, by university or city.
14. **Decide on the dropped public pages.** Events, sponsors, impact, alumni mentors and society onboarding exist only in the May snapshot (branch `laptop-wip-may-2026`). Rebuild the ones still wanted in this look, or leave them out.

### 5. Clean-up

15. **Icons:** standardise on Phosphor, which the dashboard already uses. Drop the Google Material Symbols stylesheet (an external request that causes layout shift) once the login pages stop using it.
16. **Remove the remaining Stitch images** in `public/media` (`career.jpg`, `mixer.jpg`, `summit.jpg` …). They're still used by `components/ui/primitives.tsx` and by the share image in `app/layout.tsx`. Make a real share image.
17. **Check dark mode on every rebuilt screen.** The tokens exist; the marketing pages have no dark mode yet.
18. **Update `scripts/verify-ui.mjs`.** It looks for old Stitch class names and demo text such as "Heathrow arrival group".

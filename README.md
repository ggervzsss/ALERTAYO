# ALERTAYO — *Alerto tayo. Aksyon tayo.*

*"Let's stay alert. Let's take action."*

ALERTAYO is a free phone app that helps the people of **San Pedro, Laguna** get ready for typhoons, floods and
other emergencies, and get help faster when something goes wrong. It connects residents of all 27 barangays
with their barangay office, the city's operations team and the response teams who go out into the field.

**Open it here:** <https://alert-tayo.vercel.app>

## Why it exists

During a typhoon, people need clear answers fast: *Is a storm coming? Where do I evacuate? Who do I tell about
the tree blocking our street — and did anyone actually get the message?* Today those answers are spread
across group chats, social media posts and phone calls that don't always go through.

ALERTAYO puts it all in one place. Official announcements come from one trusted source, and every report a
resident sends gets a reference number they can follow from "received" all the way to "resolved".

## What residents can do

- **Read official advisories** — announcements from the city such as storm warnings, flood alerts and what to
  do next, marked from "information" up to "urgent". A badge shows when there is something new.
- **Find evacuation centers** — see the centers on a map, whether they are open, and how many spaces are left.
- **Report an incident** — flooding, a blocked road, damaged structures like a fallen post or broken bridge, or
  a request for help. Take a photo, mark the location, describe what happened, and send.
- **Follow your report** — see when your report was received, checked, assigned to a team, and resolved, with
  updates along the way.
- **Learn how to prepare** — short, simple guides: what to do before, during and after a typhoon, a go-bag
  checklist, earthquake and fire safety, and how to make a family emergency plan.
- **See what's happening nearby** — a map of confirmed incidents in the city from the last 30 days.

### Works even with weak or no signal

Storms often knock out mobile data. If you have no connection when you send a report, ALERTAYO keeps it safely
on your phone and **sends it automatically as soon as the signal comes back**. The main screens, including the
report form, still open without internet once you have signed in at least once.

## How a report gets handled

1. **You send a report** from your phone (or someone at the barangay office files it for you if you walk in or
   call — useful for people without a phone).
2. **Your barangay and the city operations team see it right away.** They check whether it is real, decide how
   urgent it is, and acknowledge it.
3. **A response team is assigned** — for example a rescue team or a road-clearing crew. They see the location
   and how to reach you.
4. **The team works on it and marks it resolved**, always with a short note on what was done.
5. **You get updates at every step** in *My reports*, so you are never left wondering whether anyone saw it.

## Who uses ALERTAYO

| Who | What they use it for |
| --- | --- |
| **Residents** | Get advisories, find evacuation centers, report incidents and follow them. |
| **Barangay staff** | See and manage reports from their own barangay, file reports for walk-ins and callers, update evacuation centers. |
| **City operations** | Oversee the whole city, assign response teams, publish official advisories and manage staff accounts. |
| **Response teams** | See the jobs assigned to them, record their progress in the field and close cases. |

Everyone uses the same app — it simply shows each person the screens that fit their role.

## Your privacy

- Your report is seen only by the staff who need it: your barangay, the city operations team, and the response
  team assigned to help you.
- The public map shows only **confirmed** incidents, and only as an approximate area — never your name or exact
  address.
- You can read the full privacy notice inside the app before you sign up.

## Important: this does not replace emergency hotlines

ALERTAYO helps the city respond and keeps you informed, but it is **not** an emergency hotline. If a life is in
danger, call **911** or the **Philippine Red Cross at 143** right away. The app keeps a one-tap 911 button at
the top of the screen.

## Get it on your phone

You don't need an app store. ALERTAYO installs straight from the website:

1. Open <https://alert-tayo.vercel.app> on your phone and sign in, or create a resident account (you'll
   choose your barangay and enter your mobile number, so responders can call you back).
2. **Android (Chrome):** tap **Install** on the banner, or open the menu **⋮ → Install app**.
   **iPhone (Safari):** tap **Share → Add to Home Screen → Add**.
3. Open ALERTAYO from your home screen like any other app.

---

# For developers

The rest of this page is technical: how the system is built, set up, tested and kept secure.

- [Accounts](#accounts)
- [Architecture](#architecture)
- [Local development](#local-development)
- [Database and backend](#database-and-backend)
- [Workflow rules](#workflow-rules)
- [Offline behaviour](#offline-behaviour)
- [Testing](#testing)
- [Free-tier limits](#free-tier-limits)
- [Security notes](#security-notes)
- [Run it on your own computer (simple guide)](#run-it-on-your-own-computer-simple-guide)

## Accounts

| Type | How it is created | Lands on |
| --- | --- | --- |
| Resident | Self sign-up at `/signup` (barangay, mobile number, privacy consent) | `/` |
| Barangay operations | City operations → **Staff accounts** | `/admin` (own barangay only) |
| City operations | City operations → **Staff accounts** | `/admin` (city-wide) |
| Response team | City operations → **Staff accounts** | `/responder` |

Initial accounts (passwords are not stored in this repository; they were handed over separately):

- `operations@alert-tayo.vercel.app` — City Operations Desk
- `brgy.landayan@…`, `brgy.poblacion@…`, `brgy.pacita1@…` — barangay operations desks
- `team.alpha@…` (Rescue Team Alpha), `team.bravo@…` (Road Clearing Team Bravo) — response teams
- `ana.delacruz@…`, `ben.santos@…`, `carla.mendoza@…`, `rodel.villanueva@…` — residents

Everyone can change their password under **My account**. City operations can deactivate any staff account.

## Architecture

```
Phone / browser (Next.js 16 PWA on Vercel)
 ├─ AppProvider ─ Supabase Auth session, profile, realtime channels, outbox flush
 ├─ SupabaseBackend ─ calls SECURITY DEFINER RPCs (supabase/migrations/*_api.sql)
 ├─ DeviceStore (IndexedDB "alertayo-device") ─ drafts, unsent reports, unsent photos
 └─ Service worker (public/sw.js) ─ caches build assets + app-shell pages only
Supabase (free tier)
 ├─ Postgres: barangays, profiles, incidents, assignments, incident_events, advisories, evacuation_centers
 ├─ RLS on every table; all reads/writes go through API functions that check role and scope
 ├─ Realtime: private broadcast topics public / city / brgy:<id> / user:<uid>, sent by triggers
 ├─ Storage: private bucket incident-photos, shown through 1-hour signed URLs
 └─ Edge Function "accounts": resident sign-up and staff account creation (service role, server-side)
```

Key folders:

- `src/app` — routes. `/login`, `/signup`, `/privacy` are public; everything else requires sign-in and is
  routed by role in `src/components/layout/app-shell.tsx` and `nav-config.ts`.
- `src/components` — screens (`home`, `report`, `incidents`, `ops`, `admin`, `responder`, `advisories`,
  `centers`, `map`, `auth`).
- `src/lib/domain` — types, validation, workflow rules, permissions, wording (shared with the server rules).
- `src/lib/data` — `supabase-backend.ts`, the offline `outbox.ts`, and IndexedDB schema.
- `supabase/` — migrations, seed data and the `accounts` Edge Function.
- `tests/` — unit tests; `tests/mock` holds an in-memory backend used only by tests.

## Local development

```bash
cp .env.example .env.local   # fill in the Supabase URL and publishable key
npm install
npm run dev                  # http://localhost:3000
```

Device location, the live position on the map, the camera preview and voice typing only work in a
secure context: `localhost` or HTTPS. To try them from a phone on the same Wi-Fi, run
`npm run dev:https` and open `https://<laptop-ip>:3000` (accept the self-signed certificate warning).

The service worker only registers in production builds (`npm run build && npm start`).

## Database and backend

Project: Supabase `alertayo` (ref `yztitdkyrczlmoailocd`). Apply in order:

1. `supabase/migrations/*.sql` — schema, API functions, realtime and storage, barangays, fixes.
2. `supabase/seed.sql` — evacuation centers, advisories and the initial incident history.
3. Deploy `supabase/functions/accounts` with JWT verification **off** (it checks the caller itself).

API conventions: every function is `SECURITY DEFINER` with `search_path = ''`, executable only by
`authenticated`. Errors use SQLSTATE `28000` (not signed in), `42501` (not allowed), `P0002` (not found),
`22023` (validation; field errors as JSON in DETAIL) and `P0001` (workflow rule).

Reference numbers are `AT-<year>-<00000>` from `public.incident_ref_seq`.

## Workflow rules

Enforced on the server and mirrored in `src/lib/domain/workflow.ts` (covered by tests).

- Four separate dimensions: **delivery** (saved on phone → sending → received / failed), **verification**
  (unverified, verified, disputed), **response** (new, acknowledged, assigned, in progress, resolved) and
  **priority** (unassessed, routine, urgent).
- A report can be urgent while unverified; receiving a report never acknowledges, assigns or resolves it.
- Assigning a team requires acknowledgment first; reassignment ends the previous assignment.
- Only the assigned team records progress; resolving always requires a note. Operations may also close a case.
- Every change appends an event to an append-only timeline. Residents see only resident-visible events and
  role labels (“Operations”, “Response team”), never staff names, priority or internal notes.
- Barangay operations see only their barangay; response teams see only their active assignments plus the
  reporter's name and number.
- Advisories are never edited after publishing; a correction is a new advisory that supersedes the original
  with a required “what changed” summary. Only city operations publish advisories.
- The map shows residents only **verified** incidents from the last 30 days, generalized to a ~1 km cell.

## Offline behaviour

- A report is saved to IndexedDB before sending. With no connection it stays on the phone and is sent
  automatically when the connection returns (or with **Send now**). Retries are idempotent by client ID.
- Photos are resized on the phone (max 1600 px, JPEG) and uploaded separately; a failed photo upload never
  blocks the report and can be retried.
- After sign-in the service worker stores the account's main screens and their build assets, so the app opens
  offline. API responses, photos and map tiles are never cached.

## Testing

```bash
npm run typecheck && npm run lint && npm test   # types, lint, unit tests
```

End-to-end tests use [Playwright](https://playwright.dev) on a desktop browser (1366×900) and a phone
(Pixel 7). They run a production build against a **local** Supabase stack in Docker, never the hosted
project. Docker must be running.

```bash
npx playwright install chromium   # once
npm run e2e:stack                 # start local Supabase (first run downloads the images)
npm run e2e                       # build, reset test data, run every test on desktop and mobile
```

See [e2e/README.md](e2e/README.md) for what is covered and the other commands.

## Free-tier limits

- **Supabase Free:** 500 MB database, 1 GB file storage, 5 GB egress, 50,000 monthly active users,
  200 concurrent realtime connections, 500,000 Edge Function calls. Projects pause after 7 days without
  activity (restore from the dashboard); no automatic backups.
- **Vercel Hobby:** for non-commercial use; generous bandwidth for this app's size.

## Security notes

- The publishable key in `.env.example` is meant to be public; all access control is in Postgres.
- Supabase advisors report `rls_enabled_no_policy` on the data tables and that `SECURITY DEFINER`
  functions are executable by `authenticated`. Both are intentional: tables are reachable only through the
  API functions, which check the caller's role and scope.
- Turn on **leaked password protection** in Supabase Auth settings (Pro plan feature) when available.
- Pages are marked `noindex`. ALERTAYO uses its own branding; it does not carry LGU seals or PAGASA bulletins.
  For life-threatening emergencies the app points to 911 and the Philippine Red Cross (143).

## Run it on your own computer (simple guide)

New to the project? These steps get ALERTAYO running on your laptop. No prior setup is assumed.

### 1. Install the tools (once)

- **Node.js** version 20 or newer — download the "LTS" version from <https://nodejs.org>.
- **Git** — from <https://git-scm.com>.

To check they are installed, open a terminal and run `node --version` and `git --version`. Each should print a version number.

### 2. Download the project

```bash
git clone https://github.com/ggervzsss/ALERTAYO.git
cd ALERTAYO
npm install
```

`npm install` downloads everything the app needs. It takes a minute or two the first time.

### 3. Connect it to a database

ALERTAYO keeps its accounts, reports and advisories in **Supabase**, an online database. The app needs two
values to reach it: a **URL** and a **publishable key**. Both are safe to share — they are not passwords.

Make your own settings file by copying the example:

```bash
cp .env.example .env.local
```

Then open `.env.local` in any text editor and fill in the two values. Where you get them depends on what you
want:

- **Use the existing ALERTAYO database (easiest).** Ask the project owner for the URL and publishable key. You
  can then sign in with the same accounts as the live app.
- **Use your own, empty copy.** Useful if you want to experiment without touching real data.
  1. Create a free account at <https://supabase.com> and make a new project.
  2. In the project, open **SQL Editor** and run each file in `supabase/migrations/`, one at a time, from the
     oldest (top of the list) to the newest. This creates the tables and the 27 barangays.
  3. Put the sign-up helper online (it creates accounts). In your terminal, run these, replacing
     `<project-ref>` with the short ID in your project's web address:

     ```bash
     npx supabase login
     npx supabase functions deploy accounts --no-verify-jwt --project-ref <project-ref>
     ```

  4. Copy the URL and publishable key from **Project Settings → API Keys** into `.env.local`.

### 4. Start the app

```bash
npm run dev
```

Open <http://localhost:3000> in your browser. Leave the terminal open while you use the app; press
**Ctrl + C** in it to stop.

### 5. Sign in

- **Existing database:** sign in with one of the accounts listed under [Accounts](#accounts).
- **Your own copy:** on the sign-in page choose **Create a resident account** and sign up — every new account starts as a resident. To get the
  staff screens, make yourself a city operations account once: in Supabase's **SQL Editor**, run this with
  your own email, then sign out and back in.

  ```sql
  update public.profiles set role = 'city', title = 'City Operations Desk'
  where id = (select id from auth.users where email = 'you@example.com');
  ```

  From there you can create barangay staff and response team accounts in the app under **Staff accounts**.

### If something goes wrong

- **"command not found: npm"** — Node.js isn't installed, or the terminal was open before you installed it.
  Close the terminal, open a new one and try again.
- **The page loads but you can't sign in** — check the two values in `.env.local` (no extra spaces or quotes),
  then stop the app with **Ctrl + C** and run `npm run dev` again.
- **Location, camera or voice typing don't work on your phone** — they need a secure connection. See
  [Local development](#local-development) for `npm run dev:https`.

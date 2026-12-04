# ALERTAYO — *Alerto tayo. Aksyon tayo.*

Typhoon preparedness, advisories and incident reporting for the 27 barangays of San Pedro, Laguna.

- **Residents** use the installable mobile app (PWA): read advisories, check evacuation centers, report
  incidents with a photo and location (even offline), and follow each report until it is resolved.
- **Barangay and city operations** use the web console at `/admin`: triage reports, verify them, set
  priority, assign response teams, publish advisories, update evacuation centers and manage staff accounts.
- **Response teams** use the same mobile app in responder mode: see their assignments, record progress and
  close cases.

Live: <https://alert-tayo.vercel.app>

## Contents

- [Install on a phone](#install-on-a-phone)
- [Accounts](#accounts)
- [Architecture](#architecture)
- [Local development](#local-development)
- [Database and backend](#database-and-backend)
- [Workflow rules](#workflow-rules)
- [Offline behaviour](#offline-behaviour)
- [Testing](#testing)
- [Free-tier limits](#free-tier-limits)
- [Security notes](#security-notes)

## Install on a phone

1. Open <https://alert-tayo.vercel.app> on the phone and sign in (or create a resident account).
2. **Android (Chrome):** tap **Install** on the banner, or menu **⋮ → Install app**.
   **iPhone (Safari):** tap **Share → Add to Home Screen → Add**.
3. Open ALERTAYO from the home screen. After the first sign-in, the main screens — including the report form —
   open without a connection.

## Accounts

| Type | How it is created | Lands on |
| --- | --- | --- |
| Resident | Self sign-up at `/signup` (barangay, optional mobile number, privacy consent) | `/` |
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

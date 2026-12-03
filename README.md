# ALERTAYO — *Alerto tayo. Aksyon tayo.*

A working, mobile-first **prototype** of a community-based typhoon preparedness, early-warning
dissemination and emergency response coordination system for San Pedro, Laguna.

> **Prototype only. All alerts, incidents, and response actions are simulated. Do not use for real emergencies.**
>
> This is a single-browser demonstration. All data lives in this browser's IndexedDB. Nothing is sent
> to any government office, no messages are sent, and data is **not** shared across devices or browsers.
> The workflows, screens and sample data are assumptions to be validated with the City and barangays,
> not established local government procedures.

## Contents

- [Quick start](#quick-start)
- [Scope](#scope)
- [Demo roles](#demo-roles)
- [Demonstration sequence](#demonstration-sequence)
- [Offline reporting and failure simulation](#offline-reporting-and-failure-simulation)
- [Resetting demo data](#resetting-demo-data)
- [Workflow rules](#workflow-rules)
- [Architecture](#architecture)
- [Testing](#testing)
- [Assumptions](#assumptions)
- [Known limitations](#known-limitations)
- [Before any real deployment](#before-any-real-deployment)

## Quick start

Requirements: Node.js 20.9+ (developed on Node 22) and npm. No accounts, API keys, Supabase
credentials or paid services are needed.

```bash
npm install
npm run dev          # http://localhost:3000
```

Production build (also enables the service worker for offline loading):

```bash
npm run build
npm start            # http://localhost:3000
```

Other scripts:

| Command | What it does |
| --- | --- |
| `npm run typecheck` | TypeScript check (`tsc --noEmit`) |
| `npm run lint` | ESLint (Next.js core-web-vitals + TypeScript rules) |
| `npm test` | Vitest unit/integration tests (business rules, mock backend, outbox) against an in-memory IndexedDB |
| `npm run e2e` | Browser walkthroughs with Playwright against a running app (see [Testing](#testing)) |

Map tiles load from the OpenStreetMap tile service, so the map needs an internet connection.
Everything else works locally.

## Scope

Implemented features, following the proposal's core feature list:

| Feature | Where |
| --- | --- |
| Official-style warning dissemination (sample advisories only) | `/advisories`, `/advisories/[id]`, managed at `/ops/advisories` |
| Interactive mapping (centers, illustrative hazard areas, incidents) with a list alternative | `/map` |
| Community incident reporting (guided 4-step form, photo, map pin, device location) | `/report` |
| Report verification and response tracking | `/ops`, `/ops/incidents/[id]`, `/responder` |
| Evacuation-center and resource monitoring | `/centers`, managed at `/ops/centers` |
| Offline reporting (IndexedDB outbox, retry, duplicate-safe delivery) | `/report`, `/my-reports`, Demo controls |
| Role-based coordination (simulated) | Demo role switcher in the header |
| Assistance desk (staff enter a report on someone's behalf) | `/ops/desk` |
| Preparedness information | `/prepare` |
| About the prototype, demo controls, reset | `/demo` |

Public visitors (no role) can view advisories, evacuation centers, preparedness information and the
public map.

## Demo roles

Open **Demo controls** (the button showing the current role in the header) to switch personas.

| Persona | Role | What they can do |
| --- | --- | --- |
| Public visitor | Public | View sample advisories, centers, preparedness and the public map. Cannot report or see any report history. |
| Ana Dela Paz (demo) | Resident, Demo Barangay A | Create reports; see only her own reports and their resident-visible timeline. |
| Ben Santos (demo) | Resident, Demo Barangay B | Same as Ana, for his own reports. |
| Rosa Lim (demo) | Barangay personnel, Demo Barangay A | Review and manage incidents **in Demo Barangay A only**: acknowledge, verify, set priority, assign, add notes, close; assistance-desk entries for Barangay A. Read-only advisories and centers. |
| Mark Reyes (demo) | Barangay personnel, Demo Barangay B | Same, for Demo Barangay B. |
| Lea Garcia (demo) | City personnel | All demo barangays; coordinates assignments; publishes and updates sample advisories; updates center information. |
| Responder Team Alpha (demo) | Responder | Sees only incidents actively assigned to Team Alpha; records progress; marks assistance completed with a resolution note. |
| Responder Team Bravo (demo) | Responder | Same, for Team Bravo. |

**The role switcher is not authentication or security.** Anyone using the browser can choose any
persona. Permissions are simulated *consistently* — the same rules in `src/lib/domain/permissions.ts`
are applied by both the interface and the mock backend — but they protect nothing. There is no
registration form, so no one can grant themselves a staff role through the UI; the personas are fixed
in `src/lib/fixtures/personas.ts`.

## Demonstration sequence

The main workflow: *resident submits → personnel review → assistance assigned → responder records
progress → resident sees updates → case resolved.*

1. **Resident** — choose *Ana Dela Paz (demo)*. Tap **Report an incident**, complete the four steps
   (category; details and location; assistance; review) and **Send report**. The confirmation shows a
   reference number (e.g. `AY-0011`) and: *“Received in the demo system — awaiting staff
   acknowledgment.”*
2. **Barangay personnel** — choose *Rosa Lim (demo)*. The new report is in the **Incident inbox**
   (summary cards and filters are computed from the actual records). Open it, **Acknowledge**, and set
   **Priority** to *Urgent* — it can be urgent while still *Unverified*.
3. **City personnel** — choose *Lea Garcia (demo)*. Search for the reference number, open it and
   **Assign a responder** (*Responder Team Alpha*). Assigning without selecting a responder is rejected.
4. **Responder** — choose *Responder Team Alpha (demo)*. Open the assignment, **Record progress**
   (optionally shared with the resident), then **Mark completed** — a resolution note is required.
5. **Resident** — choose *Ana* again and open **My reports**. The timeline shows receipt,
   acknowledgment, “Assistance assigned — simulated response”, the progress note and the resolution.
   Staff names, internal notes, priority and responder instructions are not shown.

Also try: **Assistance desk** (`/ops/desk`) as Rosa or Lea; **Manage advisories** as Lea (publish, then
*Issue update or correction* — the original wording is preserved and marked outdated); **Centers** as
Lea (change occupancy; available spaces are recalculated).

## Offline reporting and failure simulation

Open **Demo controls**:

- **Simulate offline** — the demo system becomes unreachable. Submitting a report saves it to the
  on-device outbox and shows *“Saved on your device — not yet sent.”* Switch to barangay or city
  personnel: the report is **not** in the inbox. Turn offline off — pending reports are sent
  automatically through the same submission function used online, or press **Send pending reports**.
  A report is marked received only after the mock submission completes successfully.
- **Simulated submission failure** (stays on until changed):
  - *Fail before receipt* — the demo system never receives the report; it stays on the device as
    “failed”, with the attempt count and error, until a retry succeeds.
  - *Lose the confirmation* — the demo system stores the report, but the device is told it failed.
    Retrying finds the existing record by its client-generated ID: **no duplicate incident and no
    duplicate receipt event**.
  - *Photo upload fails* — the essential report is received; the optional photograph stays on the device
    and can be retried separately (or discarded) without blocking the report.

Each submission has a unique client-generated ID (`sub_…`). Drafts (autosaved while typing) and pending
reports survive refreshes and stay linked to the persona that created them when you switch roles.

**What is real vs simulated:** storage in IndexedDB is real local persistence. Delivery to the “demo
system” is simulated — the demo system is a second IndexedDB database in the same browser.

### Offline loading (PWA)

The app has a web manifest and, in production builds only, a service worker (`public/sw.js`):

- Hashed build assets are cached after first use.
- Navigations to a short allowlist of public/resident screens (`/`, `/report`, `/my-reports`,
  `/advisories`, `/centers`, `/prepare`, `/map`, `/demo`) are network-first with a fallback to the copy
  from the last visit. These HTML shells contain no personal data (reports are in IndexedDB).
- Staff screens, map tiles and other origins are **not** cached. Map tiles are never downloaded for
  offline use, in line with the OpenStreetMap tile usage policy.
- There is no first-visit offline access, no offline map, and no background delivery guarantee.

## Resetting demo data

Demo controls → **Reset demo data** (or the `/demo` page). After confirmation it deletes all demo
records and this device's pending reports and drafts, then restores the original seed data. Seeding
otherwise happens only once (tracked by a `seed` record in the demo-system database).

Seed data: 10 incidents across Demo Barangays A and B (unverified, an urgent unverified report, a
disputed report, assigned and in-progress incidents, a resolved incident, an assistance-desk entry), 3
fictional evacuation centers (one nearly full, one with outstanding supply needs, one with outdated
information) and 3 sample advisories (one superseded by an update). Timestamps are generated relative
to the moment of seeding. All names are synthetic and contacts are placeholders.

## Workflow rules

Implemented in `src/lib/domain/workflow.ts` and covered by tests.

- Four separate dimensions:
  - **Delivery** — draft, saved on device, sending, received in demo system, failed.
  - **Verification** — unverified, verified, disputed.
  - **Response** — new, acknowledged, assigned, in progress, resolved.
  - **Priority** — unassessed, routine, urgent.
- A report can be urgent while unverified; verification is never required before assessing urgency or
  coordinating assistance.
- Receiving a report never acknowledges, assigns or resolves it.
- Assignment requires selecting a responder and (prototype assumption) prior acknowledgment.
  Reassignment ends the previous assignment.
- Only the actively assigned responder records progress; resolution always requires a note.
  Staff in scope may also close a case (for example a duplicate) with a note.
- Every change appends events (actor, timestamp, action, note, visibility) to an append-only timeline.
  Resident-visible and internal events are separated; residents see role labels, not staff names.
- Advisories are never edited after publishing. A correction is a new advisory linked to, and
  superseding, the original, with a required “what changed” summary.
- Public views include only **verified** incidents, generalized to a ~1 km grid cell, with no names,
  contacts, descriptions, landmarks, photos, reference numbers or notes.

## Architecture

```
src/
  app/                    Next.js App Router routes (thin server components)
  components/
    ui/                   shadcn/ui components (new-york style, written from the registry sources)
    layout/               App shell, navigation, demo controls, connection status
    providers/            DemoProvider (persona, network simulation, data layer), service worker
    common/               Status badges, timestamps, states, fields, role gate
    report/ incidents/ ops/ responder/ advisories/ centers/ map/ home/ demo/   Feature screens
  hooks/                  useLiveQuery (re-reads on change), useNow
  lib/
    domain/               Typed models and pure business rules (no storage, no React)
    data/                 Backend contract, MockBackend (IndexedDB), DeviceStore outbox, change bus
    fixtures/             Personas, seed data, fictional geography
    time.ts               UTC storage, Asia/Manila display formatting
tests/                    Vitest tests (fake-indexeddb)
e2e/                      Playwright browser walkthroughs
public/sw.js              Service worker; public/offline.html fallback
```

**Separation of concerns.** Components never touch IndexedDB directly. They use the
`AlertayoBackend` interface (`src/lib/data/backend.ts`) and the `DeviceStore` outbox. Business rules
live in `src/lib/domain` as pure functions that both the UI (to show available actions) and the backend
(to enforce them) call.

**Two IndexedDB databases** make the server/device boundary explicit:

- `alertayo-demo-system` — stands in for the future server database; only `MockBackend` uses it.
- `alertayo-device` — real on-device storage: outbox, pending photos, drafts. The backend never reads
  it, so unsent reports can never appear in operations views.

**Adding Supabase later** (no interface rewrite needed): implement `AlertayoBackend` with a Supabase
client — tables mirroring `src/lib/domain/types.ts`, Supabase Auth replacing the `actor` persona
argument, Storage for photographs, Realtime channels replacing `src/lib/data/change-bus.ts`, an
idempotent insert keyed on `client_submission_id` (unique constraint), and row-level security policies
equivalent to `permissions.ts`. Swap the instance in `src/lib/data/runtime.ts`. The client-side
`DeviceStore` outbox stays as is.

**Timestamps** are stored as UTC ISO strings and displayed in Asia/Manila time (`PHT`) with a
relative hint. Every operational record shows “Last updated”; centers and advisories older than a
threshold are flagged “May be outdated”.

**Design.** Light background, dark navy text, a blue/white/yellow/orange/red palette; every status uses
colour **plus** an icon **plus** text. Mobile-first with a bottom navigation for residents, public
visitors and responders, and a sidebar for barangay/city personnel on desktop. Touch targets are at
least 44 px, focus states are visible, forms use explicit labels, hints and linked error messages, and
reduced-motion preferences are respected.

**Next.js 16 notes.** The project uses Cache Components and Partial Prefetching (scaffold defaults).
Components that read `usePathname`/`useParams` are wrapped in `<Suspense>`. Because Cache Components
keeps recently visited routes mounted but hidden (React `<Activity>`), data hooks re-read on
visibility and on change events.

## Testing

Results from the most recent run in this environment:

| Check | Command | Result |
| --- | --- | --- |
| Type check | `npm run typecheck` | Passed |
| Lint | `npm run lint` | Passed (0 warnings) |
| Unit/integration tests | `npm test` | 30 tests passed (4 files) |
| Production build | `npm run build` | Succeeded |
| Browser walkthrough: core workflow | `node e2e/workflow.mjs <url>` | Passed (production build) |
| Browser checks: offline, duplicates, jurisdiction, public privacy, SW offline reload | `node e2e/offline-and-privacy.mjs <url>` | Passed (production build) |

Unit tests (`tests/`) cover: submission validation, duplicate prevention (same ID, concurrent
deliveries, lost confirmation with repeated retries), permission and jurisdiction filtering, status
transitions, and offline queue behavior (invisible until delivered, persistence across reloads, owner
preserved, photo failure not blocking the report), plus advisory wording preservation and public-view
privacy.

The e2e scripts need Playwright with a Chromium browser. They are not installed as project
dependencies; with Playwright available globally, run for example
`NODE_PATH=$(npm root -g) node e2e/workflow.mjs http://localhost:3000`. Run them against a fresh
or reset dataset; the offline script resets demo data itself.

Not tested: real devices, screen readers (structure and labels were reviewed, but no assistive
technology session was run), browsers other than Chromium, and actual network loss beyond the
browser's offline emulation.

## Assumptions

- Barangay personnel may acknowledge, verify, prioritise and assign within their own barangay; city
  personnel can do so everywhere. Only city personnel manage advisories and center information.
- Acknowledgment is required before assignment, to keep “someone saw it” distinct from “help assigned”.
- Verification and acknowledgment are shown to the resident; priority and internal notes are not.
- Resolution notes are shared with the resident; responders choose whether each progress note is shared.
- After a case is resolved it leaves the responder's assignment list.
- Public maps show only verified incidents, generalized to ~1 km.
- Pending reports on a shared device are sent under the persona that created them.

## Known limitations

- Single browser only. No server, no cross-device sync, no real notifications, SMS or dispatch.
- The role switcher is not authentication; any browser user can act as any persona.
- No live weather feeds, forecasts, or official warnings. Advisory content is sample text.
- Locations, facilities and hazard areas are fictional; hazard shapes are illustrative only. No
  evacuation routes are shown.
- Map tiles require internet; there is no offline map.
- Photos are stored as data URLs in IndexedDB (5 MB limit, no compression or EXIF stripping).
- Offline loading only works for screens previously opened in a production build; there is no
  background sync.
- Pending reports created by different personas on the same browser are all sent when connectivity
  returns (by design for the demo).
- Filters on the inbox are not kept in the URL.

## Before any real deployment

This prototype must not be used for real emergencies. At minimum, a real deployment needs:

1. **Validation with stakeholders** — the City (e.g. its disaster risk reduction office), barangays and
   responders must confirm workflows, roles, wording, categories and escalation rules.
2. **Real authentication and authorization** — verified accounts, staff provisioning by administrators,
   server-enforced permissions (e.g. PostgreSQL row-level security), audit logs, session management.
3. **A real backend** — a database with backups, an idempotent submission API, storage for photos,
   realtime updates, monitoring and on-call support.
4. **Privacy and legal compliance** — compliance with the Data Privacy Act of 2012 (RA 10173): privacy
   notice, consent, data minimisation, retention and deletion policies, access controls, breach
   procedures, and a privacy impact assessment. Photo EXIF/location stripping and moderation.
5. **Official warning integration** — advisories only from authorized sources, with sign-off workflows;
   never auto-generated content.
6. **Validated geospatial data** — official facility lists, hazard maps from authorized agencies, a map
   tile provider with appropriate licensing and capacity (the public OSM tile service is not for
   production apps at scale).
7. **Reliability for emergencies** — load testing, degraded-mode plans, SMS/hotline alternatives for
   people without data or smartphones, and clear statements about what the app does and does not
   guarantee.
8. **Accessibility and language** — testing with assistive technologies and users, Filipino/Tagalog
   translations, low-literacy and low-bandwidth considerations.
9. **Security review** — threat modelling, penetration testing, abuse and spam protection for reports.

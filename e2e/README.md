# End-to-end tests

Playwright tests that drive ALERTAYO the way people use it, in two browser setups:

| Project   | Device                          | Navigation checked                  |
| --------- | ------------------------------- | ----------------------------------- |
| `desktop` | Desktop Chrome, 1366×900        | Top bar (residents), sidebar (staff) |
| `mobile`  | Pixel 7 (touch, mobile browser) | Bottom bar                          |

## Running

Docker must be running.

```bash
npx playwright install chromium   # once per machine
npm run e2e:stack                 # start the local Supabase stack (applies supabase/migrations)
npm run e2e                       # everything, desktop and mobile
```

Other commands:

```bash
npm run e2e:desktop       # desktop only
npm run e2e:mobile        # phone only
npm run e2e:ui            # Playwright's UI mode: pick tests, watch them run, time-travel through steps
npm run e2e:report        # open the HTML report of the last run
npm run e2e:stack:stop    # stop the local Supabase stack
npx playwright test e2e/resident.spec.ts --project=mobile --headed   # one file, visible browser
```

## How it works

- **Local backend only.** `playwright.config.ts` reads the URL and keys from `supabase status` and refuses to
  run if they point anywhere but `127.0.0.1`/`localhost`. Your hosted Supabase project is never touched.
- **Production build.** The app is built into `.next-e2e` and served on port 3100, so it doesn't clash with
  `npm run dev` on port 3000. The service worker only runs in production builds, so the offline test needs this.
  If a server is already running on 3100, it is reused; stop it after changing app code.
- **Known data.** Before each run, `global-setup.ts` creates the test accounts in `support/accounts.ts`
  (only in the local database) and runs `supabase/seed.sql`, so every run starts from the same centers,
  advisories and reports.
- **Signed-in sessions.** `auth.setup.ts` signs in through the real form once per account and saves the
  session to `e2e/.auth/` (ignored by git); the specs reuse it.
- Every test fails if the page throws an uncaught error.

## What is covered

- `public.spec.ts`: sign-in redirects, a wrong password, sign-up and privacy pages.
- `resident.spec.ts`:
  - Home: greeting, preparedness guides and the go-bag checklist kept on the phone, hotlines.
  - Advisories list and detail.
  - Evacuation centers: order, status line, supplies and needs.
  - Map.
  - My reports and report detail.
  - Report form validation.
  - My account.
  - Blocked from staff pages.
- `staff.spec.ts`:
  - City operations: dashboard, staff accounts, advisories, centers, navigation placement, and every page
    title starting at the same left edge.
  - A barangay updating its center's occupancy.
  - The response team's assignments.
- `workflow.spec.ts`:
  - The full incident workflow: a resident reports with a photo, saves a report offline that is then sent
    automatically, city operations acknowledges, verifies and assigns, the response team records progress
    and completes it, and the resident sees the outcome without the team's name.
  - The installed app opening the report form with no connection.

Each check also confirms the page never scrolls sideways at that viewport.

## When a test fails

The failure output lists a screenshot and a trace. Open the trace to step through the run:

```bash
npx playwright show-trace test-results/<test-folder>/trace.zip
```

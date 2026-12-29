# Climb Training Web

React front end for the [Climb Training API](../climb-training). Today it covers:

- signing in;
- the athlete's week calendar (move, skip and log sessions);
- building plans: phases, weeks, sessions and per-set prescriptions;
- session details with compliance;
- logging what actually happened;
- a coach's client list, coaching invites (send, accept, decline, revoke, redeem a code);
- notifications, with an unread count in the header (refreshed every minute).
- gyms (find or add, with duplicate checks; equipment and history per gym), your own equipment, and injuries with consent and per-coach visibility; coaches get a client page showing what's shared with them;
- substitutions: "Find a substitute" on the session log for a planned exercise you can't do (checked against your kit, gym and injuries), and "Alternatives" on planned sessions;
- maxes: record performance tests; prescriptions in % of max or % of body weight show the kilograms they resolve to, and "Log as prescribed" logs those kilograms;
- climbing: log attempts on a session (new climbs inline, "Another go" for the next try), a climbs and projects list, and a profile page where you choose which grade systems to show grades in.

### Building a plan

**My plans → New plan** (or **Clients → Plans → New plan for …** as a coach). Then:

- add phases (reorder with ↑/↓) and weeks; a new week defaults to the day after the plan's last week;
- add sessions to any week that isn't over;
- open a session to prescribe exercises: pick one, set the number of sets and one dose, then vary individual sets (pyramids, drop sets) and save.

Only the athlete and the plan's creator see structure controls. Other coaches can add sessions, and see each other's sessions as busy blocks. A session's author edits it until it is past or logged; the athlete can cancel it.

### Logging a session

Press **Log** on a schedule card (today or earlier) to record the session and link it in one go, or use **My log → Log a session** for unplanned training. On the session's log page:

- accept suggested planned sessions;
- press **Log as prescribed** to copy a prescription's sets, then correct what was different;
- add unplanned exercises, or substitutes via "Counts for".

Sets save per exercise. The planned session shows *Completed* once every prescribed set is logged, otherwise *Partial*, and coaches see a set-by-set comparison on the session page.

## Stack

React 19 · TypeScript · Vite · React Router · TanStack Query · openapi-fetch (types generated from the API's OpenAPI document) · Vitest + Testing Library

Node 20.19 or newer. If `npm install` fails with `Cannot read properties of null (reading 'edgesOut')`, your npm is too old (the devcontainer ships npm 9.2); use `npx -y npm@10 install`.

## Running locally

1. Start the API on `http://localhost:8080` (see its README). Set a fixed `JWT_SECRET`, otherwise every API restart signs everyone out.
2. `npm install`
3. `npm run dev`, then open `http://localhost:5173`.

The dev server proxies `/api` to the API, so the browser only ever talks to one origin and no CORS configuration is needed. Serving a production build from a different origin will need CORS set up on the API first.

### Demo data

```bash
npm run seed:demo
```

Creates `sam@demo.local` (athlete), `alex@demo.local` and `jo@demo.local` (coaches), all with password `demo-password-123`, plus a plan from each coach with sessions this week and next. Sign in as Jo and open Sam's schedule to see Alex's sessions as busy blocks.

It marks the demo users' emails verified with `psql` (invites need verified emails), so `psql` must be on the `PATH`. Set `DEMO_DB_URL` if your database isn't `postgresql://climb@localhost:5433/climb_training`. Development only.

## Commands

```bash
npm run dev        # dev server with API proxy
npm test           # unit and component tests
npm run lint       # oxlint
npm run build      # type-check and production build
npm run api:spec   # save the running API's OpenAPI document to openapi.json
npm run api:types  # regenerate src/api/schema.d.ts from openapi.json
```

After changing the API, run `api:spec` then `api:types` and fix whatever the type-checker reports.

## Notes

- Edits send back the `version` they were based on. If someone changed it meanwhile, the API answers `409 stale-version`; the UI shows the message and reloads the latest data.
- CI runs lint, tests and the build on Node 22.

- Every field in the generated types is optional, because springdoc doesn't mark record fields as required. Expect `?.` and `??` around API data.
- The access token lives in memory; the refresh token is kept in `localStorage` so a reload stays signed in. Refresh tokens rotate, so concurrent refreshes share one request (replaying an old token would revoke the session). A production client should keep the refresh token in an httpOnly cookie, which the API doesn't support yet.
- Dates are the athlete's local dates (SPEC §7.1). "Today" uses the athlete's timezone, and date arithmetic is done in UTC so the browser's zone can't shift a day.
- Buttons follow the API's rules (only the athlete skips, nobody moves a locked session), but the API decides; when it refuses, its problem `detail` is shown.

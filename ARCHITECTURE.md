# Current Architecture — Phase 0

Date: 2026-12-01

## Runtime entry point

The supported runnable product is the root-level local Node application:

- `run.bat` changes to the application directory, checks port `5000`, opens the browser, and starts `node local-server.js`.
- `local-server.js` uses Node's built-in `http`, `fs`, `path`, and `url` modules. It has no runtime npm dependency.
- The server serves `local-index.html` and two browser add-ons: `users-addon.js` and `i18n-addon.js`.
- The current UI is a single HTML document with inline CSS and JavaScript. Navigation is client-side state switching, not URL routing.

## Frontend pages

The root UI exposes these client-side pages:

- Dashboard / Overview
- OKRs
- KPIs
- Ownership Matrix
- Users / People & access
- Reports

The root app renders pages by changing a `page` variable and rebuilding the `#app` element. `users-addon.js` extends the Users page with add/edit/delete behavior. `i18n-addon.js` adds the English/Arabic toggle and RTL direction handling.

There is also a separate React/Vite client under `client/`. Its entry point is `client/src/main.tsx`, with styling in `client/src/styles.css`. It is not used by `run.bat` and is not currently connected to the root app's JSON data.

## Persistence and entities

The active runtime persists to `local-data.json`, a JSON document containing:

- `objectives`: lightweight objective records with title, description, owner name, level, status, quarter, progress, and key-result count.
- `kpis`: lightweight KPI records with name, category, target, current value, unit, frequency, and owner name.
- `users`: users with id, name, department, email, position, role, and active flag.

Writes are synchronous whole-file rewrites through `save(db)`. There is no repository/service abstraction, schema migration, locking, transaction handling, or archive/restore model.

The repository also contains a separate Prisma schema and migration under `prisma/`. It models Department, User, Quarter, Objective, KeyResult, KPI, KPIValue, RACI, and Report. That schema is not used by `local-server.js` and requires the separate Express/TypeScript server path plus PostgreSQL.

## Active API

The root server exposes:

- `GET /api/data`
- `GET /api/dashboard`
- `GET /api/health`
- `GET /api/cycles`
- `POST /api/cycles`
- `POST /api/cycles/:id/close`
- `GET /api/okrs`
- `POST /api/okrs`
- `PATCH /api/okrs/:id`
- `POST /api/okrs/:id/key-results`
- `PATCH /api/key-results/:id`
- `POST /api/key-results/:id/observations`
- `GET /api/kpis`
- `POST /api/objectives`
- `DELETE /api/objectives/:id`
- `POST /api/kpis`
- `PATCH /api/kpis/:id`
- `POST /api/kpis/:id/observations`
- `GET /api/check-ins`
- `POST /api/check-ins`
- `PATCH /api/check-ins/:id`
- `POST /api/check-ins/:id/updates`
- `POST /api/check-ins/:id/submit`
- `GET /api/actions`
- `POST /api/actions`
- `PATCH /api/actions/:id`
- `GET /api/reports`
- `GET /api/reports/data`
- `GET /api/reports/export.csv`
- `GET /api/audit`
- `POST /api/okrs/:id/archive`
- `POST /api/okrs/:id/restore`
- `POST /api/kpis/:id/archive`
- `POST /api/kpis/:id/restore`
- `POST /api/cycles/:id/archive`
- `POST /api/cycles/:id/restore`
- `POST /api/actions/:id/archive`
- `POST /api/actions/:id/restore`
- `DELETE /api/kpis/:id`
- `POST /api/users`
- `PUT /api/users/:id`
- `DELETE /api/users/:id`
- `GET /users-addon.js`
- `GET /i18n-addon.js`

Validation is minimal and responses are not yet normalized to the plan's `{ error: { code, message, fields } }` shape.

The separate Express server under `server/src/index.ts` exposes `/api/health`, `/api/dashboard`, `/api/okrs`, `/api/kpis`, `/api/raci`, `/api/users`, and `/api/reports`, but it is not the server started by `run.bat`.

## Authentication and authorization

There is no authentication middleware, session, token, login flow, or server-side authorization. The UI displays a Product Manager persona but this is presentation-only. User roles are stored as ordinary data in the JSON app and as a Prisma enum in the disconnected implementation.

## Localization

Localization is implemented in the root app by `i18n-addon.js`. It stores the selected language in `localStorage`, swaps a finite dictionary of visible text, and sets `document.documentElement.dir` to `rtl` for Arabic. Coverage is incomplete and dynamic values, reports, validation errors, dates, and numbers are not systematically localized.

## Tests, lint, and build

Slice 1 added `tests/local-app.test.js` and the `npm run test:local` script using Node's built-in test runner. The suite starts an isolated server on port 5501 and covers health, seeded data, served UI, user CRUD, and invalid user validation. There is still no lint configuration, type-check for the active runtime, or CI configuration. `package.json` also contains scripts for the disconnected React/Express/Prisma implementation (`build`, `db:generate`, `db:migrate`, `db:seed`).

## Baseline verification

- Opened `http://localhost:5000` successfully in a browser.
- Confirmed seeded dashboard records render.
- Confirmed Arabic mode and RTL layout render.
- Confirmed `GET /api/data` returns the local seeded data.
- No code or data records were changed during discovery.

## Architectural implication

The root Node/JSON runtime is the canonical active runtime. Slice 2 introduced `repository.js` as its persistence boundary and a version 2 backward-compatible migration. The disconnected Prisma/PostgreSQL implementation remains available for future evaluation but is not used by `run.bat`; silently maintaining both as active systems would make data and behavior diverge.

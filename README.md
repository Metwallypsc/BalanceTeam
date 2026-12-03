# BalanceTeam

A local-first workspace for managing team strategy, OKRs, KPIs, check-ins, actions, reports, and access.

## Get started

**Requirements:** Node.js 18 or newer.

On Windows, double-click `run.bat`. Or start the app from a terminal:

```bash
node local-server.js
```

Open [http://localhost:5000](http://localhost:5000). The server creates `local-data.json` with sample records on first launch and stores workspace changes there. This file is intentionally ignored by Git so local workspace data is not published.

## Tests

Run the API and application regression tests with Node's built-in test runner:

```bash
npm run test:local
```

## Project layout

- `local-server.js`, `local-index.html` — active Node.js server and browser UI
- `repository.js` — local JSON persistence and data migration
- `*-addon.js`, `*.css` — application features and UI enhancements
- `tests/` — regression tests
- `ARCHITECTURE.md`, `IMPLEMENTATION_STATUS.md`, `DECISIONS.md` — implementation notes
- `client/`, `server/`, `prisma/` — separate React/Express/PostgreSQL implementation; not started by `run.bat`

## Local configuration

The active app uses Node.js built-ins and does not require a database or install step. The optional PostgreSQL implementation uses `.env.example` as a starting point for local configuration; never commit `.env` files or real workspace data.

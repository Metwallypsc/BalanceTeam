# Decisions

## D-0001 — Phase 0 canonical-runtime finding

Status: Proposed

`run.bat` currently runs the root Node/JSON application, not the React/Vite/Prisma implementation. The next phase must choose a canonical persistence/runtime path before adding planning-cycle data. Until that decision is approved, no database migration or destructive rewrite should be made.

## D-0002 — Preserve existing local data

Status: Accepted

Existing `local-data.json` records must remain readable. Any future schema expansion should use a versioned, backward-compatible migration or repository adapter. The current implementation has no migration mechanism, so introducing one is a prerequisite for Phase 1.

## D-0003 — Separate position from system role

Status: Accepted

The current Users UI stores both concepts inconsistently. Future user records must preserve `position` as a display/job title and add a separate `system_role` used for authorization. Existing `role` values should be mapped explicitly during migration rather than silently reinterpreted.

## D-0004 — Archive business records

Status: Proposed

The current delete endpoints permanently remove records. For objectives, KPIs, cycles, check-ins, actions, and RACI records, the planned default is archive/restore with audit history. Permanent deletion should be limited to an authorized administrative operation after the permission model exists.

## D-0005 — No third-party integrations in MVP

Status: Accepted

The implementation will stay local-first and will not add Jira, GitHub, Azure DevOps, SSO, or external reporting integrations before the core operating loop is stable.

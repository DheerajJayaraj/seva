# SEVA — CHANGELOG

> All notable changes, audits, defects discovered, and architectural decisions are recorded here.

---

## [v0.2.0 — Full Integrated Modular Monolith MVP] — 2026-12-31

### Added — Backend (`backend/`)
- Created isolated Python 3.13 virtualenv (`backend/.venv`) with `fastapi`, `uvicorn`, `sqlalchemy`, `alembic`, `pydantic`, `email-validator`, `argon2-cffi`, `python-dotenv`, `pytest`, `httpx`.
- Implemented modular FastAPI application (`backend/app/`) with SQLAlchemy 2.0 schema (20 normalized tables) and Alembic migration (`3b3dd6cb05af_initial_seva_schema.py`).
- Implemented core security & platform utilities:
  - Argon2id password hashing and SHA-256 hashed opaque session tokens (`HttpOnly; SameSite=Lax` cookie).
  - Server-side RBAC dependency chain (`get_current_user`, `require_admin`, `require_business_owner`, `get_blueprint_for_view`, `get_blueprint_for_role`).
  - Private blueprint 404 isolation to avoid leaking existence/metadata.
  - Append-only `audit_logs` and in-app `notifications` service.
- Implemented 11 API routers: `auth`, `dashboard`, `businesses`, `blueprints`, `collaboration`, `matching`, `opportunities`, `notifications`, `reputation`, `ecosystems`, `marketplace`.
- Added idempotent demo seeder (`backend/app/seed.py`) using RFC-compliant `@seva.org` demo accounts (4 users, 11 categories, 5 rural businesses, 2 published blueprints, 3 opportunities, 1 macro ecosystem).
- Added integration test suite (`backend/tests/test_seva_api.py` + `pytest.ini`).

### Added / Refactored — Frontend (`frontend/`)
- Configured same-origin `/api/:path*` proxy rewrite in `frontend/next.config.ts`.
- Switched `DM Sans` and `Manrope` fonts to `next/font/google` in `frontend/src/app/layout.tsx` and removed external CSS `@import`.
- Added `frontend/src/lib/types.ts`, `frontend/src/lib/api.ts`, `AppProviders.tsx` (React Query + AuthContext), and reusable `AppShell.tsx` (forest-green sidebar, search bar, live notifications bell).
- Modularized `frontend/src/components/builder/BlueprintBuilder.tsx` fixing all 3 ESLint errors and 16 warnings, wiring `exportDraft`, adding typed/labeled edges, required capability field, validation check, auto-layout, immutable Version History modal, Publish/Visibility modal, Compatibility Insights modal, and responsive tablet/mobile Inspector drawer.
- Extended `frontend/src/app/globals.css` with missing participation/select styles and shared SEVA design system classes.
- Added 16 new routes alongside `/` and `/frameworks/new`: `/login`, `/register`, `/onboarding`, `/profile`, `/settings`, `/businesses`, `/businesses/new`, `/businesses/[id]`, `/frameworks`, `/frameworks/[id]`, `/explore`, `/opportunities`, `/opportunities/[id]`, `/participants`, `/ecosystems`, `/marketplace`.

### Fixed
- Fixed Pydantic `EmailStr` rejection of `.local` domain by migrating demo/test emails to `@seva.org` / `@example.com`.
- Fixed Windows SQLite teardown lock in `pytest` fixture via `engine.dispose()`.
- Fixed missing `sys.path` and logger `qualname` entries in Alembic config (`env.py`, `alembic.ini`).
- Fixed all 3 ESLint errors (`react-hooks/set-state-in-effect`, `react-hooks/refs`) and 16 unused-variable warnings in the Blueprint Builder.

---

## [Audit Baseline] — 2026-12-31
- Completed Phase 0 repository audit and created the 7 master project documentation files.
- Verified initial `tsc --noEmit` (pass) and `npm run lint` (3 errors, 16 warnings).
- Preserved pre-existing uncommitted `page.tsx` edits, `home2.png`, and legacy `.backup-*` files.

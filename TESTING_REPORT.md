# SEVA — TESTING REPORT

> **Last updated:** 2026-12-31  
> **Scope:** Automated backend integration tests, frontend static checks, production build, and live API smoke test.

---

## 1. Automated & Static Verification Results (2026-12-31)

| Check | Command | Exit Code | Result | Details |
| --- | --- | --- | --- | --- |
| Backend integration suite | `backend\.venv\Scripts\pytest.exe -v` | `0` | **PASS (4/4)** | Tested health/categories, auth/session/onboarding/logout, private blueprint isolation + explicit invite accept + RBAC + immutable Git-style versioning, compatibility matching explanations, reputation anti-abuse (self-rating & fake-feedback 403), marketplace, and ecosystems. |
| Alembic migration generation | `alembic revision --autogenerate -m "initial_seva_schema"` | `0` | **PASS** | Generated `3b3dd6cb05af_initial_seva_schema.py` covering all 20 tables and indexes. |
| Alembic clean upgrade | `alembic upgrade head` (temp SQLite DB) | `0` | **PASS** | Cleanly applied schema from empty database. |
| Live FastAPI smoke test | `uvicorn app.main:app` + HTTP/WebSession calls | `0` | **PASS** | `health: ok`, public dashboard (`businesses=5`, `open_opportunities=3`, `published_proposals=2`), login (`demo@seva.org` -> `Dheeraj Jayaraj`), authenticated dashboard (`my_frameworks=1`, `published_proposals=1`). |
| Frontend TypeScript check | `npx tsc --noEmit` | `0` | **PASS** | Zero errors across all routes and components. |
| Frontend ESLint | `npm run lint` | `0` | **PASS** | **0 errors, 0 warnings** (improved from 3 errors, 16 warnings). |
| Next.js production build | `npm run build` | `0` | **PASS (18/18 routes)** | Compiled in 658ms (retry), TypeScript passed in 2.7s, generated 18/18 routes in 830ms. Initial run showed Next.js `16.4.4` security upgrade nudge. |

---

## 2. Notable Defect Caught & Resolved During Testing
- **RFC Email validation:** `pydantic`'s `EmailStr` rejected `.local` (`alice@test.local`, `demo@seva.local`). Switched seeded accounts to `@seva.org` and tests to `@example.com`.
- **Windows SQLite test teardown:** Disposed SQLAlchemy `engine` before deleting temp test DB.
- **Alembic config:** Added `sys.path` in `alembic/env.py` and `qualname` entries in `alembic.ini`.

---

## 3. Known Remaining Items (Phase 12 Production Hardening)
- **Next.js security advisory:** `next@16.4.4` flagged by Next.js build advisory; recommend running `next upgrade --agent=security` (user approval requested).
- **Playwright E2E tests:** Not yet added; browser-level visual & interaction testing remains recommended.
- **PostgreSQL verification:** Schema uses SQLAlchemy 2.x portable types, but has only been executed against SQLite locally (`psql`/Docker not installed on this machine).
- **Starlette deprecation warning:** `TestClient` emits a minor `httpx` vs `httpx2` warning (non-blocking).
- **Production controls:** Add rate limiting, HTTPS-only `SEVA_COOKIE_SECURE=true`, strong `SEVA_SECRET_KEY`, and CSRF protection if deployed cross-origin.

---

## 4. Quick Local Run Instructions

### Backend (Terminal 1)
```powershell
cd C:\Users\jayar\Downloads\seva\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### Frontend (Terminal 2)
```powershell
cd C:\Users\jayar\Downloads\seva\frontend
npm run dev
```

Open `http://localhost:3000`. Sign in with:
- **Owner / Admin:** `demo@seva.org` / `SevaDemo!2026`
- **Tailoring Collective:** `lakshmi@seva.org` / `SevaDemo!2026`
- **Packaging & Transport:** `ravi@seva.org` / `SevaDemo!2026`
- **Agriculture Cooperative:** `meena@seva.org` / `SevaDemo!2026`

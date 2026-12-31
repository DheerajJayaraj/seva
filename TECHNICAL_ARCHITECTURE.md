# SEVA — TECHNICAL ARCHITECTURE

> **Last updated:** 2026-12-31  
> **Mode:** Documents both **Current State (Verified)** and **Target Architecture (Planned)**.

---

## 1. Current Repository Structure

```text
C:\Users\jayar\Downloads\seva\
├── .freebuff/
│   └── project-id                 # Tooling metadata (37 bytes)
├── .git/                          # Git repo (1 commit: 03fcbf3d)
├── .gitignore
├── backend/                       # EMPTY — no backend code yet
├── docs/
│   ├── api/                       # EMPTY
│   ├── architecture/              # EMPTY
│   └── database/                  # EMPTY
└── frontend/
    ├── AGENTS.md                  # Next.js 16 agent rules notice
    ├── eslint.config.mjs          # ESLint 9 flat config (next/core-web-vitals + ts)
    ├── home2.png                  # Untracked screenshot of current dashboard UI
    ├── next.config.ts             # Next.js 16 config (cacheComponents, partialPrefetching, turbopack css)
    ├── package.json
    ├── package-lock.json
    ├── README.md                  # Default create-next-app boilerplate
    ├── tsconfig.json              # Strict TypeScript, path alias @/* -> ./src/*
    ├── public/                    # Default Next.js starter SVGs
    └── src/
        └── app/
            ├── favicon.ico
            ├── globals.css        # 1,567 lines (Tailwind v4 import + custom CSS)
            ├── layout.tsx         # Metadata: "Seva | Modular Entrepreneurial Ecosystem"
            ├── page.tsx           # 389 lines — Dashboard (hardcoded data; uncommitted nav edits)
            └── frameworks/
                └── new/
                    ├── page.tsx                                           # 827 lines — React Flow builder
                    ├── page.tsx.backup-before-business-participation      # 809 lines — legacy backup
                    └── page.tsx.backup-before-participant-management      # 689 lines — legacy backup
```

---

## 2. Current Technology Stack

### Frontend (`frontend/package.json`)
| Package | Version | Status in Codebase |
| --- | --- | --- |
| `next` | `16.4.4` | Active (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`) |
| `react` / `react-dom` | `19.3.0` | Active (all pages currently `"use client"`) |
| `typescript` | `^5` | Active (`strict: true`, `tsc --noEmit` exits 0) |
| `@xyflow/react` | `^12.12.1` | Active in `/frameworks/new/page.tsx` |
| `lucide-react` | `^1.66.0` | Active in `/` and `/frameworks/new` |
| `tailwindcss` / `@tailwindcss/turbopack` | `^4` | Imported in `globals.css`, minimal utility usage |
| `eslint` / `eslint-config-next` | `^9` / `16.4.4` | Active (`npm run lint` currently fails: 3 errors, 16 warnings) |
| `@tanstack/react-query` | `^5.105.2` | **Installed, unused** (ready for API data fetching) |
| `zustand` | `^5.0.16` | **Installed, unused** (ready for builder/UI state) |
| `react-hook-form` | `^7.91.0` | **Installed, unused** (ready for auth/business/opportunity forms) |
| `zod` | `^4.6.7` | **Installed, unused** (ready for client-side schema validation) |
| `@hookform/resolvers` | `^7.0.1` | **Installed, unused** (pairs with RHF + Zod) |

### Backend & Database
- **Not implemented.** `backend/` is empty.
- Local toolchain detected:
  - Node.js `v24.19.0`, npm `11.6.0`
  - Python `3.13.0` (`sqlite3` stdlib available; `pip` available; `fastapi`, `uvicorn`, `sqlalchemy`, `pydantic`, `alembic`, `psycopg` not yet installed)
  - Git `2.49.0.windows.1`
  - `psql`, `sqlite3` CLI, and `docker` are **not installed** on this machine.

---

## 3. Current Data Flow & Security Posture

```text
User Browser
  ├── Route: /                   ──► Hardcoded constants (navigation, proposals, stats)
  └── Route: /frameworks/new     ──► React state + historyRef (in-memory)
                                      └──► localStorage["seva-framework-draft"] (single JSON blob)
```

- **Backend communication:** None.
- **Authentication:** None. Identity is hardcoded (`DJ`, `Workspace Owner`).
- **Authorization:** None.
- **Data protection:** `localStorage` is plaintext, single-browser, single-draft, with no ownership or access control.
- **Input validation:** Only a single `.trim()` check on `participantEmail` before setting local `"invited"` status.

---

## 4. Known Technical Debt & Architectural Weaknesses

| ID | Area | Issue | Severity |
| --- | --- | --- | --- |
| TD-01 | Backend / DB | Entire backend, relational database, API, and auth layer are missing. | **Critical** |
| TD-02 | Security | No authentication, server-side RBAC, ownership checks, or audit logs. | **Critical** |
| TD-03 | Builder (`page.tsx`) | Monolithic 827-line client component mixing node UI, canvas, history, forms, and persistence. | High |
| TD-04 | ESLint / React 19 | 3 lint errors (`set-state-in-effect` line 495; `refs` read in render lines 529, 539) + 16 unused-var warnings. | High |
| TD-05 | Dead code | `exportDraft` (lines 474–487) is implemented but not wired to any UI button. | Low |
| TD-06 | History state | `loadDraft` & initial `localStorage` restore pollute undo stack; `onNodeDragStop` reads `edges`/`frameworkName` from closure. | Medium |
| TD-07 | Responsive CSS | `.properties-panel` has `display: none` at `max-width: 1000px`, blocking node editing/deletion on tablet & mobile. | High |
| TD-08 | Missing CSS | `.participant-settings`, `.property-section-heading`, `.individual-participant-status`, and `.property-form select` have no CSS rules in `globals.css`. | Medium |
| TD-09 | CSS layering | `globals.css` (1,567 lines) mixes `@import "tailwindcss";` with unlayered global resets (`*`, `body`, `button`), duplicate `.properties-panel` blocks, and `!important` overrides. | Medium |
| TD-10 | Fonts / Offline | External Google Fonts `@import url(...)` in `globals.css` instead of `next/font/google` (fragile offline/local-first). | Low |
| TD-11 | Backup files | Two `.backup-*` files committed inside `frontend/src/app/frameworks/new/`. | Low |
| TD-12 | Next.js 16 flags | `cacheComponents: true` and `partialPrefetching: true` enabled in `next.config.ts`; must verify compatibility when adding dynamic authenticated routes (`next/dist/docs/`). | Medium |
| TD-13 | Docs / Git | `frontend/README.md` is default boilerplate; `frontend/src/app/page.tsx` has uncommitted edits; `frontend/home2.png` is untracked; CRLF/LF warnings on Windows. | Low |
| TD-14 | Testing | Zero unit, integration, API, or E2E tests. | High |
| TD-15 | Hardcoded mock data | Dashboard displays static numbers (`02`, `01`, `09`, `03`) and 2 static proposals. | Medium |
| TD-16 | Edge data model | Edges only store `{ id, source, target, animated, style }` — no relationship type, label, or validation. | Medium |

---

## 5. Target Architecture (Modular Monolith)

```text
┌────────────────────────────────────────────────────────────────┐
│ Frontend: Next.js 16 + React 19 + TypeScript (frontend/)       │
│  ├── App Router pages (Server + Client components)             │
│  ├── Feature modules (auth, onboarding, businesses,            │
│  │   frameworks/builder, opportunities, collaboration, etc.)   │
│  ├── React Flow modular canvas (nodes, edges, panels, layout)  │
│  ├── TanStack Query (API cache) + Zustand (builder UI state)   │
│  └── React Hook Form + Zod (client validation)                 │
└───────────────────────────┬────────────────────────────────────┘
                            │ REST JSON (HttpOnly session cookie + CORS)
┌───────────────────────────▼────────────────────────────────────┐
│ Backend: FastAPI Modular Monolith (backend/)                   │
│  ├── app/core/          (config, db, security, errors, audit)  │
│  ├── app/modules/                                              │
│  │   ├── auth/          (users, sessions, password hashing)    │
│  │   ├── businesses/    (profiles, categories, caps/reqs)      │
│  │   ├── onboarding/    (status, progressive preferences)      │
│  │   ├── networking/    (directory, search, connections)       │
│  │   ├── blueprints/    (CRUD, nodes, edges, validation)       │
│  │   ├── governance/    (ownership, visibility, versions)      │
│  │   ├── collaboration/ (invites, applications, members, RBAC) │
│  │   ├── matching/      (rule-based explainable engine)        │
│  │   ├── opportunities/ (board, applications, lifecycle)       │
│  │   ├── notifications/ (in-app notifications & activity)      │
│  │   ├── reputation/    (verification, signals, feedback)      │
│  │   └── ecosystems/    (inter-blueprint links, chain graphs)  │
│  └── tests/             (pytest integration & RBAC tests)      │
└───────────────────────────┬────────────────────────────────────┘
                            │ SQLAlchemy 2.x + Alembic Migrations
┌───────────────────────────▼────────────────────────────────────┐
│ Database                                                       │
│  ├── Local Dev: SQLite (zero external setup, file-backed)      │
│  └── Production Target: PostgreSQL (+ PostGIS if geo queries)  │
└────────────────────────────────────────────────────────────────┘
```

### Why This Stack Fits SEVA
- **Zero-cost local-first:** Python 3.13 + FastAPI + SQLAlchemy + Alembic + SQLite runs completely locally without Docker or paid services.
- **Clean PostgreSQL migration path:** SQLAlchemy 2.x + Alembic with UUID/string-safe keys and proper FK constraints transitions cleanly to PostgreSQL in Phase 12.
- **Preserves existing frontend:** Keeps Next.js 16, React 19, `@xyflow/react`, and makes use of already-installed `@tanstack/react-query`, `zustand`, `react-hook-form`, `zod`, and `@hookform/resolvers`.
- **Modular monolith:** Enforces domain boundaries without microservice overhead.

---

## 6. Target Security & Authorization Architecture

- **Password hashing:** Argon2id (`argon2-cffi`) or bcrypt — never plaintext or fast hashes.
- **Sessions:** Server-stored opaque session tokens in `sessions` table, delivered via `HttpOnly; SameSite=Lax; Secure (prod)` cookie, with explicit expiry & logout revocation.
- **Authorization dependency chain (backend):**
  1. `get_current_user` — validates session cookie; 401 if missing/expired.
  2. `require_business_owner` — checks `business.owner_user_id == user.id` (or authorized rep).
  3. `require_blueprint_role(min_role)` — resolves `owner` > `admin` > `editor` > `collaborator` > `viewer` + visibility (`private`, `invite_only`, `shared_link`, `public_proposal`); returns 404/403 so private blueprint existence/data is never leaked.
- **Ownership separation:** Blueprint ownership (`blueprints.owner_user_id`) is completely independent from business membership (`business_members` / `blueprint_members`).
- **Audit logging:** Every ownership transfer, visibility change, publish event, invitation, application approval/rejection, and role change appends an immutable row to `audit_logs`.

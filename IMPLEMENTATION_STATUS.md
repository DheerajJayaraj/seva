# SEVA — IMPLEMENTATION STATUS

> **Last updated:** 2026-12-31  
> **Overall development stage:** **Full Modular Monolith MVP Implemented (Phases 0–11 functional locally; Phase 12 hardening partially complete)**.

Status legend: `NOT STARTED` · `IN PROGRESS` · `PARTIALLY COMPLETED` · `COMPLETED` · `BLOCKED` · `NEEDS REWORK`

---

## Executive Summary

| Metric | Current Verified State |
| --- | --- |
| Frontend routes implemented | **18 routes** (`/`, `/login`, `/register`, `/onboarding`, `/profile`, `/settings`, `/businesses`, `/businesses/new`, `/businesses/[id]`, `/frameworks`, `/frameworks/new`, `/frameworks/[id]`, `/explore`, `/opportunities`, `/opportunities/[id]`, `/participants`, `/ecosystems`, `/marketplace`) |
| Backend routers / modules | **11 routers** under `backend/app/routers/` (FastAPI modular monolith) |
| Database tables / Alembic migration | **20 relational tables** via Alembic `3b3dd6cb05af_initial_seva_schema.py` (SQLite dev, PostgreSQL-compatible) |
| Backend tests (`pytest`) | **4/4 PASSED** (exit `0`) |
| TypeScript (`npx tsc --noEmit`) | **PASS** (exit `0`) |
| ESLint (`npm run lint`) | **PASS** (exit `0`, 0 errors, 0 warnings) |
| Next.js build (`next build`) | **Compiled & prerendered 18/18 routes cleanly** (Next.js 16.4.4 security upgrade advisory noted) |
| Live FastAPI smoke test | **PASS** (`health`, seeded counts, HttpOnly login, authenticated dashboard) |

---

## Phase-by-Phase Status

| Phase | Status | Summary & Evidence |
| --- | --- | --- |
| **Phase 0** — Audit & Baseline (0.1–0.11) | **COMPLETED** | Full audit completed, 7 master docs created & maintained, ESLint errors fixed (3→0 errors, 16→0 warnings), missing participation CSS added, responsive builder inspector drawer added, `next/font/google` configured. |
| **Phase 1** — Identity & Authentication (1.1–1.7) | **COMPLETED** | Argon2id password hashing, hashed opaque tokens in `sessions` table, HttpOnly `SameSite=Lax` cookie, `/login`, `/register`, `/profile`, `/settings`, password change revokes other sessions, active session listing & revocation, `audit_logs`, verified by `pytest`. |
| **Phase 2** — Business Onboarding (2.1–2.7) | **COMPLETED** | Hybrid `/onboarding` (beginner/experienced + skip + interests), `/businesses/new`, 11 seeded rural/industrial categories + custom category, capabilities & requirements persisted, live Dashboard (`/`) pulling real stats & blueprints. |
| **Phase 3** — Business Networking (3.1–3.5) | **COMPLETED** | `/businesses` directory with search, category & verified-only filters, `/businesses/[id]` profiles, connection request/accept/decline/remove API & UI inside `/participants`. Stage 3.6 baseline recommendations fulfilled via Compatibility Matching. |
| **Phase 4** — Blueprint Builder (4.1–4.9) | **COMPLETED** | Modularized [BlueprintBuilder.tsx](file:///C:/Users/jayar/Downloads/seva/frontend/src/components/builder/BlueprintBuilder.tsx) with 5 custom nodes, typed/labeled edges, validation (`POST /validate` + client check), auto-layout, undo/redo (`canUndo`/`canRedo` state), responsive mobile inspector drawer, JSON export, DB persistence (`/frameworks`, `/frameworks/new`, `/frameworks/[id]`), plus guest local draft fallback. |
| **Phase 5** — Ownership & Publishing (5.1–5.8) | **COMPLETED** | Creator vs owner separation, visibility modes (`private`, `invite_only`, `shared_link`, `public_proposal`), private 404 isolation (no leakage), publish endpoint, server-backed invitations requiring **explicit accept/decline**, public proposal applications + owner approval, immutable Git-style `blueprint_versions` with diffs & restore-as-new-revision. Verified by `pytest`. |
| **Phase 6** — Compatibility & Opportunities (6.1–6.7) | **COMPLETED** | Normalized capabilities/requirements, deterministic transparent rule-based matching engine (`/api/matching/businesses/{id}`, `/api/matching/blueprints/{id}`) with human-readable explanations, `/opportunities` & `/opportunities/[id]` CRUD/apply/shortlist/accept/reject lifecycle. |
| **Phase 7** — Collaboration (7.1–7.6) | **COMPLETED** | Unified `/participants` inbox (invitations, applications, business connections), RBAC matrix (`owner`/`admin`/`editor`/`collaborator`/`viewer`) enforced server-side, member role update & revocation, blueprint audit activity feed, live in-app notifications bell dropdown in `AppShell`. |
| **Phase 8** — Reputation & Trust (8.1–8.6) | **COMPLETED** | Verification request & admin review endpoints, transparent weighted trust score breakdown (completeness, verification, collaborations, opportunities, feedback), **anti-abuse enforced** (self-rating blocked 403, feedback without verified collaboration/accepted opp blocked 403, duplicates blocked 409). Verified by `pytest`. |
| **Phase 9** — Micro-to-Macro Scaling (9.1–9.6) | **COMPLETED** | `/ecosystems` React Flow chain viewer, `ecosystems` & `blueprint_links` tables, target-owner approval required for cross-owner links, private sub-blueprints masked (`Private Blueprint`) to protect ownership/privacy, upstream/downstream/bottleneck insights. |
| **Phase 10** — Marketplace (10.1–10.5) | **COMPLETED** | `/marketplace` B2B Supply & Active Demand discovery tied directly to registered business capabilities/requirements + structured B2B enquiry threads (`/api/marketplace/enquiries`). |
| **Phase 11** — Intelligence (11.1–11.5) | **PARTIALLY COMPLETED** | Local-first explainable blueprint structural insights, missing-resource partner matching per unlinked node, and ecosystem bottleneck insights are live. Advanced historical feedback-weighted ranking remains a future enhancement. |
| **Phase 12** — Production Readiness (12.1–12.11) | **PARTIALLY COMPLETED** | Completed: Alembic initial migration, safe error handler, Argon2id + HttpOnly cookies + RBAC, `pytest` core suite, `tsc`/`eslint`/`next build`. Pending before internet deployment: Next.js security upgrade, Playwright E2E suite, PostgreSQL deployment verification, rate limiting, CSRF double-submit header for cross-origin deploys, reverse proxy TLS config, monitoring/OpenTelemetry. |

---

## Pre-Existing Files Preserved Untouched
- `frontend/src/app/frameworks/new/page.tsx.backup-before-business-participation`
- `frontend/src/app/frameworks/new/page.tsx.backup-before-participant-management`
- `frontend/home2.png`
- No automatic Git commit or push performed.

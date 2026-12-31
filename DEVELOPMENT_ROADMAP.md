# SEVA — DEVELOPMENT ROADMAP

> **Last updated:** 2026-12-31  
> **Note:** Phases reflect the complete target product. See `IMPLEMENTATION_STATUS.md` for actual verified status.

---

## Roadmap Overview & High-Level Dependency Graph

```text
Phase 0 (Audit & Baseline)
  └──► Technical Prep (Lint/CSS/Repo hygiene)
         └──► Phase 1 (Identity & Auth + Backend/DB Foundation)
                ├──► Phase 2 (Onboarding & Business Registration)
                │      ├──► Phase 3 (Business Networking & Discovery)
                │      └──► Phase 6 (Compatibility Matching & Opportunity Board)
                └──► Phase 4 (Blueprint Builder — DB-backed + Enhanced)
                       └──► Phase 5 (Ownership, Publishing, Invitations, Versioning)
                              ├──► Phase 7 (Collaboration & Notifications)
                              │      └──► Phase 8 (Reputation & Trust)
                              ├──► Phase 9 (Micro-to-Macro Ecosystem Scaling)
                              └──► Phase 6 (Blueprint-dependency matching)
Phase 8 + Phase 9 ──► Phase 10 (B2B Marketplace)
Phase 6 + Phase 9 ──► Phase 11 (Local-first Intelligence & Recommendations)
All Phases ──► Phase 12 (Production Readiness)
```

---

## Phase 0 — Foundation & Repository Understanding
- **Stage 0.1:** Inspect repository.
- **Stage 0.2:** Identify frameworks and dependencies.
- **Stage 0.3:** Understand application structure.
- **Stage 0.4:** Identify frontend and backend architecture.
- **Stage 0.5:** Inspect database implementation.
- **Stage 0.6:** Identify existing routes and components.
- **Stage 0.7:** Inspect existing functionality.
- **Stage 0.8:** Identify incomplete or broken features.
- **Stage 0.9:** Document technical debt.
- **Stage 0.10:** Establish the baseline development roadmap.

**Dependencies:** None.

---

## Pre-Phase-1 Recommended Stabilization (Stage 0.11 — Optional Quick Win)
Before layering backend auth and multi-page routing onto the existing frontend:
- Fix the 3 ESLint errors (`react-hooks/set-state-in-effect`, `react-hooks/refs`) and unused variables in `frontend/src/app/frameworks/new/page.tsx`.
- Wire or clean up the unused `exportDraft` helper.
- Add missing CSS for `.participant-settings`, `.property-section-heading`, `.individual-participant-status`, `.property-form select`.
- Make the Properties panel accessible on tablets/mobile (`<= 1000px`).
- Confirm fate of uncommitted edits in `frontend/src/app/page.tsx`, untracked `frontend/home2.png`, and `page.tsx.backup-*` files.

**Dependencies:** Phase 0.

---

## Phase 1 — Identity & Authentication
*Also establishes the modular monolith backend (`backend/`), relational DB, migrations, and test harness.*
- **Stage 1.1:** User data model (plus backend scaffold, SQLite dev / PostgreSQL-ready ORM schema, migrations).
- **Stage 1.2:** Registration (with validation & secure password hashing).
- **Stage 1.3:** Login and logout.
- **Stage 1.4:** Session management (HttpOnly cookies / signed tokens + expiry/revocation).
- **Stage 1.5:** Authentication protection (server-side guards + frontend route protection).
- **Stage 1.6:** User profile (`/profile` view/edit).
- **Stage 1.7:** Account settings (`/settings`, password change, session control).

**Dependencies:** Phase 0 (and recommended Stage 0.11 cleanup).

---

## Phase 2 — Business Onboarding
- **Stage 2.1:** Onboarding experience (hybrid: guided intro for beginners vs fast-track for experienced owners).
- **Stage 2.2:** Skip onboarding (and resume later).
- **Stage 2.3:** Business registration (`/businesses/new`).
- **Stage 2.4:** Business categories (open-ended with seeded rural & industrial examples).
- **Stage 2.5:** Business information (description, location, contact, ownership link, verification status default `unverified`).
- **Stage 2.6:** Capabilities and requirements (structured products, services, capacity, needed resources).
- **Stage 2.7:** Personalised dashboard (replace hardcoded stats & proposals on `/` with real user data + helpful empty states).

**Dependencies:** Phase 1 (users, auth, sessions).

---

## Phase 3 — Business Networking
- **Stage 3.1:** Business directory (`/businesses`).
- **Stage 3.2:** Business profiles (`/businesses/[id]`).
- **Stage 3.3:** Search and filtering (category, location, capability, requirement, verification status).
- **Stage 3.4:** Business discovery (supplier & service-provider views).
- **Stage 3.5:** Connection functionality (request, accept, decline, remove).
- **Stage 3.6:** Business recommendations (baseline category/location/supply-demand suggestions).

**Dependencies:** Phase 2 (registered businesses with categories, capabilities, requirements).

---

## Phase 4 — Blueprint Builder
*Evolves the existing `/frameworks/new` React Flow prototype into a persistent, multi-blueprint system.*
- **Stage 4.1:** React Flow integration (modularize existing 827-line `page.tsx` into reusable components & fix lint/history bugs).
- **Stage 4.2:** Blueprint creation (server-persisted blueprint with unique ID, metadata, owner).
- **Stage 4.3:** Node architecture (typed nodes: business, individual, service, resource, proposed + capability/requirement metadata).
- **Stage 4.4:** Edge and relationship architecture (typed edges: supplies, depends_on, delivers_to, collaborates_with, labels, validation).
- **Stage 4.5:** Node editing (responsive properties drawer/panel + edge editing + validation).
- **Stage 4.6:** Blueprint persistence (REST API + DB storage; list at `/frameworks`; keep JSON export).
- **Stage 4.7:** Blueprint reopening (`/frameworks/[id]` loader + unsaved-change protection + clean undo/redo reset).
- **Stage 4.8:** Blueprint validation (no orphan/invalid references, empty label checks, cycle/self-edge handling, missing-node warnings).
- **Stage 4.9:** Blueprint visual organisation (auto-layout helper, zoom/fit improvements, mobile drawer).

**Dependencies:** Phase 1 (auth + backend/DB) and Phase 2 (optional linking to registered businesses).

---

## Phase 5 — Blueprint Ownership & Publishing
- **Stage 5.1:** Blueprint ownership (creator vs owner; ownership independent of business membership).
- **Stage 5.2:** Visibility controls (`private`, `invite_only`, `shared_link`, `public_proposal`).
- **Stage 5.3:** Publishing (explicit publish action; draft vs published state).
- **Stage 5.4:** Sharing (controlled share rules; strict 403/404 enforcement on private blueprints).
- **Stage 5.5:** Invitations (server-backed invites to registered businesses/users; explicit accept/decline required).
- **Stage 5.6:** Participation applications (apply to open proposal nodes with message & business link).
- **Stage 5.7:** Owner approval (approve/reject/revoke; audit log entries).
- **Stage 5.8:** Version management (immutable Git-style version snapshots, author, message, diff summary, current published pointer).

**Dependencies:** Phase 4 (persisted blueprints), Phase 1 (auth/RBAC), Phase 2 (businesses).

---

## Phase 6 — Compatibility & Opportunities
- **Stage 6.1:** Business capability representation (normalized tags/items + capacity).
- **Stage 6.2:** Business requirement representation (normalized tags/items + urgency/quantity).
- **Stage 6.3:** Compatibility rules (transparent weighted rule set: supply/demand match, category, proximity, capacity, blueprint node needs).
- **Stage 6.4:** Matching engine (local, deterministic, explainable Python service).
- **Stage 6.5:** Opportunity Board (`/opportunities` — create, browse, filter, status lifecycle).
- **Stage 6.6:** Opportunity applications (apply, review, shortlist, accept, close).
- **Stage 6.7:** Matching explanations (human-readable reasons and score breakdown for every recommendation).

**Dependencies:** Phase 2 (capabilities/requirements) and Phase 4/5 (blueprint nodes & dependencies for blueprint-level matching).

---

## Phase 7 — Collaboration
- **Stage 7.1:** Collaboration requests (unified inbox for blueprint & business collaboration).
- **Stage 7.2:** Membership management (active members, node assignments, leave/remove).
- **Stage 7.3:** Collaboration roles (`owner`, `admin`, `editor`, `viewer`, `collaborator`, `invited`, `applicant`).
- **Stage 7.4:** Permission enforcement (server-side RBAC matrix enforced across every mutation and read endpoint).
- **Stage 7.5:** Collaboration activity (chronological audit & activity feed per blueprint).
- **Stage 7.6:** Notifications (in-app notifications table + real bell dropdown replacing static badge).

**Dependencies:** Phase 5 (ownership, invitations, applications, versioning).

---

## Phase 8 — Reputation & Trust
- **Stage 8.1:** Business verification framework (admin/evidence workflow; explicit unverified vs pending vs verified badges).
- **Stage 8.2:** Reputation data model (signals derived from real completed events, never self-declared scores).
- **Stage 8.3:** Collaboration history (immutable record of accepted/completed/cancelled participations).
- **Stage 8.4:** Feedback (post-collaboration/opportunity structured feedback limited to verified participants).
- **Stage 8.5:** Reputation calculation (transparent rule-based formula + profile completeness).
- **Stage 8.6:** Abuse prevention (self-rating blocks, duplicate-review prevention, rate limits, flagging/moderation).

**Dependencies:** Phase 7 (completed collaborations) and Phase 6 (completed opportunities).

---

## Phase 9 — Micro-to-Macro Scaling
- **Stage 9.1:** Inter-blueprint relationships (link blueprints via published interface/output nodes).
- **Stage 9.2:** Business dependency mapping (cross-blueprint supply/demand dependency graph).
- **Stage 9.3:** Multi-business networks (grouped ecosystems preserving per-blueprint ownership & permissions).
- **Stage 9.4:** Production-chain visualisation (read-only aggregated ecosystem canvas in React Flow).
- **Stage 9.5:** Ecosystem-level management (governance, privacy filtering of private sub-blueprints).
- **Stage 9.6:** Scaling insights (bottlenecks, single-point-of-failure nodes, unmet demand across chains).

**Dependencies:** Phase 4, Phase 5 (ownership & published versions), Phase 7 (multi-business permissions).

---

## Phase 10 — Marketplace
- **Stage 10.1:** Product and service discovery (catalog tied to registered businesses).
- **Stage 10.2:** Supplier-demand connections (surface unmet blueprint requirements as demand listings).
- **Stage 10.3:** Commercial opportunities (link marketplace items to opportunities & blueprints).
- **Stage 10.4:** Business enquiries (structured B2B enquiry threads).
- **Stage 10.5:** Marketplace integration (navigation & cross-linking without eclipsing core ecosystem vision).

**Dependencies:** Phase 2, Phase 3, Phase 6, Phase 8.

---

## Phase 11 — Intelligence
- **Stage 11.1:** Recommendation engine (unified local-first ranking pipeline).
- **Stage 11.2:** Compatibility improvements (feedback-weighted rule tuning, regional clustering).
- **Stage 11.3:** Blueprint insights (structural checks, missing roles/links, readiness checklist).
- **Stage 11.4:** Missing-resource suggestions (propose local businesses/opportunities matching unlinked service/resource/proposed nodes).
- **Stage 11.5:** Business growth insights (capacity utilization, potential ecosystem expansion paths).

**Dependencies:** Phase 6, Phase 7, Phase 8, Phase 9.

---

## Phase 12 — Production Readiness
- **Stage 12.1:** Security audit (OWASP review, RBAC tests, secret hygiene, CSRF/CORS, rate limiting).
- **Stage 12.2:** Database integrity (constraints, indexes, PostgreSQL migration verification, backup/restore plan).
- **Stage 12.3:** Automated testing (backend pytest, frontend unit/component + Playwright E2E).
- **Stage 12.4:** Performance optimisation (query profiling, pagination, bundle review, canvas memoization).
- **Stage 12.5:** Responsive design (desktop, tablet, mobile verified across all routes).
- **Stage 12.6:** Accessibility (keyboard navigation, ARIA, contrast, focus management).
- **Stage 12.7:** Error handling (error boundaries, structured API errors, user-friendly recovery states).
- **Stage 12.8:** Deployment preparation (env config, production build, PostgreSQL setup, reverse proxy notes).
- **Stage 12.9:** Monitoring (structured logging, health endpoint, error telemetry hooks).
- **Stage 12.10:** Technical documentation (OpenAPI specs in `docs/api/`, architecture & DB diagrams in `docs/`).
- **Stage 12.11:** Final validation (end-to-end rural entrepreneur demo scenario).

**Dependencies:** All implemented phases.

---

## Recommended Immediate Next Execution Order

1. **Stage 0.11 (Frontend Stabilization — quick, low-risk):** Resolve the 3 ESLint errors, clean unused vars, style missing participation CSS, decide fate of backup files and uncommitted `page.tsx` edits.
2. **Phase 1 (Stages 1.1–1.7):** Scaffold `backend/` (FastAPI + SQLAlchemy + Alembic + SQLite dev / PostgreSQL-ready config + pytest) and implement real User Auth, Sessions, Profile, and Settings.
3. **Phase 2 (Stages 2.1–2.7):** Hybrid onboarding + Business registration + live Dashboard replacing mock data.
4. **Phase 4 (Stages 4.1–4.9):** Modularize React Flow builder and back blueprints with real DB persistence and multi-blueprint routes (`/frameworks`, `/frameworks/[id]`).
5. **Phase 5 (Stages 5.1–5.8):** Ownership, visibility, publishing, real invitations/applications, and Git-style versioning.
6. Proceed sequentially through Phases 3, 6, 7, 8, 9, 10, 11, 12.

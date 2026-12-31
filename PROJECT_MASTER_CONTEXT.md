# SEVA — PROJECT MASTER CONTEXT

> **Last updated:** 2026-12-31  
> **Status:** Audit baseline complete (Phase 0 complete; Phase 1+ pending implementation)  
> **Repository root:** `C:\Users\jayar\Downloads\seva`

---

## 1. Project Identity

| Attribute | Value |
| --- | --- |
| **Project name** | SEVA |
| **Description** | Modular Entrepreneurial Ecosystem and Rural Micro-Business Networking Platform |
| **Brand metadata** | `Seva \| Modular Entrepreneurial Ecosystem` |
| **Tagline in UI** | `SEVA · BUILD TOGETHER` |
| **Primary color** | `#174c38` (forest green) |
| **Secondary color** | `#286b50` (deep green) |
| **Frontend foundation** | Next.js 16.4.4 (App Router), React 19.3.0, TypeScript 5, `@xyflow/react` 12.12.1 |
| **Backend foundation** | Not yet implemented (`backend/` directory is currently empty) |

Do not change the project identity or convert SEVA into a generic social media app, listing directory, e-commerce marketplace, or standalone flowchart editor.

---

## 2. Core Vision & Problem Statement

Many rural micro-businesses operate in isolation despite strong potential to collaborate, share resources, fulfil supply/service gaps, and form larger commercial networks.

SEVA unites two core dimensions into **one integrated platform**:

### A. Entrepreneurial Networking
- Discover businesses, suppliers, manufacturers, and service providers.
- Connect with compatible entrepreneurs.
- Discover commercial opportunities.
- Form business partnerships.
- Establish verified digital business identities.

### B. Modular Business Blueprinting
- Build visual business frameworks using React Flow.
- Connect business, individual, service, resource, and proposed nodes.
- Identify dependencies, requirements, and missing resources.
- Publish proposals and invite real businesses/individuals.
- Enforce ownership, roles, permissions, and explicit acceptance.
- Evolve frameworks iteratively via Git-style version history.
- Link smaller blueprints into larger micro-to-macro ecosystems.

---

## 3. Functional Modules (Master Scope)

| Module | Name | Summary |
| --- | --- | --- |
| **A** | User Identity & Authentication | Registration, login/logout, secure auth, password management, profiles, settings, roles, account ownership. Every business has an identifiable owner or authorized representative. |
| **B** | Business Identity & Registration | Name, category, description, location, services, products, capabilities, capacity, requirements, contact info, ownership, verification status. Open-ended categories (tailoring, agriculture, transport, electronics, manufacturing, plumbing, construction, packaging, supply, distribution, local services, etc.). |
| **C** | Onboarding | Approved hybrid approach: brief guided introduction + personalized dashboard, skippable, supporting both beginners and experienced business owners, progressive data collection. |
| **D** | Business Networking | Directory, search/filter, profile viewing, connections, collaboration discovery, supplier/service-provider discovery, recommendations linked directly to blueprints. |
| **E** | Business Blueprint Builder | React Flow visual editor: create, add/edit/move/organize nodes, typed relationships & dependencies, save/reopen, update, publish, version. Represents real business processes and supply chains. |
| **F** | Blueprint Ownership & Protection | Separate creator, owner, collaborators, invited businesses, applicants, viewers, editors, admins. Private blueprints, controlled sharing, invitations, applications, owner approval, access revocation, edit/publish permissions, audit logs. Ownership independent of business membership. |
| **G** | Blueprint Versioning | Git-style revisions: preserve prior versions (never overwrite), revision history, change summaries, change author, publish revisions, track current published version. |
| **H** | Business Compatibility Matching | Rule-based, transparent, locally executable matching using category, products/services, required resources, capacity, proximity, supply/demand, requirements, and blueprint dependencies. No paid external AI APIs without approval. |
| **I** | Opportunity Board | Publish/discover opportunities (seeking supplier, distributor, transporter, collaborator, capacity). Categories, descriptions, requirements, ownership, applications, status tracking. |
| **J** | Collaboration System | Invitations, applications, approve/reject, membership management, status, RBAC, history. Owner controls participation; invited businesses must explicitly accept. |
| **K** | Digital Reputation | Trust indicators derived from verified business info, successful collaborations, completed opportunities, participation history, reliability feedback, profile completeness. Anti-abuse protections; never display unverified claims as verified. |
| **L** | Micro-to-Macro Business Scaling | Link individual blueprints (farmer → supplier → manufacturer → packaging → transporter → distributor) into larger ecosystems while preserving individual ownership and permissions. |
| **M** | Marketplace & Economic Opportunities | Long-term B2B product/service discovery, supply-demand connections, enquiries, commercial collaboration without turning SEVA into a generic e-commerce site. |
| **N** | Intelligence & Recommendations | Long-term explainable, local-first recommendations: compatibility, missing resources, blueprint improvements, opportunity recommendations, network & scaling insights. |

---

## 4. Architectural, Security & UX Principles

### Architecture
- Preserve existing working Next.js + React Flow frontend (`frontend/`).
- Build a **modular monolith** backend (no premature microservices, no unnecessary Docker unless justified).
- Relational database with strong referential integrity, explicit ownership foreign keys, immutable version snapshots, membership/permission records, and audit logs.
- Local-first development: no paid external APIs or unnecessary third-party services.

### Security (Built-in, Not Cosmetic)
- Secure password hashing (e.g., Argon2id / bcrypt via established library) and HttpOnly session/token management.
- **Server-side authorization on every protected operation** — never rely on frontend-only hidden buttons.
- Strict owner/role verification on blueprints, invitations, applications, businesses, and versions.
- Zero leakage of private blueprint contents to unauthorized users.
- Input validation (both client and server), safe error handling, database constraints, and audit logs for ownership/permission mutations.

### Design & UX
- Brand palette: `#174c38` (primary), `#286b50` (secondary), `#e8f1eb` (soft green), `#f7f8f5` (background), `#202923` (text), `#758078` (muted), `#e7ebe6` (border).
- Typography: `Manrope` (headings/brand) and `DM Sans` (body) — target loading via `next/font/google` instead of CSS `@import`.
- Calm, trustworthy, non-template UI; no excessive gradients, clutter, or distracting animations.
- Accessible to both rural beginners and experienced business owners.
- Clear permission indicators, actionable empty states, immediate action feedback, desktop + mobile responsiveness.

---

## 5. Execution Rules

1. **Do not rebuild without reason** — preserve working code and architecture.
2. **Local-first development** — zero paid APIs or unnecessary cloud dependencies.
3. **Phase-by-phase execution** — complete one logical stage at a time.
4. **Validate every stage** — run checks, tests, startup, workflows, DB ops, regression checks; record results in `TESTING_REPORT.md`.
5. **Preserve existing work** — never delete/overwrite without understanding purpose (including backup files).
6. **Git discipline** — never commit or push automatically without explicit approval.
7. **No false completion** — UI alone is never `COMPLETED`; persistence, authorization, and verification are required.
8. **Resource efficiency** — targeted edits, reuse components, keep documentation synchronized.

---

## 6. Final Product Objective

Enable a rural entrepreneur to register and establish a business identity, discover other businesses, construct a visual business blueprint, identify missing resources, match with compatible partners, invite them with owner-controlled approval, collaborate via strict permissions, publish and version frameworks, link micro-blueprints into macro ecosystems, discover commercial opportunities, and grow a trusted entrepreneurial network.

**Core Principle:** *SEVA transforms isolated rural micro-businesses into discoverable, connected, collaborative and scalable entrepreneurial ecosystems.*

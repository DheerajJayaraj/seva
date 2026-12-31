# SEVA — DATABASE SCHEMA

> **Last updated:** 2026-12-31  
> **Current state:** **Implemented** in `backend/app/models.py` (20 normalized tables) with Alembic migration `backend/alembic/versions/3b3dd6cb05af_initial_seva_schema.py` (SQLite local dev `backend/seva.db`, PostgreSQL-compatible types).

---

## 1. Current Persistence Inventory

| Store | Key / Location | Contents | Limitations |
| --- | --- | --- | --- |
| Browser `localStorage` | `"seva-framework-draft"` | `{ name, nodes, edges, savedAt }` | Single draft only, unauthenticated, unencrypted, no versioning, no sharing, no ownership. |

---

## 2. Target Entity-Relationship Overview

```text
users ──1:N── sessions
  ├──1:N── businesses ──1:N── business_capabilities
  │                   ├──1:N── business_requirements
  │                   └──1:N── business_connections (source <-> target)
  ├──1:N── blueprints (creator_user_id, owner_user_id)
  │           ├──1:N── blueprint_versions (immutable snapshots)
  │           ├──1:N── blueprint_nodes (current working graph)
  │           │           └──0:1── businesses (linked_business_id)
  │           ├──1:N── blueprint_edges (typed relationships)
  │           ├──1:N── blueprint_members (RBAC roles, independent of business)
  │           ├──1:N── blueprint_invitations (explicit accept/decline)
  │           ├──1:N── blueprint_applications (open node participation)
  │           └──1:N── blueprint_links (micro-to-macro inter-blueprint edges)
  ├──1:N── opportunities ──1:N── opportunity_applications
  ├──1:N── notifications
  ├──1:N── reputation_feedback (only from completed collaborations/opps)
  └──1:N── audit_logs (immutable security & governance trail)
```

---

## 3. Target Tables by Phase

### Phase 1 — Identity & Authentication
| Table | Key Columns | Constraints & Notes |
| --- | --- | --- |
| `users` | `id` (UUID PK), `email` (UNIQUE, lowercased), `password_hash`, `full_name`, `avatar_initials`, `system_role` (`user`/`admin`), `is_active`, `onboarding_status` (`pending`/`skipped`/`completed`), `experience_level` (`beginner`/`experienced`/NULL), `created_at`, `updated_at` | Never store plaintext passwords; index on `email`. |
| `sessions` | `id` (UUID PK), `user_id` (FK `users.id` ON DELETE CASCADE), `token_hash` (UNIQUE), `expires_at`, `revoked_at`, `user_agent`, `created_at` | Store SHA-256 hash of opaque session token, never raw token. |
| `audit_logs` | `id` (UUID PK), `actor_user_id` (FK `users.id` SET NULL), `action`, `resource_type`, `resource_id`, `metadata_json`, `created_at` | Append-only; records auth, ownership, permission, publish, and approval events. |

### Phase 2 — Business Identity & Onboarding
| Table | Key Columns | Constraints & Notes |
| --- | --- | --- |
| `business_categories` | `id` (UUID PK), `slug` (UNIQUE), `name`, `description`, `is_custom`, `created_at` | Seeded with tailoring, agriculture, transport, electronics, manufacturing, plumbing, construction, packaging, supply, distribution, local services; allows custom entries. |
| `businesses` | `id` (UUID PK), `owner_user_id` (FK `users.id`), `name`, `category_id` (FK `business_categories.id`), `custom_category`, `description`, `location_text`, `district`, `state`, `latitude` (NULL), `longitude` (NULL), `production_capacity`, `contact_email`, `contact_phone`, `verification_status` (`unverified`/`pending`/`verified`/`rejected`), `is_active`, `created_at`, `updated_at` | Every business has an identifiable owner. Default `verification_status = 'unverified'`. |
| `business_capabilities` | `id` (UUID PK), `business_id` (FK `businesses.id` CASCADE), `kind` (`product`/`service`/`capability`), `name`, `normalized_key`, `capacity_note`, `created_at` | Used by search & compatibility matching. Index `(normalized_key, kind)`. |
| `business_requirements` | `id` (UUID PK), `business_id` (FK `businesses.id` CASCADE), `kind` (`material`/`service`/`resource`/`partner`), `name`, `normalized_key`, `quantity_note`, `urgency` (`low`/`medium`/`high`), `created_at` | Used by compatibility matching & blueprint gap suggestions. |

### Phase 3 — Business Networking
| Table | Key Columns | Constraints & Notes |
| --- | --- | --- |
| `business_connections` | `id` (UUID PK), `requester_business_id` (FK `businesses.id`), `target_business_id` (FK `businesses.id`), `status` (`pending`/`accepted`/`declined`/`removed`), `message`, `created_at`, `updated_at` | `CHECK (requester_business_id <> target_business_id)`; unique active pair. |

### Phase 4 — Blueprint Builder
| Table | Key Columns | Constraints & Notes |
| --- | --- | --- |
| `blueprints` | `id` (UUID PK), `creator_user_id` (FK `users.id`), `owner_user_id` (FK `users.id`), `title`, `description`, `category`, `visibility` (`private`/`invite_only`/`shared_link`/`public_proposal`), `status` (`draft`/`published`/`archived`), `current_version_number` (INT), `published_version_id` (FK `blueprint_versions.id` NULL), `created_at`, `updated_at` | Default `visibility = 'private'`, `status = 'draft'`. |
| `blueprint_nodes` | `id` (UUID PK), `blueprint_id` (FK `blueprints.id` CASCADE), `client_node_key` (UNIQUE within blueprint), `node_type` (`business`/`individual`/`service`/`resource`/`proposed`), `label`, `description`, `position_x` (FLOAT), `position_y` (FLOAT), `participation_mode` (`open`/`invite_only`/`assigned`), `linked_business_id` (FK `businesses.id` NULL), `assigned_user_id` (FK `users.id` NULL), `metadata_json`, `created_at`, `updated_at` | Stores active working draft nodes cleanly with real FKs. |
| `blueprint_edges` | `id` (UUID PK), `blueprint_id` (FK `blueprints.id` CASCADE), `client_edge_key` (UNIQUE within blueprint), `source_node_id` (FK `blueprint_nodes.id` CASCADE), `target_node_id` (FK `blueprint_nodes.id` CASCADE), `relationship_type` (`supplies`/`depends_on`/`delivers_to`/`collaborates_with`/`supports`/`custom`), `label`, `metadata_json`, `created_at` | `CHECK (source_node_id <> target_node_id)`. Unique `(blueprint_id, source_node_id, target_node_id, relationship_type)`. |

### Phase 5 & Phase 7 — Ownership, Versioning, Invitations, Collaboration
| Table | Key Columns | Constraints & Notes |
| --- | --- | --- |
| `blueprint_versions` | `id` (UUID PK), `blueprint_id` (FK `blueprints.id` CASCADE), `version_number` (INT), `author_user_id` (FK `users.id`), `commit_message`, `change_summary_json`, `snapshot_json` (immutable nodes/edges/metadata), `is_published` (BOOL), `created_at` | **Immutable** once inserted. Unique `(blueprint_id, version_number)`. Never overwrite historical rows. |
| `blueprint_members` | `id` (UUID PK), `blueprint_id` (FK `blueprints.id` CASCADE), `user_id` (FK `users.id`), `business_id` (FK `businesses.id` NULL), `role` (`owner`/`admin`/`editor`/`collaborator`/`viewer`), `status` (`active`/`revoked`/`left`), `granted_by_user_id` (FK `users.id`), `created_at`, `updated_at` | Ownership independent of business membership. Unique `(blueprint_id, user_id)`. |
| `blueprint_invitations` | `id` (UUID PK), `blueprint_id` (FK `blueprints.id` CASCADE), `node_id` (FK `blueprint_nodes.id` NULL), `invited_by_user_id` (FK `users.id`), `invitee_user_id` (FK `users.id` NULL), `invitee_business_id` (FK `businesses.id` NULL), `invitee_email`, `proposed_role`, `status` (`pending`/`accepted`/`declined`/`revoked`/`expired`), `message`, `responded_at`, `created_at` | Invitee must explicitly accept before becoming an active `blueprint_member`. |
| `blueprint_applications` | `id` (UUID PK), `blueprint_id` (FK `blueprints.id` CASCADE), `node_id` (FK `blueprint_nodes.id` NULL), `applicant_user_id` (FK `users.id`), `applicant_business_id` (FK `businesses.id` NULL), `message`, `status` (`pending`/`approved`/`rejected`/`withdrawn`), `reviewed_by_user_id` (FK `users.id` NULL), `reviewed_at`, `created_at` | Owner approves or rejects before membership is granted. |
| `notifications` | `id` (UUID PK), `user_id` (FK `users.id` CASCADE), `kind`, `title`, `body`, `link_path`, `is_read` (BOOL), `created_at` | Drives live bell icon dropdown. |

### Phase 6 — Opportunities
| Table | Key Columns | Constraints & Notes |
| --- | --- | --- |
| `opportunities` | `id` (UUID PK), `owner_user_id` (FK `users.id`), `business_id` (FK `businesses.id` NULL), `blueprint_id` (FK `blueprints.id` NULL), `category`, `title`, `description`, `requirements_json`, `location_text`, `status` (`open`/`in_progress`/`filled`/`closed`), `created_at`, `updated_at` | Links opportunities directly to businesses and blueprints. |
| `opportunity_applications` | `id` (UUID PK), `opportunity_id` (FK `opportunities.id` CASCADE), `applicant_user_id` (FK `users.id`), `applicant_business_id` (FK `businesses.id` NULL), `proposal_message`, `status` (`submitted`/`shortlisted`/`accepted`/`rejected`/`withdrawn`), `created_at`, `updated_at` | Unique `(opportunity_id, applicant_user_id)`. |

### Phase 8 — Reputation & Trust
| Table | Key Columns | Constraints & Notes |
| --- | --- | --- |
| `business_verifications` | `id` (UUID PK), `business_id` (FK `businesses.id`), `submitted_by_user_id` (FK `users.id`), `evidence_note`, `status` (`pending`/`verified`/`rejected`), `reviewed_by_user_id` (FK `users.id` NULL), `reviewed_at`, `created_at` | Prevents unverified self-claims. |
| `reputation_feedback` | `id` (UUID PK), `from_user_id` (FK `users.id`), `to_business_id` (FK `businesses.id`), `context_type` (`blueprint_collaboration`/`opportunity`), `context_id` (UUID), `reliability_score` (INT 1–5), `comment`, `created_at` | `CHECK` prevents self-rating via service rule; unique `(from_user_id, to_business_id, context_type, context_id)`. Requires completed source event. |

### Phase 9 — Micro-to-Macro Scaling
| Table | Key Columns | Constraints & Notes |
| --- | --- | --- |
| `ecosystems` | `id` (UUID PK), `owner_user_id` (FK `users.id`), `title`, `description`, `visibility`, `created_at`, `updated_at` | Groups multiple linked blueprints without transferring individual blueprint ownership. |
| `blueprint_links` | `id` (UUID PK), `ecosystem_id` (FK `ecosystems.id` NULL), `source_blueprint_id` (FK `blueprints.id`), `source_node_id` (FK `blueprint_nodes.id` NULL), `target_blueprint_id` (FK `blueprints.id`), `target_node_id` (FK `blueprint_nodes.id` NULL), `relationship_type`, `status` (`pending`/`active`/`revoked`), `created_by_user_id` (FK `users.id`), `created_at` | Both blueprint owners must approve active links; respects private sub-blueprint permissions. |

---

## 4. Migrations Strategy

- **Current migrations:** None.
- **Planned:** Alembic in `backend/alembic/`, one migration per logical phase/stage, tested against SQLite locally and validated for PostgreSQL compatibility (no SQLite-only types or untyped JSON queries in core constraints).

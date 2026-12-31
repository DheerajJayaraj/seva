import uuid
from datetime import datetime

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.core.security import utc_now


def _uuid() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str] = mapped_column(String(160), nullable=False)
    avatar_initials: Mapped[str] = mapped_column(String(4), default="SU", nullable=False)
    bio: Mapped[str] = mapped_column(Text, default="", nullable=False)
    phone: Mapped[str] = mapped_column(String(40), default="", nullable=False)
    location_text: Mapped[str] = mapped_column(String(180), default="", nullable=False)
    system_role: Mapped[str] = mapped_column(String(24), default="user", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    onboarding_status: Mapped[str] = mapped_column(String(24), default="pending", nullable=False)
    experience_level: Mapped[str | None] = mapped_column(String(24), nullable=True)
    interests_json: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    sessions: Mapped[list["SessionToken"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    businesses: Mapped[list["Business"]] = relationship(back_populates="owner")


class SessionToken(Base):
    __tablename__ = "sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    user_agent: Mapped[str] = mapped_column(String(255), default="", nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    user: Mapped["User"] = relationship(back_populates="sessions")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    actor_user_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), index=True, nullable=True
    )
    action: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    resource_type: Mapped[str] = mapped_column(String(60), index=True, nullable=False)
    resource_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    metadata_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class BusinessCategory(Base):
    __tablename__ = "business_categories"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    slug: Mapped[str] = mapped_column(String(80), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    is_custom: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class Business(Base):
    __tablename__ = "businesses"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    owner_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    name: Mapped[str] = mapped_column(String(180), nullable=False)
    category_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("business_categories.id", ondelete="SET NULL"), index=True, nullable=True
    )
    custom_category: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    location_text: Mapped[str] = mapped_column(String(200), default="", nullable=False)
    district: Mapped[str] = mapped_column(String(120), index=True, default="", nullable=False)
    state: Mapped[str] = mapped_column(String(120), index=True, default="", nullable=False)
    production_capacity: Mapped[str] = mapped_column(String(200), default="", nullable=False)
    contact_email: Mapped[str] = mapped_column(String(255), default="", nullable=False)
    contact_phone: Mapped[str] = mapped_column(String(50), default="", nullable=False)
    verification_status: Mapped[str] = mapped_column(String(24), default="unverified", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    owner: Mapped["User"] = relationship(back_populates="businesses")
    category: Mapped["BusinessCategory | None"] = relationship()
    capabilities: Mapped[list["BusinessCapability"]] = relationship(
        back_populates="business", cascade="all, delete-orphan"
    )
    requirements: Mapped[list["BusinessRequirement"]] = relationship(
        back_populates="business", cascade="all, delete-orphan"
    )


class BusinessCapability(Base):
    __tablename__ = "business_capabilities"
    __table_args__ = (Index("ix_capability_norm_kind", "normalized_key", "kind"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    business_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("businesses.id", ondelete="CASCADE"), index=True, nullable=False
    )
    kind: Mapped[str] = mapped_column(String(24), default="service", nullable=False)
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    normalized_key: Mapped[str] = mapped_column(String(140), nullable=False)
    capacity_note: Mapped[str] = mapped_column(String(180), default="", nullable=False)
    unit_price_note: Mapped[str] = mapped_column(String(100), default="", nullable=False)
    is_marketplace_listed: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    business: Mapped["Business"] = relationship(back_populates="capabilities")


class BusinessRequirement(Base):
    __tablename__ = "business_requirements"
    __table_args__ = (Index("ix_requirement_norm_kind", "normalized_key", "kind"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    business_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("businesses.id", ondelete="CASCADE"), index=True, nullable=False
    )
    kind: Mapped[str] = mapped_column(String(24), default="material", nullable=False)
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    normalized_key: Mapped[str] = mapped_column(String(140), nullable=False)
    quantity_note: Mapped[str] = mapped_column(String(180), default="", nullable=False)
    urgency: Mapped[str] = mapped_column(String(20), default="medium", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    business: Mapped["Business"] = relationship(back_populates="requirements")


class BusinessConnection(Base):
    __tablename__ = "business_connections"
    __table_args__ = (
        CheckConstraint("requester_business_id <> target_business_id", name="ck_no_self_connection"),
        UniqueConstraint("requester_business_id", "target_business_id", name="uq_business_connection_pair"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    requester_business_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("businesses.id", ondelete="CASCADE"), index=True, nullable=False
    )
    target_business_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("businesses.id", ondelete="CASCADE"), index=True, nullable=False
    )
    status: Mapped[str] = mapped_column(String(24), default="pending", nullable=False)
    message: Mapped[str] = mapped_column(Text, default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )


class Blueprint(Base):
    __tablename__ = "blueprints"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    creator_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    owner_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    category: Mapped[str] = mapped_column(String(100), default="General", nullable=False)
    visibility: Mapped[str] = mapped_column(String(24), default="private", index=True, nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="draft", index=True, nullable=False)
    current_version_number: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    published_version_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    share_token: Mapped[str | None] = mapped_column(String(64), unique=True, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    nodes: Mapped[list["BlueprintNode"]] = relationship(
        back_populates="blueprint", cascade="all, delete-orphan"
    )
    edges: Mapped[list["BlueprintEdge"]] = relationship(
        back_populates="blueprint", cascade="all, delete-orphan"
    )
    versions: Mapped[list["BlueprintVersion"]] = relationship(
        back_populates="blueprint", cascade="all, delete-orphan"
    )
    members: Mapped[list["BlueprintMember"]] = relationship(
        back_populates="blueprint", cascade="all, delete-orphan"
    )


class BlueprintNode(Base):
    __tablename__ = "blueprint_nodes"
    __table_args__ = (
        UniqueConstraint("blueprint_id", "client_node_key", name="uq_blueprint_node_key"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    blueprint_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("blueprints.id", ondelete="CASCADE"), index=True, nullable=False
    )
    client_node_key: Mapped[str] = mapped_column(String(100), nullable=False)
    node_type: Mapped[str] = mapped_column(String(24), default="proposed", nullable=False)
    label: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    position_x: Mapped[float] = mapped_column(Float, default=100.0, nullable=False)
    position_y: Mapped[float] = mapped_column(Float, default=100.0, nullable=False)
    participation_mode: Mapped[str] = mapped_column(String(24), default="open", nullable=False)
    participation_status: Mapped[str] = mapped_column(String(24), default="proposed", nullable=False)
    linked_business_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("businesses.id", ondelete="SET NULL"), nullable=True
    )
    assigned_user_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    participant_name: Mapped[str] = mapped_column(String(160), default="", nullable=False)
    participant_email: Mapped[str] = mapped_column(String(255), default="", nullable=False)
    required_capability: Mapped[str] = mapped_column(String(140), default="", nullable=False)
    metadata_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    blueprint: Mapped["Blueprint"] = relationship(back_populates="nodes")


class BlueprintEdge(Base):
    __tablename__ = "blueprint_edges"
    __table_args__ = (
        CheckConstraint("source_node_key <> target_node_key", name="ck_no_self_edge"),
        UniqueConstraint("blueprint_id", "client_edge_key", name="uq_blueprint_edge_key"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    blueprint_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("blueprints.id", ondelete="CASCADE"), index=True, nullable=False
    )
    client_edge_key: Mapped[str] = mapped_column(String(120), nullable=False)
    source_node_key: Mapped[str] = mapped_column(String(100), nullable=False)
    target_node_key: Mapped[str] = mapped_column(String(100), nullable=False)
    relationship_type: Mapped[str] = mapped_column(String(40), default="depends_on", nullable=False)
    label: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    metadata_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    blueprint: Mapped["Blueprint"] = relationship(back_populates="edges")


class BlueprintVersion(Base):
    __tablename__ = "blueprint_versions"
    __table_args__ = (
        UniqueConstraint("blueprint_id", "version_number", name="uq_blueprint_version_num"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    blueprint_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("blueprints.id", ondelete="CASCADE"), index=True, nullable=False
    )
    version_number: Mapped[int] = mapped_column(Integer, nullable=False)
    author_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    commit_message: Mapped[str] = mapped_column(String(280), default="Updated blueprint", nullable=False)
    change_summary_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    snapshot_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    is_published: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    blueprint: Mapped["Blueprint"] = relationship(back_populates="versions")


class BlueprintMember(Base):
    __tablename__ = "blueprint_members"
    __table_args__ = (
        UniqueConstraint("blueprint_id", "user_id", name="uq_blueprint_member_user"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    blueprint_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("blueprints.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    business_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("businesses.id", ondelete="SET NULL"), nullable=True
    )
    role: Mapped[str] = mapped_column(String(24), default="collaborator", nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="active", nullable=False)
    granted_by_user_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    blueprint: Mapped["Blueprint"] = relationship(back_populates="members")


class BlueprintInvitation(Base):
    __tablename__ = "blueprint_invitations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    blueprint_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("blueprints.id", ondelete="CASCADE"), index=True, nullable=False
    )
    node_key: Mapped[str | None] = mapped_column(String(100), nullable=True)
    invited_by_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    invitee_user_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), index=True, nullable=True
    )
    invitee_business_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("businesses.id", ondelete="SET NULL"), nullable=True
    )
    invitee_email: Mapped[str] = mapped_column(String(255), index=True, nullable=False)
    proposed_role: Mapped[str] = mapped_column(String(24), default="collaborator", nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="pending", index=True, nullable=False)
    message: Mapped[str] = mapped_column(Text, default="", nullable=False)
    responded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class BlueprintApplication(Base):
    __tablename__ = "blueprint_applications"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    blueprint_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("blueprints.id", ondelete="CASCADE"), index=True, nullable=False
    )
    node_key: Mapped[str | None] = mapped_column(String(100), nullable=True)
    applicant_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    applicant_business_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("businesses.id", ondelete="SET NULL"), nullable=True
    )
    message: Mapped[str] = mapped_column(Text, default="", nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="pending", index=True, nullable=False)
    reviewed_by_user_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    kind: Mapped[str] = mapped_column(String(48), nullable=False)
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    body: Mapped[str] = mapped_column(Text, default="", nullable=False)
    link_path: Mapped[str | None] = mapped_column(String(255), nullable=True)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class Opportunity(Base):
    __tablename__ = "opportunities"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    owner_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    business_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("businesses.id", ondelete="SET NULL"), nullable=True
    )
    blueprint_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("blueprints.id", ondelete="SET NULL"), nullable=True
    )
    category: Mapped[str] = mapped_column(String(80), index=True, default="supplier", nullable=False)
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    requirements_json: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    location_text: Mapped[str] = mapped_column(String(180), default="", nullable=False)
    capacity_needed: Mapped[str] = mapped_column(String(140), default="", nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="open", index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )


class OpportunityApplication(Base):
    __tablename__ = "opportunity_applications"
    __table_args__ = (
        UniqueConstraint("opportunity_id", "applicant_user_id", name="uq_opp_applicant"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    opportunity_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("opportunities.id", ondelete="CASCADE"), index=True, nullable=False
    )
    applicant_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    applicant_business_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("businesses.id", ondelete="SET NULL"), nullable=True
    )
    proposal_message: Mapped[str] = mapped_column(Text, default="", nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="submitted", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )


class BusinessVerification(Base):
    __tablename__ = "business_verifications"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    business_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("businesses.id", ondelete="CASCADE"), index=True, nullable=False
    )
    submitted_by_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    evidence_note: Mapped[str] = mapped_column(Text, default="", nullable=False)
    registration_ref: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="pending", nullable=False)
    reviewed_by_user_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class ReputationFeedback(Base):
    __tablename__ = "reputation_feedback"
    __table_args__ = (
        CheckConstraint("reliability_score >= 1 AND reliability_score <= 5", name="ck_score_range"),
        UniqueConstraint(
            "from_user_id",
            "to_business_id",
            "context_type",
            "context_id",
            name="uq_feedback_context",
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    from_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    to_business_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("businesses.id", ondelete="CASCADE"), index=True, nullable=False
    )
    context_type: Mapped[str] = mapped_column(String(40), nullable=False)
    context_id: Mapped[str] = mapped_column(String(64), nullable=False)
    reliability_score: Mapped[int] = mapped_column(Integer, nullable=False)
    comment: Mapped[str] = mapped_column(Text, default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class Ecosystem(Base):
    __tablename__ = "ecosystems"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    owner_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    visibility: Mapped[str] = mapped_column(String(24), default="public", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )


class BlueprintLink(Base):
    __tablename__ = "blueprint_links"
    __table_args__ = (
        CheckConstraint("source_blueprint_id <> target_blueprint_id", name="ck_no_self_blueprint_link"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    ecosystem_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("ecosystems.id", ondelete="SET NULL"), index=True, nullable=True
    )
    source_blueprint_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("blueprints.id", ondelete="CASCADE"), index=True, nullable=False
    )
    source_node_key: Mapped[str | None] = mapped_column(String(100), nullable=True)
    target_blueprint_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("blueprints.id", ondelete="CASCADE"), index=True, nullable=False
    )
    target_node_key: Mapped[str | None] = mapped_column(String(100), nullable=True)
    relationship_type: Mapped[str] = mapped_column(String(40), default="supplies", nullable=False)
    label: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="pending", nullable=False)
    created_by_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class MarketplaceEnquiry(Base):
    __tablename__ = "marketplace_enquiries"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    sender_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    sender_business_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("businesses.id", ondelete="SET NULL"), nullable=True
    )
    target_business_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("businesses.id", ondelete="CASCADE"), index=True, nullable=False
    )
    capability_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("business_capabilities.id", ondelete="SET NULL"), nullable=True
    )
    blueprint_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("blueprints.id", ondelete="SET NULL"), nullable=True
    )
    subject: Mapped[str] = mapped_column(String(180), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    quantity_note: Mapped[str] = mapped_column(String(140), default="", nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="open", nullable=False)
    reply_message: Mapped[str] = mapped_column(Text, default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

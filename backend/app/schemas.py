from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, EmailStr, Field


# --- Auth & Users ---
class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=160)
    location_text: str = Field(default="", max_length=180)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class ProfileUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=160)
    bio: str | None = Field(default=None, max_length=1000)
    phone: str | None = Field(default=None, max_length=40)
    location_text: str | None = Field(default=None, max_length=180)


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class OnboardingUpdateRequest(BaseModel):
    status: Literal["pending", "skipped", "completed"]
    experience_level: Literal["beginner", "experienced"] | None = None
    interests: list[str] = Field(default_factory=list, max_length=20)
    location_text: str | None = Field(default=None, max_length=180)


class UserOut(BaseModel):
    id: str
    email: str
    full_name: str
    avatar_initials: str
    bio: str
    phone: str
    location_text: str
    system_role: str
    onboarding_status: str
    experience_level: str | None
    interests: list[str]
    created_at: datetime


class SessionOut(BaseModel):
    id: str
    user_agent: str
    created_at: datetime
    expires_at: datetime
    is_current: bool


# --- Businesses ---
class CapabilityIn(BaseModel):
    kind: Literal["product", "service", "capability"] = "service"
    name: str = Field(min_length=1, max_length=140)
    capacity_note: str = Field(default="", max_length=180)
    unit_price_note: str = Field(default="", max_length=100)
    is_marketplace_listed: bool = True


class RequirementIn(BaseModel):
    kind: Literal["material", "service", "resource", "partner"] = "material"
    name: str = Field(min_length=1, max_length=140)
    quantity_note: str = Field(default="", max_length=180)
    urgency: Literal["low", "medium", "high"] = "medium"


class BusinessCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=180)
    category_id: str | None = None
    custom_category: str = Field(default="", max_length=120)
    description: str = Field(default="", max_length=2000)
    location_text: str = Field(default="", max_length=200)
    district: str = Field(default="", max_length=120)
    state: str = Field(default="", max_length=120)
    production_capacity: str = Field(default="", max_length=200)
    contact_email: str = Field(default="", max_length=255)
    contact_phone: str = Field(default="", max_length=50)
    capabilities: list[CapabilityIn] = Field(default_factory=list, max_length=50)
    requirements: list[RequirementIn] = Field(default_factory=list, max_length=50)


class BusinessUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=180)
    category_id: str | None = None
    custom_category: str | None = Field(default=None, max_length=120)
    description: str | None = Field(default=None, max_length=2000)
    location_text: str | None = Field(default=None, max_length=200)
    district: str | None = Field(default=None, max_length=120)
    state: str | None = Field(default=None, max_length=120)
    production_capacity: str | None = Field(default=None, max_length=200)
    contact_email: str | None = Field(default=None, max_length=255)
    contact_phone: str | None = Field(default=None, max_length=50)


class ConnectionRequest(BaseModel):
    requester_business_id: str
    target_business_id: str
    message: str = Field(default="", max_length=600)


class ConnectionRespondRequest(BaseModel):
    status: Literal["accepted", "declined", "removed"]


# --- Blueprints ---
NodeType = Literal["business", "individual", "service", "resource", "proposed"]
EdgeRelType = Literal[
    "supplies", "depends_on", "delivers_to", "collaborates_with", "supports", "custom"
]
VisibilityType = Literal["private", "invite_only", "shared_link", "public_proposal"]


class BlueprintNodePayload(BaseModel):
    id: str = Field(min_length=1, max_length=100)
    type: NodeType = "proposed"
    position_x: float = 100.0
    position_y: float = 100.0
    label: str = Field(min_length=1, max_length=180)
    description: str = Field(default="", max_length=2000)
    participation_mode: Literal["open", "invite_only", "assigned"] = "open"
    participation_status: Literal["proposed", "invited", "applied", "accepted", "declined"] = "proposed"
    linked_business_id: str | None = None
    participant_name: str = Field(default="", max_length=160)
    participant_email: str = Field(default="", max_length=255)
    required_capability: str = Field(default="", max_length=140)
    metadata: dict[str, Any] = Field(default_factory=dict)


class BlueprintEdgePayload(BaseModel):
    id: str = Field(min_length=1, max_length=120)
    source: str = Field(min_length=1, max_length=100)
    target: str = Field(min_length=1, max_length=100)
    relationship_type: EdgeRelType = "depends_on"
    label: str = Field(default="", max_length=120)
    metadata: dict[str, Any] = Field(default_factory=dict)


class BlueprintCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=180)
    description: str = Field(default="", max_length=2000)
    category: str = Field(default="General", max_length=100)
    visibility: VisibilityType = "private"
    nodes: list[BlueprintNodePayload] = Field(default_factory=list, max_length=200)
    edges: list[BlueprintEdgePayload] = Field(default_factory=list, max_length=500)


class BlueprintGraphSaveRequest(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=180)
    description: str | None = Field(default=None, max_length=2000)
    category: str | None = Field(default=None, max_length=100)
    nodes: list[BlueprintNodePayload] = Field(max_length=200)
    edges: list[BlueprintEdgePayload] = Field(max_length=500)
    commit_message: str = Field(default="Saved framework revision", max_length=280)


class BlueprintVisibilityRequest(BaseModel):
    visibility: VisibilityType
    regenerate_share_token: bool = False


class BlueprintPublishRequest(BaseModel):
    commit_message: str = Field(default="Published framework revision", max_length=280)
    visibility: VisibilityType = "public_proposal"


# --- Collaboration ---
class InvitationCreateRequest(BaseModel):
    invitee_email: EmailStr | None = None
    invitee_business_id: str | None = None
    node_key: str | None = Field(default=None, max_length=100)
    proposed_role: Literal["viewer", "collaborator", "editor", "admin"] = "collaborator"
    message: str = Field(default="", max_length=800)


class InvitationRespondRequest(BaseModel):
    status: Literal["accepted", "declined"]


class BlueprintApplicationCreateRequest(BaseModel):
    node_key: str | None = Field(default=None, max_length=100)
    applicant_business_id: str | None = None
    message: str = Field(default="", max_length=1000)


class BlueprintApplicationReviewRequest(BaseModel):
    status: Literal["approved", "rejected"]
    granted_role: Literal["viewer", "collaborator", "editor"] = "collaborator"


class MemberRoleUpdateRequest(BaseModel):
    role: Literal["viewer", "collaborator", "editor", "admin"]


# --- Opportunities ---
class OpportunityCreateRequest(BaseModel):
    title: str = Field(min_length=3, max_length=180)
    category: str = Field(default="supplier", max_length=80)
    description: str = Field(min_length=5, max_length=2000)
    requirements: list[str] = Field(default_factory=list, max_length=30)
    location_text: str = Field(default="", max_length=180)
    capacity_needed: str = Field(default="", max_length=140)
    business_id: str | None = None
    blueprint_id: str | None = None


class OpportunityUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=180)
    category: str | None = Field(default=None, max_length=80)
    description: str | None = Field(default=None, max_length=2000)
    requirements: list[str] | None = None
    location_text: str | None = Field(default=None, max_length=180)
    capacity_needed: str | None = Field(default=None, max_length=140)
    status: Literal["open", "in_progress", "filled", "closed"] | None = None


class OpportunityApplyRequest(BaseModel):
    applicant_business_id: str | None = None
    proposal_message: str = Field(min_length=3, max_length=1200)


class OpportunityApplicationStatusRequest(BaseModel):
    status: Literal["shortlisted", "accepted", "rejected", "withdrawn"]


# --- Reputation ---
class VerificationSubmitRequest(BaseModel):
    evidence_note: str = Field(min_length=5, max_length=1000)
    registration_ref: str = Field(default="", max_length=120)


class VerificationReviewRequest(BaseModel):
    status: Literal["verified", "rejected"]


class FeedbackCreateRequest(BaseModel):
    to_business_id: str
    context_type: Literal["blueprint_collaboration", "opportunity"]
    context_id: str
    reliability_score: int = Field(ge=1, le=5)
    comment: str = Field(default="", max_length=800)


# --- Ecosystems ---
class EcosystemCreateRequest(BaseModel):
    title: str = Field(min_length=3, max_length=180)
    description: str = Field(default="", max_length=2000)
    visibility: Literal["public", "private"] = "public"


class BlueprintLinkCreateRequest(BaseModel):
    ecosystem_id: str | None = None
    source_blueprint_id: str
    source_node_key: str | None = None
    target_blueprint_id: str
    target_node_key: str | None = None
    relationship_type: EdgeRelType = "supplies"
    label: str = Field(default="", max_length=120)


class BlueprintLinkRespondRequest(BaseModel):
    status: Literal["active", "revoked"]


# --- Marketplace ---
class EnquiryCreateRequest(BaseModel):
    target_business_id: str
    sender_business_id: str | None = None
    capability_id: str | None = None
    blueprint_id: str | None = None
    subject: str = Field(min_length=3, max_length=180)
    message: str = Field(min_length=5, max_length=1500)
    quantity_note: str = Field(default="", max_length=140)


class EnquiryReplyRequest(BaseModel):
    reply_message: str = Field(min_length=2, max_length=1500)
    status: Literal["open", "responded", "closed"] = "responded"

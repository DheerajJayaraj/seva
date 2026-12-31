export type User = {
  id: string;
  email: string;
  full_name: string;
  avatar_initials: string;
  bio: string;
  phone: string;
  location_text: string;
  system_role: string;
  onboarding_status: "pending" | "skipped" | "completed";
  experience_level: "beginner" | "experienced" | null;
  interests: string[];
  created_at: string;
};

export type Category = {
  id: string;
  slug: string;
  name: string;
  description: string;
};

export type BusinessCapability = {
  id: string;
  kind: "product" | "service" | "capability";
  name: string;
  capacity_note: string;
  unit_price_note: string;
  is_marketplace_listed: boolean;
};

export type BusinessRequirement = {
  id: string;
  kind: "material" | "service" | "resource" | "partner";
  name: string;
  quantity_note: string;
  urgency: "low" | "medium" | "high";
};

export type Business = {
  id: string;
  owner_user_id: string;
  owner_name: string;
  name: string;
  category_id: string | null;
  category_name: string;
  custom_category: string;
  description: string;
  location_text: string;
  district: string;
  state: string;
  production_capacity: string;
  contact_email: string;
  contact_phone: string;
  has_contact_info: boolean;
  verification_status: "unverified" | "pending" | "verified" | "rejected";
  capabilities: BusinessCapability[];
  requirements: BusinessRequirement[];
  created_at: string;
  updated_at: string;
};

export type BlueprintSummary = {
  id: string;
  title: string;
  description: string;
  category: string;
  visibility: "private" | "invite_only" | "shared_link" | "public_proposal";
  status: "draft" | "published" | "archived";
  owner_user_id: string;
  owner_name: string;
  current_version_number: number;
  published_version_id: string | null;
  node_count: number;
  edge_count: number;
  member_count: number;
  user_role: string;
  share_token: string | null;
  updated_at: string;
};

export type BlueprintNodePayload = {
  id: string;
  type: "business" | "individual" | "service" | "resource" | "proposed";
  position_x: number;
  position_y: number;
  label: string;
  description: string;
  participation_mode: "open" | "invite_only" | "assigned";
  participation_status: "proposed" | "invited" | "applied" | "accepted" | "declined";
  linked_business_id?: string | null;
  participant_name: string;
  participant_email: string;
  required_capability: string;
  metadata?: Record<string, unknown>;
};

export type BlueprintEdgePayload = {
  id: string;
  source: string;
  target: string;
  relationship_type:
    | "supplies"
    | "depends_on"
    | "delivers_to"
    | "collaborates_with"
    | "supports"
    | "custom";
  label: string;
  metadata?: Record<string, unknown>;
};

export type BlueprintDetail = BlueprintSummary & {
  nodes: BlueprintNodePayload[];
  edges: BlueprintEdgePayload[];
};

export type BlueprintVersion = {
  id: string;
  version_number: number;
  author_name: string;
  commit_message: string;
  change_summary: Record<string, number | boolean>;
  is_published: boolean;
  is_current_published: boolean;
  created_at: string;
  can_restore: boolean;
};

export type NotificationItem = {
  id: string;
  kind: string;
  title: string;
  body: string;
  link_path: string | null;
  is_read: boolean;
  created_at: string;
};

export type Opportunity = {
  id: string;
  owner_user_id: string;
  owner_name: string;
  business_id: string | null;
  business_name: string | null;
  blueprint_id: string | null;
  blueprint_title: string | null;
  category: string;
  title: string;
  description: string;
  requirements: string[];
  location_text: string;
  capacity_needed: string;
  status: "open" | "in_progress" | "filled" | "closed";
  application_count: number;
  my_application: { id: string; status: string } | null;
  is_owner: boolean;
  created_at: string;
  applications?: Array<{
    id: string;
    applicant_name: string;
    applicant_business_id: string | null;
    applicant_business_name: string | null;
    proposal_message: string;
    status: string;
    created_at: string;
  }>;
};

export type MatchResult = {
  business_id: string;
  business_name: string;
  category_name: string;
  location_text: string;
  verification_status: string;
  production_capacity: string;
  score: number;
  matched_capabilities: string[];
  reasons: string[];
};

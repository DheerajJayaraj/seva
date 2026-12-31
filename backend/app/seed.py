from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password, make_initials, normalize_key
from app.models import (
    Blueprint,
    BlueprintEdge,
    BlueprintLink,
    BlueprintMember,
    BlueprintNode,
    BlueprintVersion,
    Business,
    BusinessCapability,
    BusinessCategory,
    BusinessRequirement,
    Ecosystem,
    Opportunity,
    User,
)

DEFAULT_CATEGORIES = [
    ("tailoring", "Tailoring & Apparel", "Stitching, garment units, embroidery, and local apparel."),
    ("agriculture", "Agriculture & Produce", "Farming, organic crops, horticulture, and dairy."),
    ("transportation", "Transportation & Logistics", "Local freight, cold-chain, and rural delivery."),
    ("electronics", "Electronics & Repair", "Assembly, solar servicing, and electrical repair."),
    ("manufacturing", "Manufacturing & Crafts", "Small-scale fabrication, woodcraft, and textiles."),
    ("plumbing", "Plumbing & Water Systems", "Irrigation, pipefitting, and water maintenance."),
    ("construction", "Construction & Materials", "Masonry, carpentry, bricks, and rural housing."),
    ("packaging", "Packaging & Labeling", "Eco boxes, woven sacks, pouches, and branding."),
    ("suppliers", "Raw Material Suppliers", "Fabric, yarn, seeds, metal, and bulk inputs."),
    ("distribution", "Distribution & Retail", "Wholesaling, village hubs, and regional reach."),
    ("local-services", "Other Local Services", "Maintenance, bookkeeping, training, and utilities."),
]


def seed_database(db: Session) -> None:
    # Seed categories idempotently
    cat_map: dict[str, BusinessCategory] = {}
    for slug, name, desc in DEFAULT_CATEGORIES:
        cat = db.scalar(select(BusinessCategory).where(BusinessCategory.slug == slug))
        if not cat:
            cat = BusinessCategory(slug=slug, name=name, description=desc)
            db.add(cat)
            db.flush()
        cat_map[slug] = cat

    # Seed realistic demo users ONLY if database has no users yet.
    if db.scalar(select(User.id).limit(1)):
        db.commit()
        return

    demo_pass = hash_password("SevaDemo!2026")
    users = [
        User(
            email="demo@seva.org",
            password_hash=demo_pass,
            full_name="Dheeraj Jayaraj",
            avatar_initials=make_initials("Dheeraj Jayaraj"),
            bio="Community ecosystem builder connecting rural tailoring, farm, and logistics enterprises.",
            location_text="Erode, Tamil Nadu",
            system_role="admin",
            onboarding_status="completed",
            experience_level="experienced",
            interests_json=["Tailoring", "Supply Chains", "Packaging"],
        ),
        User(
            email="lakshmi@seva.org",
            password_hash=demo_pass,
            full_name="Lakshmi Devi",
            avatar_initials="LD",
            bio="Owner of a rural women's tailoring collective supplying school uniforms and cotton apparel.",
            location_text="Erode, Tamil Nadu",
            system_role="user",
            onboarding_status="completed",
            experience_level="experienced",
            interests_json=["Tailoring", "Fabric Supply"],
        ),
        User(
            email="ravi@seva.org",
            password_hash=demo_pass,
            full_name="Ravi Kumar",
            avatar_initials="RK",
            bio="Eco-friendly corrugated box and garment packaging workshop serving nearby districts.",
            location_text="Erode, Tamil Nadu",
            system_role="user",
            onboarding_status="completed",
            experience_level="experienced",
            interests_json=["Packaging", "Logistics"],
        ),
        User(
            email="meena@seva.org",
            password_hash=demo_pass,
            full_name="Meena Farms",
            avatar_initials="MF",
            bio="Natural cotton and turmeric grower collective.",
            location_text="Coimbatore, Tamil Nadu",
            system_role="user",
            onboarding_status="completed",
            experience_level="beginner",
            interests_json=["Agriculture", "Raw Materials"],
        ),
    ]
    for u in users:
        db.add(u)
    db.flush()
    owner, lakshmi, ravi, meena = users

    # Seed businesses
    b_tailor = Business(
        owner_user_id=lakshmi.id,
        name="Kaveri Tailoring Collective",
        category_id=cat_map["tailoring"].id,
        description="18-machine rural tailoring unit producing cotton garments, uniforms, and custom apparel.",
        location_text="Erode Block, Tamil Nadu",
        district="Erode",
        state="Tamil Nadu",
        production_capacity="1,200 garments / week",
        contact_email="lakshmi@seva.org",
        contact_phone="+91-90000-11101",
        verification_status="verified",
    )
    b_fabric = Business(
        owner_user_id=owner.id,
        name="GreenLoom Cotton & Fabric Supply",
        category_id=cat_map["suppliers"].id,
        description="Direct loom-to-unit cotton fabric and woven textile supplier for micro tailoring units.",
        location_text="Erode Textile Park, Tamil Nadu",
        district="Erode",
        state="Tamil Nadu",
        production_capacity="8,000 meters / month",
        contact_email="demo@seva.org",
        contact_phone="+91-90000-11102",
        verification_status="verified",
    )
    b_pack = Business(
        owner_user_id=ravi.id,
        name="Ravi Eco Packaging Works",
        category_id=cat_map["packaging"].id,
        description="Kraft boxes, biodegradable garment sleeves, and custom rural brand labels.",
        location_text="Perundurai, Erode",
        district="Erode",
        state="Tamil Nadu",
        production_capacity="15,000 units / month",
        contact_email="ravi@seva.org",
        contact_phone="+91-90000-11103",
        verification_status="verified",
    )
    b_transport = Business(
        owner_user_id=ravi.id,
        name="Kongu Rural Freight & Delivery",
        category_id=cat_map["transportation"].id,
        description="Scheduled pickup and inter-district cargo vans connecting workshops to town distributors.",
        location_text="Erode Hub, Tamil Nadu",
        district="Erode",
        state="Tamil Nadu",
        production_capacity="4 mini-trucks daily",
        contact_email="ravi@seva.org",
        contact_phone="+91-90000-11104",
        verification_status="unverified",
    )
    b_farm = Business(
        owner_user_id=meena.id,
        name="Meena Organic Cotton & Millet Farm",
        category_id=cat_map["agriculture"].id,
        description="Smallholder cooperative producing chemical-free cotton fiber and regional millets.",
        location_text="Pollachi, Coimbatore",
        district="Coimbatore",
        state="Tamil Nadu",
        production_capacity="6 tonnes / season",
        contact_email="meena@seva.org",
        contact_phone="+91-90000-11105",
        verification_status="unverified",
    )
    db.add_all([b_tailor, b_fabric, b_pack, b_transport, b_farm])
    db.flush()

    caps = [
        (b_tailor.id, "service", "Garment Tailoring", "1,200/week", "₹85–₹160/piece"),
        (b_tailor.id, "product", "Cotton Uniforms", "Bulk orders", "₹420/set"),
        (b_fabric.id, "product", "Organic Cotton Fabric", "8,000 m/month", "₹115/meter"),
        (b_fabric.id, "service", "Fabric Sourcing", "Regional mills", "Custom quote"),
        (b_pack.id, "product", "Eco Packaging Boxes", "15,000/month", "₹14/box"),
        (b_pack.id, "service", "Garment Packaging", "Same-week", "₹9/sleeve"),
        (b_transport.id, "service", "Regional Transportation", "4 vans daily", "₹22/km"),
        (b_farm.id, "product", "Raw Cotton Fiber", "6 tonnes/season", "Market linked"),
        (b_farm.id, "product", "Organic Millets", "Bulk sacks", "₹68/kg"),
    ]
    for biz_id, kind, name, cap_note, price_note in caps:
        db.add(
            BusinessCapability(
                business_id=biz_id,
                kind=kind,
                name=name,
                normalized_key=normalize_key(name),
                capacity_note=cap_note,
                unit_price_note=price_note,
                is_marketplace_listed=True,
            )
        )

    reqs = [
        (b_tailor.id, "material", "Cotton Fabric", "2,000 meters/month", "high"),
        (b_tailor.id, "service", "Eco Packaging Boxes", "4,000 boxes/month", "medium"),
        (b_tailor.id, "service", "Regional Transportation", "Twice weekly", "medium"),
        (b_fabric.id, "material", "Raw Cotton Fiber", "2 tonnes/quarter", "high"),
        (b_farm.id, "service", "Eco Packaging", "Bulk sacks", "low"),
    ]
    for biz_id, kind, name, qty, urg in reqs:
        db.add(
            BusinessRequirement(
                business_id=biz_id,
                kind=kind,
                name=name,
                normalized_key=normalize_key(name),
                quantity_note=qty,
                urgency=urg,
            )
        )

    # Seed two realistic blueprints matching the original SEVA vision
    bp1 = Blueprint(
        creator_user_id=owner.id,
        owner_user_id=owner.id,
        title="Rural Clothing Manufacturing Network",
        description="A connected network of local fabric suppliers, tailoring units, packaging partners and regional logistics.",
        category="Manufacturing",
        visibility="public_proposal",
        status="published",
        current_version_number=1,
    )
    bp2 = Blueprint(
        creator_user_id=meena.id,
        owner_user_id=meena.id,
        title="Community Food Processing Network",
        description="Connecting smallholder millet growers with local milling, eco packaging, and village retail distribution.",
        category="Food & Agriculture",
        visibility="public_proposal",
        status="published",
        current_version_number=1,
    )
    db.add_all([bp1, bp2])
    db.flush()

    for bp, user_id in [(bp1, owner.id), (bp2, meena.id)]:
        db.add(BlueprintMember(blueprint_id=bp.id, user_id=user_id, role="owner", status="active", granted_by_user_id=user_id))

    db.add_all(
        [
            BlueprintNode(
                blueprint_id=bp1.id, client_node_key="business-1", node_type="business",
                label="GreenLoom Fabric Supply", description="Raw cotton fabric sourcing and loom supply",
                position_x=80, position_y=120, participation_mode="assigned",
                participation_status="accepted", linked_business_id=b_fabric.id,
                participant_name=b_fabric.name, required_capability="Cotton Fabric",
            ),
            BlueprintNode(
                blueprint_id=bp1.id, client_node_key="business-2", node_type="business",
                label="Tailoring Unit", description="Garment stitching and quality checks",
                position_x=360, position_y=120, participation_mode="open",
                participation_status="accepted", linked_business_id=b_tailor.id,
                participant_name=b_tailor.name, required_capability="Garment Tailoring",
            ),
            BlueprintNode(
                blueprint_id=bp1.id, client_node_key="resource-1", node_type="resource",
                label="Eco Packaging", description="Biodegradable sleeves and shipping boxes",
                position_x=640, position_y=120, participation_mode="open",
                participation_status="proposed", required_capability="Eco Packaging Boxes",
            ),
            BlueprintNode(
                blueprint_id=bp1.id, client_node_key="service-1", node_type="service",
                label="Regional Transportation", description="Weekly pickup and district distribution",
                position_x=360, position_y=320, participation_mode="open",
                participation_status="proposed", required_capability="Regional Transportation",
            ),
            BlueprintEdge(
                blueprint_id=bp1.id, client_edge_key="e1", source_node_key="business-1",
                target_node_key="business-2", relationship_type="supplies", label="Cotton fabric",
            ),
            BlueprintEdge(
                blueprint_id=bp1.id, client_edge_key="e2", source_node_key="business-2",
                target_node_key="resource-1", relationship_type="depends_on", label="Packed orders",
            ),
            BlueprintEdge(
                blueprint_id=bp1.id, client_edge_key="e3", source_node_key="resource-1",
                target_node_key="service-1", relationship_type="delivers_to", label="Dispatch",
            ),
            BlueprintNode(
                blueprint_id=bp2.id, client_node_key="farm-1", node_type="business",
                label="Millet Grower Cooperative", description="Primary harvest and raw fiber source",
                position_x=100, position_y=150, participation_mode="assigned",
                participation_status="accepted", linked_business_id=b_farm.id,
                participant_name=b_farm.name, required_capability="Raw Cotton Fiber",
            ),
            BlueprintNode(
                blueprint_id=bp2.id, client_node_key="mill-1", node_type="proposed",
                label="Local Processing Mill", description="Proposed shared grain milling facility",
                position_x=390, position_y=150, participation_mode="open",
                participation_status="proposed", required_capability="Grain Processing",
            ),
            BlueprintEdge(
                blueprint_id=bp2.id, client_edge_key="ef1", source_node_key="farm-1",
                target_node_key="mill-1", relationship_type="supplies", label="Harvest input",
            ),
        ]
    )
    db.flush()

    for bp, author in [(bp1, owner), (bp2, meena)]:
        snap = {
            "title": bp.title,
            "description": bp.description,
            "category": bp.category,
            "nodes": [
                {
                    "id": n.client_node_key, "type": n.node_type,
                    "position_x": n.position_x, "position_y": n.position_y,
                    "label": n.label, "description": n.description,
                    "participation_mode": n.participation_mode,
                    "participation_status": n.participation_status,
                    "linked_business_id": n.linked_business_id,
                    "participant_name": n.participant_name,
                    "participant_email": n.participant_email,
                    "required_capability": n.required_capability,
                    "metadata": {},
                }
                for n in bp.nodes
            ],
            "edges": [
                {
                    "id": e.client_edge_key, "source": e.source_node_key,
                    "target": e.target_node_key, "relationship_type": e.relationship_type,
                    "label": e.label, "metadata": {},
                }
                for e in bp.edges
            ],
        }
        ver = BlueprintVersion(
            blueprint_id=bp.id, version_number=1, author_user_id=author.id,
            commit_message="Initial published ecosystem proposal",
            change_summary_json={"nodes_added": len(bp.nodes), "nodes_removed": 0, "nodes_modified": 0, "edges_added": len(bp.edges), "edges_removed": 0, "title_changed": False},
            snapshot_json=snap, is_published=True,
        )
        db.add(ver)
        db.flush()
        bp.published_version_id = ver.id

    # Seed Opportunities
    db.add_all(
        [
            Opportunity(
                owner_user_id=lakshmi.id,
                business_id=b_tailor.id,
                blueprint_id=bp1.id,
                category="supplier",
                title="Seeking Eco Packaging Partner for Weekly Garment Dispatch",
                description="Our tailoring collective needs 4,000 recyclable sleeves and kraft cartons monthly with consistent lead times.",
                requirements_json=["Eco Packaging Boxes", "Garment Sleeves", "Weekly Delivery"],
                location_text="Erode, Tamil Nadu",
                capacity_needed="4,000 units/month",
                status="open",
            ),
            Opportunity(
                owner_user_id=owner.id,
                business_id=b_fabric.id,
                blueprint_id=bp1.id,
                category="transport",
                title="Regular Inter-District Van Contract (Erode – Coimbatore)",
                description="Looking for a reliable rural transporter for twice-weekly cotton fabric and finished garment pickups.",
                requirements_json=["Regional Transportation", "Covered Cargo Van"],
                location_text="Erode – Coimbatore corridor",
                capacity_needed="2 trips/week",
                status="open",
            ),
            Opportunity(
                owner_user_id=meena.id,
                business_id=b_farm.id,
                blueprint_id=bp2.id,
                category="collaborator",
                title="Partner Needed for Shared Village Millet Processing Unit",
                description="Seeking co-entrepreneurs or equipment owners to join our farm-to-retail millet processing blueprint.",
                requirements_json=["Milling Equipment", "Food Safety License"],
                location_text="Pollachi, Coimbatore",
                capacity_needed="1 tonne/week",
                status="open",
            ),
        ]
    )

    # Seed Ecosystem linking the two blueprints
    eco = Ecosystem(
        owner_user_id=owner.id,
        title="Western Tamil Nadu Rural Textile & Agro Chain",
        description="A macro ecosystem connecting primary organic fiber growers with textile sourcing, tailoring, packaging, and regional logistics.",
        visibility="public",
    )
    db.add(eco)
    db.flush()
    db.add(
        BlueprintLink(
            ecosystem_id=eco.id,
            source_blueprint_id=bp2.id,
            target_blueprint_id=bp1.id,
            relationship_type="supplies",
            label="Raw cotton fiber supply",
            status="active",
            created_by_user_id=owner.id,
        )
    )
    db.commit()

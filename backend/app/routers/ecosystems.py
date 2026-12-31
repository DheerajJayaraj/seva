from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import can_view_blueprint, get_current_user, get_optional_user, resolve_blueprint_role
from app.core.events import create_notification, log_audit
from app.models import Blueprint, BlueprintLink, Ecosystem, User
from app.schemas import BlueprintLinkCreateRequest, BlueprintLinkRespondRequest, EcosystemCreateRequest

router = APIRouter(prefix="/api/ecosystems", tags=["ecosystems"])


def _safe_blueprint_node(db: Session, bp: Blueprint | None, user: User | None) -> dict:
    if not bp:
        return {"id": "unknown", "title": "Unavailable Blueprint", "category": "", "restricted": True}
    if not can_view_blueprint(db, bp, user):
        # Respect individual blueprint privacy in ecosystem views.
        return {
            "id": bp.id,
            "title": "Private Blueprint",
            "category": "Restricted",
            "status": "private",
            "node_count": 0,
            "restricted": True,
        }
    return {
        "id": bp.id,
        "title": bp.title,
        "category": bp.category,
        "status": bp.status,
        "visibility": bp.visibility,
        "node_count": len(bp.nodes),
        "owner_name": (db.get(User, bp.owner_user_id).full_name if db.get(User, bp.owner_user_id) else "Unknown"),
        "restricted": False,
    }


@router.get("")
def list_ecosystems(
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_user),
):
    stmt = select(Ecosystem)
    if user:
        stmt = stmt.where(or_(Ecosystem.visibility == "public", Ecosystem.owner_user_id == user.id))
    else:
        stmt = stmt.where(Ecosystem.visibility == "public")
    ecosystems = db.scalars(stmt.order_by(Ecosystem.updated_at.desc())).all()

    out = []
    for eco in ecosystems:
        links = db.scalars(
            select(BlueprintLink).where(BlueprintLink.ecosystem_id == eco.id)
        ).all()
        bp_ids: set[str] = set()
        for l in links:
            bp_ids.add(l.source_blueprint_id)
            bp_ids.add(l.target_blueprint_id)
        out.append(
            {
                "id": eco.id,
                "title": eco.title,
                "description": eco.description,
                "visibility": eco.visibility,
                "owner_user_id": eco.owner_user_id,
                "blueprint_count": len(bp_ids),
                "link_count": len(links),
                "created_at": eco.created_at.isoformat(),
            }
        )
    return out


@router.post("", status_code=status.HTTP_201_CREATED)
def create_ecosystem(
    payload: EcosystemCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    eco = Ecosystem(
        owner_user_id=user.id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        visibility=payload.visibility,
    )
    db.add(eco)
    db.flush()
    log_audit(
        db,
        actor_user_id=user.id,
        action="ecosystem.created",
        resource_type="ecosystem",
        resource_id=eco.id,
    )
    db.commit()
    db.refresh(eco)
    return {
        "id": eco.id,
        "title": eco.title,
        "description": eco.description,
        "visibility": eco.visibility,
    }


@router.get("/{ecosystem_id}")
def get_ecosystem_graph(
    ecosystem_id: str,
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_user),
):
    eco = db.get(Ecosystem, ecosystem_id)
    if not eco:
        raise HTTPException(status_code=404, detail="Ecosystem not found.")
    if eco.visibility == "private" and (not user or (eco.owner_user_id != user.id and user.system_role != "admin")):
        raise HTTPException(status_code=404, detail="Ecosystem not found.")

    links = db.scalars(
        select(BlueprintLink).where(BlueprintLink.ecosystem_id == eco.id)
    ).all()

    bp_map: dict[str, dict] = {}
    visible_links = []
    inbound_count: dict[str, int] = {}
    outbound_count: dict[str, int] = {}

    for l in links:
        src = db.get(Blueprint, l.source_blueprint_id)
        tgt = db.get(Blueprint, l.target_blueprint_id)
        bp_map[l.source_blueprint_id] = _safe_blueprint_node(db, src, user)
        bp_map[l.target_blueprint_id] = _safe_blueprint_node(db, tgt, user)

        # Only expose pending links to owners involved.
        if l.status == "pending":
            src_role = resolve_blueprint_role(db, src, user) if src else None
            tgt_role = resolve_blueprint_role(db, tgt, user) if tgt else None
            if not (src_role == "owner" or tgt_role == "owner"):
                continue

        visible_links.append(
            {
                "id": l.id,
                "source_blueprint_id": l.source_blueprint_id,
                "source_title": bp_map[l.source_blueprint_id]["title"],
                "target_blueprint_id": l.target_blueprint_id,
                "target_title": bp_map[l.target_blueprint_id]["title"],
                "relationship_type": l.relationship_type,
                "label": l.label,
                "status": l.status,
                "can_approve": bool(
                    user and tgt and tgt.owner_user_id == user.id and l.status == "pending"
                ),
            }
        )
        if l.status == "active":
            outbound_count[l.source_blueprint_id] = outbound_count.get(l.source_blueprint_id, 0) + 1
            inbound_count[l.target_blueprint_id] = inbound_count.get(l.target_blueprint_id, 0) + 1

    # Scaling insights (Phase 9.6)
    insights = []
    for bp_id, node in bp_map.items():
        if node.get("restricted"):
            continue
        if inbound_count.get(bp_id, 0) == 0 and outbound_count.get(bp_id, 0) > 0:
            insights.append(f"'{node['title']}' acts as an upstream origin/supplier in this chain.")
        if inbound_count.get(bp_id, 0) > 0 and outbound_count.get(bp_id, 0) == 0:
            insights.append(f"'{node['title']}' is a downstream consumer/distributor endpoint.")
        if outbound_count.get(bp_id, 0) >= 2:
            insights.append(f"Bottleneck watch: '{node['title']}' supplies {outbound_count[bp_id]} downstream blueprints.")
    if not insights:
        insights.append("Link published blueprints (e.g., farm → processor → packaging → distributor) to reveal chain insights.")

    return {
        "id": eco.id,
        "title": eco.title,
        "description": eco.description,
        "visibility": eco.visibility,
        "owner_user_id": eco.owner_user_id,
        "blueprints": list(bp_map.values()),
        "links": visible_links,
        "insights": insights,
    }


@router.post("/links", status_code=status.HTTP_201_CREATED)
def create_blueprint_link(
    payload: BlueprintLinkCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.source_blueprint_id == payload.target_blueprint_id:
        raise HTTPException(status_code=400, detail="Cannot link a blueprint to itself.")
    src = db.get(Blueprint, payload.source_blueprint_id)
    tgt = db.get(Blueprint, payload.target_blueprint_id)
    if not src or not tgt:
        raise HTTPException(status_code=404, detail="Source or target blueprint not found.")
    if not can_view_blueprint(db, src, user) or not can_view_blueprint(db, tgt, user):
        raise HTTPException(status_code=403, detail="You do not have access to link these blueprints.")
    if src.owner_user_id != user.id and user.system_role != "admin":
        raise HTTPException(status_code=403, detail="Only the source blueprint owner can propose an outgoing link.")

    # Auto-activate only if same owner owns both blueprints; otherwise target owner must approve.
    initial_status = "active" if tgt.owner_user_id == user.id else "pending"
    link = BlueprintLink(
        ecosystem_id=payload.ecosystem_id,
        source_blueprint_id=src.id,
        source_node_key=payload.source_node_key,
        target_blueprint_id=tgt.id,
        target_node_key=payload.target_node_key,
        relationship_type=payload.relationship_type,
        label=payload.label.strip(),
        status=initial_status,
        created_by_user_id=user.id,
    )
    db.add(link)
    db.flush()
    if initial_status == "pending":
        create_notification(
            db,
            user_id=tgt.owner_user_id,
            kind="blueprint_link_request",
            title=f"Ecosystem link request from '{src.title}'",
            body=f"Wants to connect to '{tgt.title}' ({payload.relationship_type}).",
            link_path="/ecosystems",
        )
    log_audit(
        db,
        actor_user_id=user.id,
        action="ecosystem.link_created",
        resource_type="blueprint_link",
        resource_id=link.id,
        metadata={"status": initial_status},
    )
    db.commit()
    return {"id": link.id, "status": link.status}


@router.patch("/links/{link_id}")
def respond_blueprint_link(
    link_id: str,
    payload: BlueprintLinkRespondRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    link = db.get(BlueprintLink, link_id)
    if not link:
        raise HTTPException(status_code=404, detail="Blueprint link not found.")
    src = db.get(Blueprint, link.source_blueprint_id)
    tgt = db.get(Blueprint, link.target_blueprint_id)
    if payload.status == "active":
        if not tgt or (tgt.owner_user_id != user.id and user.system_role != "admin"):
            raise HTTPException(status_code=403, detail="Only the target blueprint owner can approve this link.")
    else:
        allowed = {src.owner_user_id if src else "", tgt.owner_user_id if tgt else ""}
        if user.id not in allowed and user.system_role != "admin":
            raise HTTPException(status_code=403, detail="Not authorized to revoke this link.")
    link.status = payload.status
    db.commit()
    return {"id": link.id, "status": link.status}

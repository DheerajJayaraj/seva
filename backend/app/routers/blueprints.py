import secrets

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import (
    get_blueprint_for_role,
    get_blueprint_for_view,
    get_current_user,
    get_optional_user,
    resolve_blueprint_role,
)
from app.core.events import log_audit
from app.models import (
    Blueprint,
    BlueprintEdge,
    BlueprintMember,
    BlueprintNode,
    BlueprintVersion,
    Business,
    User,
)
from app.schemas import (
    BlueprintCreateRequest,
    BlueprintEdgePayload,
    BlueprintGraphSaveRequest,
    BlueprintNodePayload,
    BlueprintPublishRequest,
    BlueprintVisibilityRequest,
)

router = APIRouter(prefix="/api/blueprints", tags=["blueprints"])


def _snapshot_from_db(bp: Blueprint) -> dict:
    return {
        "title": bp.title,
        "description": bp.description,
        "category": bp.category,
        "nodes": [
            {
                "id": n.client_node_key,
                "type": n.node_type,
                "position_x": n.position_x,
                "position_y": n.position_y,
                "label": n.label,
                "description": n.description,
                "participation_mode": n.participation_mode,
                "participation_status": n.participation_status,
                "linked_business_id": n.linked_business_id,
                "participant_name": n.participant_name,
                "participant_email": n.participant_email,
                "required_capability": n.required_capability,
                "metadata": n.metadata_json or {},
            }
            for n in bp.nodes
        ],
        "edges": [
            {
                "id": e.client_edge_key,
                "source": e.source_node_key,
                "target": e.target_node_key,
                "relationship_type": e.relationship_type,
                "label": e.label,
                "metadata": e.metadata_json or {},
            }
            for e in bp.edges
        ],
    }


def _compute_diff(prev: dict | None, curr: dict) -> dict:
    if not prev:
        return {
            "nodes_added": len(curr.get("nodes", [])),
            "nodes_removed": 0,
            "nodes_modified": 0,
            "edges_added": len(curr.get("edges", [])),
            "edges_removed": 0,
            "title_changed": False,
        }
    prev_nodes = {n["id"]: n for n in prev.get("nodes", [])}
    curr_nodes = {n["id"]: n for n in curr.get("nodes", [])}
    prev_edges = {e["id"]: e for e in prev.get("edges", [])}
    curr_edges = {e["id"]: e for e in curr.get("edges", [])}

    added_n = [k for k in curr_nodes if k not in prev_nodes]
    removed_n = [k for k in prev_nodes if k not in curr_nodes]
    modified_n = [
        k
        for k in curr_nodes
        if k in prev_nodes
        and (
            curr_nodes[k].get("label") != prev_nodes[k].get("label")
            or curr_nodes[k].get("description") != prev_nodes[k].get("description")
            or curr_nodes[k].get("type") != prev_nodes[k].get("type")
            or curr_nodes[k].get("required_capability") != prev_nodes[k].get("required_capability")
        )
    ]
    return {
        "nodes_added": len(added_n),
        "nodes_removed": len(removed_n),
        "nodes_modified": len(modified_n),
        "edges_added": len([k for k in curr_edges if k not in prev_edges]),
        "edges_removed": len([k for k in prev_edges if k not in curr_edges]),
        "title_changed": prev.get("title") != curr.get("title"),
    }


def validate_graph(nodes: list[BlueprintNodePayload], edges: list[BlueprintEdgePayload]) -> list[str]:
    errors: list[str] = []
    node_ids: set[str] = set()
    for n in nodes:
        if n.id in node_ids:
            errors.append(f"Duplicate node ID '{n.id}'.")
        node_ids.add(n.id)
        if not n.label.strip():
            errors.append(f"Node '{n.id}' must have a non-empty label.")

    seen_edges: set[tuple[str, str, str]] = set()
    for e in edges:
        if e.source == e.target:
            errors.append(f"Edge '{e.id}' cannot connect a node to itself.")
        if e.source not in node_ids:
            errors.append(f"Edge '{e.id}' references missing source node '{e.source}'.")
        if e.target not in node_ids:
            errors.append(f"Edge '{e.id}' references missing target node '{e.target}'.")
        sig = (e.source, e.target, e.relationship_type)
        if sig in seen_edges:
            errors.append(f"Duplicate edge between '{e.source}' and '{e.target}' ({e.relationship_type}).")
        seen_edges.add(sig)
    return errors


def _serialize_summary(db: Session, bp: Blueprint, role: str | None) -> dict:
    owner = db.get(User, bp.owner_user_id)
    members_count = len(
        db.scalars(
            select(BlueprintMember.id).where(
                BlueprintMember.blueprint_id == bp.id,
                BlueprintMember.status == "active",
            )
        ).all()
    )
    return {
        "id": bp.id,
        "title": bp.title,
        "description": bp.description,
        "category": bp.category,
        "visibility": bp.visibility,
        "status": bp.status,
        "owner_user_id": bp.owner_user_id,
        "owner_name": owner.full_name if owner else "Unknown",
        "creator_user_id": bp.creator_user_id,
        "current_version_number": bp.current_version_number,
        "published_version_id": bp.published_version_id,
        "node_count": len(bp.nodes),
        "edge_count": len(bp.edges),
        "member_count": members_count,
        "user_role": role or "public_viewer",
        "share_token": bp.share_token if role in {"owner", "admin"} else None,
        "updated_at": bp.updated_at.isoformat(),
        "created_at": bp.created_at.isoformat(),
    }


def _replace_graph(
    db: Session,
    bp: Blueprint,
    nodes: list[BlueprintNodePayload],
    edges: list[BlueprintEdgePayload],
) -> None:
    existing_nodes = {n.client_node_key: n for n in bp.nodes}
    incoming_node_keys = {n.id for n in nodes}

    for key, obj in list(existing_nodes.items()):
        if key not in incoming_node_keys:
            db.delete(obj)
    for n in nodes:
        biz_id = n.linked_business_id if (n.linked_business_id and db.get(Business, n.linked_business_id)) else None
        if n.id in existing_nodes:
            obj = existing_nodes[n.id]
            obj.node_type = n.type
            obj.label = n.label.strip()
            obj.description = n.description.strip()
            obj.position_x = n.position_x
            obj.position_y = n.position_y
            obj.participation_mode = n.participation_mode
            obj.participation_status = n.participation_status
            obj.linked_business_id = biz_id
            obj.participant_name = n.participant_name.strip()
            obj.participant_email = n.participant_email.strip()
            obj.required_capability = n.required_capability.strip()
            obj.metadata_json = n.metadata or {}
        else:
            db.add(
                BlueprintNode(
                    blueprint_id=bp.id,
                    client_node_key=n.id,
                    node_type=n.type,
                    label=n.label.strip(),
                    description=n.description.strip(),
                    position_x=n.position_x,
                    position_y=n.position_y,
                    participation_mode=n.participation_mode,
                    participation_status=n.participation_status,
                    linked_business_id=biz_id,
                    participant_name=n.participant_name.strip(),
                    participant_email=n.participant_email.strip(),
                    required_capability=n.required_capability.strip(),
                    metadata_json=n.metadata or {},
                )
            )

    for old_edge in list(bp.edges):
        db.delete(old_edge)
    db.flush()

    for e in edges:
        db.add(
            BlueprintEdge(
                blueprint_id=bp.id,
                client_edge_key=e.id,
                source_node_key=e.source,
                target_node_key=e.target,
                relationship_type=e.relationship_type,
                label=e.label.strip(),
                metadata_json=e.metadata or {},
            )
        )
    db.flush()


@router.get("")
def list_blueprints(
    scope: str = Query(default="mine"),
    q: str = Query(default=""),
    category: str = Query(default=""),
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_user),
):
    if scope == "public":
        stmt = select(Blueprint).where(
            Blueprint.visibility == "public_proposal",
            Blueprint.status == "published",
        )
    elif scope == "shared":
        if not user:
            raise HTTPException(status_code=401, detail="Authentication required.")
        member_bp_ids = select(BlueprintMember.blueprint_id).where(
            BlueprintMember.user_id == user.id,
            BlueprintMember.status == "active",
        )
        stmt = select(Blueprint).where(
            Blueprint.id.in_(member_bp_ids),
            Blueprint.owner_user_id != user.id,
        )
    else:
        if not user:
            raise HTTPException(status_code=401, detail="Authentication required.")
        member_bp_ids = select(BlueprintMember.blueprint_id).where(
            BlueprintMember.user_id == user.id,
            BlueprintMember.status == "active",
        )
        stmt = select(Blueprint).where(
            or_(Blueprint.owner_user_id == user.id, Blueprint.id.in_(member_bp_ids))
        )

    if category.strip():
        stmt = stmt.where(Blueprint.category.ilike(f"%{category.strip()}%"))

    rows = db.scalars(stmt.order_by(Blueprint.updated_at.desc())).all()
    q_norm = q.strip().lower()
    out = []
    for bp in rows:
        if q_norm and q_norm not in f"{bp.title} {bp.description} {bp.category}".lower():
            continue
        role = resolve_blueprint_role(db, bp, user)
        out.append(_serialize_summary(db, bp, role))
    return out


@router.post("", status_code=status.HTTP_201_CREATED)
def create_blueprint(
    payload: BlueprintCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    errors = validate_graph(payload.nodes, payload.edges)
    if errors:
        raise HTTPException(status_code=422, detail={"message": "Invalid blueprint graph.", "errors": errors})

    bp = Blueprint(
        creator_user_id=user.id,
        owner_user_id=user.id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        category=payload.category.strip() or "General",
        visibility=payload.visibility,
        status="draft",
        current_version_number=1,
        share_token=secrets.token_urlsafe(18) if payload.visibility == "shared_link" else None,
    )
    db.add(bp)
    db.flush()

    db.add(
        BlueprintMember(
            blueprint_id=bp.id,
            user_id=user.id,
            role="owner",
            status="active",
            granted_by_user_id=user.id,
        )
    )
    _replace_graph(db, bp, payload.nodes, payload.edges)
    db.refresh(bp)

    snap = _snapshot_from_db(bp)
    ver = BlueprintVersion(
        blueprint_id=bp.id,
        version_number=1,
        author_user_id=user.id,
        commit_message="Initial blueprint draft",
        change_summary_json=_compute_diff(None, snap),
        snapshot_json=snap,
        is_published=False,
    )
    db.add(ver)
    log_audit(
        db,
        actor_user_id=user.id,
        action="blueprint.created",
        resource_type="blueprint",
        resource_id=bp.id,
        metadata={"title": bp.title, "visibility": bp.visibility},
    )
    db.commit()
    db.refresh(bp)
    return {**_serialize_summary(db, bp, "owner"), **snap}


@router.get("/{blueprint_id}")
def get_blueprint(
    blueprint_id: str,
    share_token: str | None = Query(default=None),
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_user),
):
    bp, role = get_blueprint_for_view(db, blueprint_id, user, share_token=share_token)
    snap = _snapshot_from_db(bp)
    # Strip participant emails for non-collaborators viewing public proposals.
    if role in {"public_viewer", "link_viewer"}:
        for n in snap["nodes"]:
            n["participant_email"] = ""
    return {**_serialize_summary(db, bp, role), **snap}


@router.put("/{blueprint_id}/graph")
def save_blueprint_graph(
    blueprint_id: str,
    payload: BlueprintGraphSaveRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    bp, role = get_blueprint_for_role(db, blueprint_id, user, min_role="editor")
    errors = validate_graph(payload.nodes, payload.edges)
    if errors:
        raise HTTPException(status_code=422, detail={"message": "Invalid blueprint graph.", "errors": errors})

    prev_ver = db.scalar(
        select(BlueprintVersion)
        .where(BlueprintVersion.blueprint_id == bp.id)
        .order_by(BlueprintVersion.version_number.desc())
    )
    prev_snap = prev_ver.snapshot_json if prev_ver else None

    if payload.title is not None:
        bp.title = payload.title.strip()
    if payload.description is not None:
        bp.description = payload.description.strip()
    if payload.category is not None:
        bp.category = payload.category.strip()

    _replace_graph(db, bp, payload.nodes, payload.edges)
    db.refresh(bp)

    next_num = (bp.current_version_number or 0) + 1
    bp.current_version_number = next_num
    curr_snap = _snapshot_from_db(bp)
    ver = BlueprintVersion(
        blueprint_id=bp.id,
        version_number=next_num,
        author_user_id=user.id,
        commit_message=payload.commit_message.strip() or f"Revision v{next_num}",
        change_summary_json=_compute_diff(prev_snap, curr_snap),
        snapshot_json=curr_snap,
        is_published=False,
    )
    db.add(ver)
    log_audit(
        db,
        actor_user_id=user.id,
        action="blueprint.version_saved",
        resource_type="blueprint",
        resource_id=bp.id,
        metadata={"version_number": next_num, "commit_message": ver.commit_message},
    )
    db.commit()
    db.refresh(bp)
    return {**_serialize_summary(db, bp, role), **curr_snap}


@router.post("/{blueprint_id}/validate")
def validate_blueprint(
    blueprint_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    bp, _ = get_blueprint_for_view(db, blueprint_id, user)
    warnings = []
    connected = set()
    for e in bp.edges:
        connected.add(e.source_node_key)
        connected.add(e.target_node_key)

    for n in bp.nodes:
        if len(bp.nodes) > 1 and n.client_node_key not in connected:
            warnings.append({"node_id": n.client_node_key, "message": f"'{n.label}' is not connected to any other module."})
        if n.node_type in {"service", "resource", "proposed"} and not n.linked_business_id:
            warnings.append({"node_id": n.client_node_key, "message": f"'{n.label}' does not yet have a fulfilling business linked."})
        if not n.description.strip():
            warnings.append({"node_id": n.client_node_key, "message": f"'{n.label}' is missing a description."})

    return {
        "valid": len(bp.nodes) > 0,
        "node_count": len(bp.nodes),
        "edge_count": len(bp.edges),
        "warnings": warnings,
    }


@router.patch("/{blueprint_id}/visibility")
def update_visibility(
    blueprint_id: str,
    payload: BlueprintVisibilityRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    bp, role = get_blueprint_for_role(db, blueprint_id, user, min_role="owner")
    bp.visibility = payload.visibility
    if payload.visibility == "shared_link" and (not bp.share_token or payload.regenerate_share_token):
        bp.share_token = secrets.token_urlsafe(18)
    log_audit(
        db,
        actor_user_id=user.id,
        action="blueprint.visibility_changed",
        resource_type="blueprint",
        resource_id=bp.id,
        metadata={"visibility": bp.visibility},
    )
    db.commit()
    db.refresh(bp)
    return _serialize_summary(db, bp, role)


@router.post("/{blueprint_id}/publish")
def publish_blueprint(
    blueprint_id: str,
    payload: BlueprintPublishRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    bp, role = get_blueprint_for_role(db, blueprint_id, user, min_role="owner")
    if len(bp.nodes) == 0:
        raise HTTPException(status_code=400, detail="Add at least one node before publishing.")

    prev_ver = db.scalar(
        select(BlueprintVersion)
        .where(BlueprintVersion.blueprint_id == bp.id)
        .order_by(BlueprintVersion.version_number.desc())
    )
    snap = _snapshot_from_db(bp)
    next_num = (bp.current_version_number or 0) + 1
    ver = BlueprintVersion(
        blueprint_id=bp.id,
        version_number=next_num,
        author_user_id=user.id,
        commit_message=payload.commit_message.strip() or f"Published v{next_num}",
        change_summary_json=_compute_diff(prev_ver.snapshot_json if prev_ver else None, snap),
        snapshot_json=snap,
        is_published=True,
    )
    db.add(ver)
    db.flush()

    bp.current_version_number = next_num
    bp.published_version_id = ver.id
    bp.status = "published"
    bp.visibility = payload.visibility
    if payload.visibility == "shared_link" and not bp.share_token:
        bp.share_token = secrets.token_urlsafe(18)

    log_audit(
        db,
        actor_user_id=user.id,
        action="blueprint.published",
        resource_type="blueprint",
        resource_id=bp.id,
        metadata={"version_number": next_num, "visibility": bp.visibility},
    )
    db.commit()
    db.refresh(bp)
    return _serialize_summary(db, bp, role)


@router.get("/{blueprint_id}/versions")
def list_versions(
    blueprint_id: str,
    share_token: str | None = Query(default=None),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    bp, role = get_blueprint_for_view(db, blueprint_id, user, share_token=share_token)
    versions = db.scalars(
        select(BlueprintVersion)
        .where(BlueprintVersion.blueprint_id == bp.id)
        .order_by(BlueprintVersion.version_number.desc())
    ).all()
    out = []
    for v in versions:
        author = db.get(User, v.author_user_id) if v.author_user_id else None
        out.append(
            {
                "id": v.id,
                "version_number": v.version_number,
                "author_name": author.full_name if author else "System",
                "commit_message": v.commit_message,
                "change_summary": v.change_summary_json or {},
                "is_published": v.is_published,
                "is_current_published": bp.published_version_id == v.id,
                "created_at": v.created_at.isoformat(),
                "can_restore": role in {"owner", "admin", "editor"},
            }
        )
    return out


@router.post("/{blueprint_id}/versions/{version_id}/restore")
def restore_version(
    blueprint_id: str,
    version_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    bp, role = get_blueprint_for_role(db, blueprint_id, user, min_role="editor")
    target = db.get(BlueprintVersion, version_id)
    if not target or target.blueprint_id != bp.id:
        raise HTTPException(status_code=404, detail="Version not found.")

    snap = target.snapshot_json
    nodes = [BlueprintNodePayload(**n) for n in snap.get("nodes", [])]
    edges = [BlueprintEdgePayload(**e) for e in snap.get("edges", [])]

    prev_ver = db.scalar(
        select(BlueprintVersion)
        .where(BlueprintVersion.blueprint_id == bp.id)
        .order_by(BlueprintVersion.version_number.desc())
    )
    bp.title = snap.get("title", bp.title)
    bp.description = snap.get("description", bp.description)
    bp.category = snap.get("category", bp.category)
    _replace_graph(db, bp, nodes, edges)
    db.refresh(bp)

    # Immutable Git-style history: restoring creates a NEW revision, never overwrites history.
    next_num = (bp.current_version_number or 0) + 1
    bp.current_version_number = next_num
    new_snap = _snapshot_from_db(bp)
    ver = BlueprintVersion(
        blueprint_id=bp.id,
        version_number=next_num,
        author_user_id=user.id,
        commit_message=f"Restored content from v{target.version_number}",
        change_summary_json=_compute_diff(prev_ver.snapshot_json if prev_ver else None, new_snap),
        snapshot_json=new_snap,
        is_published=False,
    )
    db.add(ver)
    log_audit(
        db,
        actor_user_id=user.id,
        action="blueprint.version_restored",
        resource_type="blueprint",
        resource_id=bp.id,
        metadata={"from_version": target.version_number, "new_version": next_num},
    )
    db.commit()
    db.refresh(bp)
    return {**_serialize_summary(db, bp, role), **new_snap}


@router.delete("/{blueprint_id}")
def delete_blueprint(
    blueprint_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    bp, _ = get_blueprint_for_role(db, blueprint_id, user, min_role="owner")
    log_audit(
        db,
        actor_user_id=user.id,
        action="blueprint.deleted",
        resource_type="blueprint",
        resource_id=bp.id,
        metadata={"title": bp.title},
    )
    db.delete(bp)
    db.commit()
    return {"ok": True}

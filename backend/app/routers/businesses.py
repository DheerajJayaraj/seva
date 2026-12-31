from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import (
    get_business_or_404,
    get_current_user,
    get_optional_user,
    require_business_owner,
)
from app.core.events import create_notification, log_audit
from app.core.security import normalize_key
from app.models import (
    Business,
    BusinessCapability,
    BusinessCategory,
    BusinessConnection,
    BusinessRequirement,
    User,
)
from app.schemas import (
    BusinessCreateRequest,
    BusinessUpdateRequest,
    CapabilityIn,
    ConnectionRequest,
    ConnectionRespondRequest,
    RequirementIn,
)

router = APIRouter(prefix="/api", tags=["businesses"])


def _serialize_business(
    db: Session,
    business: Business,
    *,
    include_private_contact: bool = False,
) -> dict:
    owner = db.get(User, business.owner_user_id)
    category_name = business.custom_category
    if business.category_id:
        cat = db.get(BusinessCategory, business.category_id)
        if cat:
            category_name = cat.name

    return {
        "id": business.id,
        "owner_user_id": business.owner_user_id,
        "owner_name": owner.full_name if owner else "Unknown",
        "name": business.name,
        "category_id": business.category_id,
        "category_name": category_name or "Local Service",
        "custom_category": business.custom_category,
        "description": business.description,
        "location_text": business.location_text,
        "district": business.district,
        "state": business.state,
        "production_capacity": business.production_capacity,
        "contact_email": business.contact_email if include_private_contact else "",
        "contact_phone": business.contact_phone if include_private_contact else "",
        "has_contact_info": bool(business.contact_email or business.contact_phone),
        "verification_status": business.verification_status,
        "capabilities": [
            {
                "id": c.id,
                "kind": c.kind,
                "name": c.name,
                "capacity_note": c.capacity_note,
                "unit_price_note": c.unit_price_note,
                "is_marketplace_listed": c.is_marketplace_listed,
            }
            for c in business.capabilities
        ],
        "requirements": [
            {
                "id": r.id,
                "kind": r.kind,
                "name": r.name,
                "quantity_note": r.quantity_note,
                "urgency": r.urgency,
            }
            for r in business.requirements
        ],
        "created_at": business.created_at.isoformat(),
        "updated_at": business.updated_at.isoformat(),
    }


@router.get("/categories")
def list_categories(db: Session = Depends(get_db)):
    cats = db.scalars(select(BusinessCategory).order_by(BusinessCategory.name.asc())).all()
    return [
        {"id": c.id, "slug": c.slug, "name": c.name, "description": c.description}
        for c in cats
    ]


@router.get("/businesses")
def list_businesses(
    q: str = Query(default=""),
    category: str = Query(default=""),
    district: str = Query(default=""),
    verified_only: bool = Query(default=False),
    mine: bool = Query(default=False),
    capability: str = Query(default=""),
    requirement: str = Query(default=""),
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_user),
):
    stmt = select(Business).where(Business.is_active.is_(True))
    if mine:
        if not user:
            raise HTTPException(status_code=401, detail="Authentication required.")
        stmt = stmt.where(Business.owner_user_id == user.id)
    if verified_only:
        stmt = stmt.where(Business.verification_status == "verified")
    if district.strip():
        stmt = stmt.where(Business.district.ilike(f"%{district.strip()}%"))
    if category.strip():
        cat = db.scalar(
            select(BusinessCategory).where(
                or_(
                    BusinessCategory.slug == category.strip().lower(),
                    BusinessCategory.id == category.strip(),
                    BusinessCategory.name.ilike(category.strip()),
                )
            )
        )
        if cat:
            stmt = stmt.where(Business.category_id == cat.id)
        else:
            stmt = stmt.where(Business.custom_category.ilike(f"%{category.strip()}%"))

    businesses = db.scalars(stmt.order_by(Business.updated_at.desc())).all()

    q_norm = normalize_key(q)
    cap_norm = normalize_key(capability)
    req_norm = normalize_key(requirement)
    results = []
    for biz in businesses:
        if q_norm:
            haystack = " ".join(
                [
                    biz.name,
                    biz.description,
                    biz.location_text,
                    biz.district,
                    biz.state,
                    biz.custom_category,
                    " ".join(c.name for c in biz.capabilities),
                    " ".join(r.name for r in biz.requirements),
                ]
            ).lower()
            if q_norm not in haystack:
                continue
        if cap_norm and not any(cap_norm in c.normalized_key for c in biz.capabilities):
            continue
        if req_norm and not any(req_norm in r.normalized_key for r in biz.requirements):
            continue

        is_owner = bool(user and (user.id == biz.owner_user_id or user.system_role == "admin"))
        results.append(_serialize_business(db, biz, include_private_contact=is_owner or bool(user)))
    return results


@router.post("/businesses", status_code=status.HTTP_201_CREATED)
def create_business(
    payload: BusinessCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.category_id and not db.get(BusinessCategory, payload.category_id):
        raise HTTPException(status_code=400, detail="Selected category does not exist.")

    biz = Business(
        owner_user_id=user.id,
        name=payload.name.strip(),
        category_id=payload.category_id,
        custom_category=payload.custom_category.strip(),
        description=payload.description.strip(),
        location_text=payload.location_text.strip(),
        district=payload.district.strip(),
        state=payload.state.strip(),
        production_capacity=payload.production_capacity.strip(),
        contact_email=payload.contact_email.strip(),
        contact_phone=payload.contact_phone.strip(),
        verification_status="unverified",
    )
    db.add(biz)
    db.flush()

    for c in payload.capabilities:
        db.add(
            BusinessCapability(
                business_id=biz.id,
                kind=c.kind,
                name=c.name.strip(),
                normalized_key=normalize_key(c.name),
                capacity_note=c.capacity_note.strip(),
                unit_price_note=c.unit_price_note.strip(),
                is_marketplace_listed=c.is_marketplace_listed,
            )
        )
    for r in payload.requirements:
        db.add(
            BusinessRequirement(
                business_id=biz.id,
                kind=r.kind,
                name=r.name.strip(),
                normalized_key=normalize_key(r.name),
                quantity_note=r.quantity_note.strip(),
                urgency=r.urgency,
            )
        )

    log_audit(
        db,
        actor_user_id=user.id,
        action="business.created",
        resource_type="business",
        resource_id=biz.id,
        metadata={"name": biz.name},
    )
    db.commit()
    db.refresh(biz)
    return _serialize_business(db, biz, include_private_contact=True)


@router.get("/businesses/{business_id}")
def get_business(
    business_id: str,
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_user),
):
    biz = get_business_or_404(db, business_id)
    include_contact = bool(user)
    return _serialize_business(db, biz, include_private_contact=include_contact)


@router.patch("/businesses/{business_id}")
def update_business(
    business_id: str,
    payload: BusinessUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    biz = require_business_owner(db, business_id, user)
    data = payload.model_dump(exclude_unset=True)
    if "category_id" in data and data["category_id"] is not None:
        if not db.get(BusinessCategory, data["category_id"]):
            raise HTTPException(status_code=400, detail="Selected category does not exist.")
    for key, value in data.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(biz, key, value)
    log_audit(
        db,
        actor_user_id=user.id,
        action="business.updated",
        resource_type="business",
        resource_id=biz.id,
    )
    db.commit()
    db.refresh(biz)
    return _serialize_business(db, biz, include_private_contact=True)


@router.post("/businesses/{business_id}/capabilities", status_code=201)
def add_capability(
    business_id: str,
    payload: CapabilityIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    biz = require_business_owner(db, business_id, user)
    item = BusinessCapability(
        business_id=biz.id,
        kind=payload.kind,
        name=payload.name.strip(),
        normalized_key=normalize_key(payload.name),
        capacity_note=payload.capacity_note.strip(),
        unit_price_note=payload.unit_price_note.strip(),
        is_marketplace_listed=payload.is_marketplace_listed,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return {
        "id": item.id,
        "kind": item.kind,
        "name": item.name,
        "capacity_note": item.capacity_note,
        "unit_price_note": item.unit_price_note,
        "is_marketplace_listed": item.is_marketplace_listed,
    }


@router.delete("/businesses/{business_id}/capabilities/{cap_id}")
def delete_capability(
    business_id: str,
    cap_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_business_owner(db, business_id, user)
    item = db.get(BusinessCapability, cap_id)
    if not item or item.business_id != business_id:
        raise HTTPException(status_code=404, detail="Capability not found.")
    db.delete(item)
    db.commit()
    return {"ok": True}


@router.post("/businesses/{business_id}/requirements", status_code=201)
def add_requirement(
    business_id: str,
    payload: RequirementIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    biz = require_business_owner(db, business_id, user)
    item = BusinessRequirement(
        business_id=biz.id,
        kind=payload.kind,
        name=payload.name.strip(),
        normalized_key=normalize_key(payload.name),
        quantity_note=payload.quantity_note.strip(),
        urgency=payload.urgency,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return {
        "id": item.id,
        "kind": item.kind,
        "name": item.name,
        "quantity_note": item.quantity_note,
        "urgency": item.urgency,
    }


@router.delete("/businesses/{business_id}/requirements/{req_id}")
def delete_requirement(
    business_id: str,
    req_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_business_owner(db, business_id, user)
    item = db.get(BusinessRequirement, req_id)
    if not item or item.business_id != business_id:
        raise HTTPException(status_code=404, detail="Requirement not found.")
    db.delete(item)
    db.commit()
    return {"ok": True}


# --- Business Connections (Phase 3.5) ---
@router.get("/connections")
def list_connections(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    my_biz_ids = list(
        db.scalars(select(Business.id).where(Business.owner_user_id == user.id)).all()
    )
    if not my_biz_ids:
        return []
    conns = db.scalars(
        select(BusinessConnection).where(
            or_(
                BusinessConnection.requester_business_id.in_(my_biz_ids),
                BusinessConnection.target_business_id.in_(my_biz_ids),
            )
        ).order_by(BusinessConnection.updated_at.desc())
    ).all()
    result = []
    for c in conns:
        req_biz = db.get(Business, c.requester_business_id)
        tgt_biz = db.get(Business, c.target_business_id)
        result.append(
            {
                "id": c.id,
                "requester_business_id": c.requester_business_id,
                "requester_business_name": req_biz.name if req_biz else "Unknown",
                "target_business_id": c.target_business_id,
                "target_business_name": tgt_biz.name if tgt_biz else "Unknown",
                "direction": "outgoing" if c.requester_business_id in my_biz_ids else "incoming",
                "status": c.status,
                "message": c.message,
                "created_at": c.created_at.isoformat(),
            }
        )
    return result


@router.post("/connections", status_code=201)
def request_connection(
    payload: ConnectionRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    req_biz = require_business_owner(db, payload.requester_business_id, user)
    tgt_biz = get_business_or_404(db, payload.target_business_id)
    if req_biz.id == tgt_biz.id:
        raise HTTPException(status_code=400, detail="Cannot connect a business with itself.")

    existing = db.scalar(
        select(BusinessConnection).where(
            or_(
                (BusinessConnection.requester_business_id == req_biz.id)
                & (BusinessConnection.target_business_id == tgt_biz.id),
                (BusinessConnection.requester_business_id == tgt_biz.id)
                & (BusinessConnection.target_business_id == req_biz.id),
            )
        )
    )
    if existing and existing.status in {"pending", "accepted"}:
        raise HTTPException(status_code=409, detail="Connection request already exists.")

    if existing:
        existing.status = "pending"
        existing.message = payload.message.strip()
        existing.requester_business_id = req_biz.id
        existing.target_business_id = tgt_biz.id
        conn = existing
    else:
        conn = BusinessConnection(
            requester_business_id=req_biz.id,
            target_business_id=tgt_biz.id,
            status="pending",
            message=payload.message.strip(),
        )
        db.add(conn)
    db.flush()
    create_notification(
        db,
        user_id=tgt_biz.owner_user_id,
        kind="business_connection_request",
        title=f"Connection request from {req_biz.name}",
        body=payload.message.strip() or f"{req_biz.name} wants to connect with {tgt_biz.name}.",
        link_path="/participants",
    )
    log_audit(
        db,
        actor_user_id=user.id,
        action="connection.requested",
        resource_type="business_connection",
        resource_id=conn.id,
    )
    db.commit()
    return {"id": conn.id, "status": conn.status}


@router.patch("/connections/{conn_id}")
def respond_connection(
    conn_id: str,
    payload: ConnectionRespondRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conn = db.get(BusinessConnection, conn_id)
    if not conn:
        raise HTTPException(status_code=404, detail="Connection not found.")
    req_biz = get_business_or_404(db, conn.requester_business_id)
    tgt_biz = get_business_or_404(db, conn.target_business_id)

    if payload.status in {"accepted", "declined"}:
        if tgt_biz.owner_user_id != user.id and user.system_role != "admin":
            raise HTTPException(status_code=403, detail="Only the receiving business owner can respond.")
    else:
        if user.id not in {req_biz.owner_user_id, tgt_biz.owner_user_id} and user.system_role != "admin":
            raise HTTPException(status_code=403, detail="Not authorized to modify this connection.")

    conn.status = payload.status
    if payload.status == "accepted":
        create_notification(
            db,
            user_id=req_biz.owner_user_id,
            kind="business_connection_accepted",
            title=f"{tgt_biz.name} accepted your connection",
            body=f"{req_biz.name} and {tgt_biz.name} are now connected.",
            link_path=f"/businesses/{tgt_biz.id}",
        )
    log_audit(
        db,
        actor_user_id=user.id,
        action=f"connection.{payload.status}",
        resource_type="business_connection",
        resource_id=conn.id,
    )
    db.commit()
    return {"id": conn.id, "status": conn.status}

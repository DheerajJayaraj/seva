from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_business_or_404, get_current_user
from app.core.events import create_notification
from app.models import (
    Business,
    BusinessCapability,
    BusinessCategory,
    BusinessRequirement,
    MarketplaceEnquiry,
    User,
)
from app.schemas import EnquiryCreateRequest, EnquiryReplyRequest

router = APIRouter(prefix="/api/marketplace", tags=["marketplace"])


@router.get("/listings")
def list_marketplace(
    q: str = Query(default=""),
    kind: str = Query(default=""),
    db: Session = Depends(get_db),
):
    cap_stmt = (
        select(BusinessCapability, Business)
        .join(Business, BusinessCapability.business_id == Business.id)
        .where(
            Business.is_active.is_(True),
            BusinessCapability.is_marketplace_listed.is_(True),
        )
    )
    if kind.strip():
        cap_stmt = cap_stmt.where(BusinessCapability.kind == kind.strip())
    q_norm = q.strip().lower()

    supply_items = []
    for cap, biz in db.execute(cap_stmt).all():
        cat = db.get(BusinessCategory, biz.category_id) if biz.category_id else None
        if q_norm and q_norm not in f"{cap.name} {biz.name} {biz.district} {biz.custom_category}".lower():
            continue
        supply_items.append(
            {
                "id": cap.id,
                "name": cap.name,
                "kind": cap.kind,
                "capacity_note": cap.capacity_note,
                "unit_price_note": cap.unit_price_note,
                "business_id": biz.id,
                "business_name": biz.name,
                "category_name": (cat.name if cat else biz.custom_category or "Local Service"),
                "location_text": biz.location_text or f"{biz.district}, {biz.state}".strip(", "),
                "verification_status": biz.verification_status,
            }
        )

    req_stmt = (
        select(BusinessRequirement, Business)
        .join(Business, BusinessRequirement.business_id == Business.id)
        .where(Business.is_active.is_(True))
    )
    demand_items = []
    for req, biz in db.execute(req_stmt).all():
        if q_norm and q_norm not in f"{req.name} {biz.name} {biz.district}".lower():
            continue
        demand_items.append(
            {
                "id": req.id,
                "name": req.name,
                "kind": req.kind,
                "quantity_note": req.quantity_note,
                "urgency": req.urgency,
                "business_id": biz.id,
                "business_name": biz.name,
                "location_text": biz.location_text or f"{biz.district}, {biz.state}".strip(", "),
            }
        )

    return {"supply": supply_items, "demand": demand_items}


@router.get("/enquiries")
def list_enquiries(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    my_biz_ids = list(
        db.scalars(select(Business.id).where(Business.owner_user_id == user.id)).all()
    )
    rows = db.scalars(
        select(MarketplaceEnquiry)
        .where(
            or_(
                MarketplaceEnquiry.sender_user_id == user.id,
                MarketplaceEnquiry.target_business_id.in_(my_biz_ids) if my_biz_ids else False,
            )
        )
        .order_by(MarketplaceEnquiry.updated_at.desc())
    ).all()
    return [
        {
            "id": e.id,
            "subject": e.subject,
            "message": e.message,
            "quantity_note": e.quantity_note,
            "status": e.status,
            "reply_message": e.reply_message,
            "sender_name": (db.get(User, e.sender_user_id).full_name if db.get(User, e.sender_user_id) else "Unknown"),
            "target_business_id": e.target_business_id,
            "target_business_name": (db.get(Business, e.target_business_id).name if db.get(Business, e.target_business_id) else "Unknown"),
            "is_incoming": e.target_business_id in my_biz_ids,
            "created_at": e.created_at.isoformat(),
        }
        for e in rows
    ]


@router.post("/enquiries", status_code=status.HTTP_201_CREATED)
def create_enquiry(
    payload: EnquiryCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tgt = get_business_or_404(db, payload.target_business_id)
    if tgt.owner_user_id == user.id:
        raise HTTPException(status_code=400, detail="Cannot send a B2B enquiry to your own business.")
    enq = MarketplaceEnquiry(
        sender_user_id=user.id,
        sender_business_id=payload.sender_business_id,
        target_business_id=tgt.id,
        capability_id=payload.capability_id,
        blueprint_id=payload.blueprint_id,
        subject=payload.subject.strip(),
        message=payload.message.strip(),
        quantity_note=payload.quantity_note.strip(),
        status="open",
    )
    db.add(enq)
    db.flush()
    create_notification(
        db,
        user_id=tgt.owner_user_id,
        kind="marketplace_enquiry",
        title=f"New B2B enquiry for {tgt.name}",
        body=payload.subject.strip(),
        link_path="/marketplace",
    )
    db.commit()
    return {"id": enq.id, "status": enq.status}


@router.patch("/enquiries/{enquiry_id}")
def reply_enquiry(
    enquiry_id: str,
    payload: EnquiryReplyRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    enq = db.get(MarketplaceEnquiry, enquiry_id)
    if not enq:
        raise HTTPException(status_code=404, detail="Enquiry not found.")
    tgt = get_business_or_404(db, enq.target_business_id)
    if tgt.owner_user_id != user.id and user.system_role != "admin":
        raise HTTPException(status_code=403, detail="Only the receiving business owner can respond.")
    enq.reply_message = payload.reply_message.strip()
    enq.status = payload.status
    create_notification(
        db,
        user_id=enq.sender_user_id,
        kind="marketplace_reply",
        title=f"Reply from {tgt.name}",
        body=enq.subject,
        link_path="/marketplace",
    )
    db.commit()
    return {"id": enq.id, "status": enq.status}

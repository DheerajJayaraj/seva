from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, get_optional_user
from app.core.events import create_notification, log_audit
from app.models import Blueprint, Business, Opportunity, OpportunityApplication, User
from app.schemas import (
    OpportunityApplicationStatusRequest,
    OpportunityApplyRequest,
    OpportunityCreateRequest,
    OpportunityUpdateRequest,
)

router = APIRouter(prefix="/api/opportunities", tags=["opportunities"])


def _serialize_opp(db: Session, opp: Opportunity, user: User | None) -> dict:
    owner = db.get(User, opp.owner_user_id)
    biz = db.get(Business, opp.business_id) if opp.business_id else None
    bp = db.get(Blueprint, opp.blueprint_id) if opp.blueprint_id else None
    app_count = len(
        db.scalars(
            select(OpportunityApplication.id).where(
                OpportunityApplication.opportunity_id == opp.id
            )
        ).all()
    )
    my_app = None
    if user:
        found = db.scalar(
            select(OpportunityApplication).where(
                OpportunityApplication.opportunity_id == opp.id,
                OpportunityApplication.applicant_user_id == user.id,
            )
        )
        if found:
            my_app = {"id": found.id, "status": found.status}

    return {
        "id": opp.id,
        "owner_user_id": opp.owner_user_id,
        "owner_name": owner.full_name if owner else "Unknown",
        "business_id": opp.business_id,
        "business_name": biz.name if biz else None,
        "blueprint_id": opp.blueprint_id if (bp and (bp.visibility == "public_proposal" or (user and bp.owner_user_id == user.id))) else None,
        "blueprint_title": bp.title if (bp and (bp.visibility == "public_proposal" or (user and bp.owner_user_id == user.id))) else None,
        "category": opp.category,
        "title": opp.title,
        "description": opp.description,
        "requirements": opp.requirements_json or [],
        "location_text": opp.location_text,
        "capacity_needed": opp.capacity_needed,
        "status": opp.status,
        "application_count": app_count,
        "my_application": my_app,
        "is_owner": bool(user and (user.id == opp.owner_user_id or user.system_role == "admin")),
        "created_at": opp.created_at.isoformat(),
        "updated_at": opp.updated_at.isoformat(),
    }


@router.get("")
def list_opportunities(
    q: str = Query(default=""),
    category: str = Query(default=""),
    status_filter: str = Query(default="", alias="status"),
    mine: bool = Query(default=False),
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_user),
):
    stmt = select(Opportunity)
    if mine:
        if not user:
            raise HTTPException(status_code=401, detail="Authentication required.")
        stmt = stmt.where(Opportunity.owner_user_id == user.id)
    if category.strip():
        stmt = stmt.where(Opportunity.category.ilike(category.strip()))
    if status_filter.strip():
        stmt = stmt.where(Opportunity.status == status_filter.strip())

    rows = db.scalars(stmt.order_by(Opportunity.created_at.desc())).all()
    q_norm = q.strip().lower()
    out = []
    for opp in rows:
        if q_norm:
            hay = f"{opp.title} {opp.description} {opp.location_text} {' '.join(opp.requirements_json or [])}".lower()
            if q_norm not in hay:
                continue
        out.append(_serialize_opp(db, opp, user))
    return out


@router.post("", status_code=status.HTTP_201_CREATED)
def create_opportunity(
    payload: OpportunityCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.business_id:
        biz = db.get(Business, payload.business_id)
        if not biz or (biz.owner_user_id != user.id and user.system_role != "admin"):
            raise HTTPException(status_code=403, detail="You can only attach a business you own.")
    if payload.blueprint_id:
        bp = db.get(Blueprint, payload.blueprint_id)
        if not bp or (bp.owner_user_id != user.id and user.system_role != "admin"):
            raise HTTPException(status_code=403, detail="You can only attach a blueprint you own.")

    opp = Opportunity(
        owner_user_id=user.id,
        business_id=payload.business_id,
        blueprint_id=payload.blueprint_id,
        category=payload.category.strip().lower(),
        title=payload.title.strip(),
        description=payload.description.strip(),
        requirements_json=[r.strip() for r in payload.requirements if r.strip()],
        location_text=payload.location_text.strip(),
        capacity_needed=payload.capacity_needed.strip(),
        status="open",
    )
    db.add(opp)
    db.flush()
    log_audit(
        db,
        actor_user_id=user.id,
        action="opportunity.created",
        resource_type="opportunity",
        resource_id=opp.id,
        metadata={"title": opp.title},
    )
    db.commit()
    db.refresh(opp)
    return _serialize_opp(db, opp, user)


@router.get("/{opp_id}")
def get_opportunity(
    opp_id: str,
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_user),
):
    opp = db.get(Opportunity, opp_id)
    if not opp:
        raise HTTPException(status_code=404, detail="Opportunity not found.")
    data = _serialize_opp(db, opp, user)
    if user and (user.id == opp.owner_user_id or user.system_role == "admin"):
        apps = db.scalars(
            select(OpportunityApplication)
            .where(OpportunityApplication.opportunity_id == opp.id)
            .order_by(OpportunityApplication.created_at.desc())
        ).all()
        data["applications"] = [
            {
                "id": a.id,
                "applicant_name": (db.get(User, a.applicant_user_id).full_name if db.get(User, a.applicant_user_id) else "Unknown"),
                "applicant_business_id": a.applicant_business_id,
                "applicant_business_name": (db.get(Business, a.applicant_business_id).name if (a.applicant_business_id and db.get(Business, a.applicant_business_id)) else None),
                "proposal_message": a.proposal_message,
                "status": a.status,
                "created_at": a.created_at.isoformat(),
            }
            for a in apps
        ]
    else:
        data["applications"] = []
    return data


@router.patch("/{opp_id}")
def update_opportunity(
    opp_id: str,
    payload: OpportunityUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    opp = db.get(Opportunity, opp_id)
    if not opp:
        raise HTTPException(status_code=404, detail="Opportunity not found.")
    if opp.owner_user_id != user.id and user.system_role != "admin":
        raise HTTPException(status_code=403, detail="Only the opportunity owner can update it.")
    data = payload.model_dump(exclude_unset=True)
    if "requirements" in data:
        opp.requirements_json = [r.strip() for r in data.pop("requirements") if r.strip()]
    for key, value in data.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(opp, key, value)
    db.commit()
    db.refresh(opp)
    return _serialize_opp(db, opp, user)


@router.post("/{opp_id}/apply", status_code=201)
def apply_opportunity(
    opp_id: str,
    payload: OpportunityApplyRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    opp = db.get(Opportunity, opp_id)
    if not opp:
        raise HTTPException(status_code=404, detail="Opportunity not found.")
    if opp.status != "open":
        raise HTTPException(status_code=400, detail="This opportunity is no longer accepting applications.")
    if opp.owner_user_id == user.id:
        raise HTTPException(status_code=400, detail="You cannot apply to your own opportunity.")
    if payload.applicant_business_id:
        biz = db.get(Business, payload.applicant_business_id)
        if not biz or biz.owner_user_id != user.id:
            raise HTTPException(status_code=403, detail="You can only apply with a business you own.")

    existing = db.scalar(
        select(OpportunityApplication).where(
            OpportunityApplication.opportunity_id == opp.id,
            OpportunityApplication.applicant_user_id == user.id,
        )
    )
    if existing:
        raise HTTPException(status_code=409, detail="You have already applied to this opportunity.")

    app_row = OpportunityApplication(
        opportunity_id=opp.id,
        applicant_user_id=user.id,
        applicant_business_id=payload.applicant_business_id,
        proposal_message=payload.proposal_message.strip(),
        status="submitted",
    )
    db.add(app_row)
    db.flush()
    create_notification(
        db,
        user_id=opp.owner_user_id,
        kind="opportunity_application",
        title=f"New application for '{opp.title}'",
        body=f"{user.full_name} submitted a proposal.",
        link_path=f"/opportunities/{opp.id}",
    )
    db.commit()
    return {"id": app_row.id, "status": app_row.status}


@router.patch("/{opp_id}/applications/{app_id}")
def update_opportunity_application(
    opp_id: str,
    app_id: str,
    payload: OpportunityApplicationStatusRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    opp = db.get(Opportunity, opp_id)
    app_row = db.get(OpportunityApplication, app_id)
    if not opp or not app_row or app_row.opportunity_id != opp.id:
        raise HTTPException(status_code=404, detail="Application not found.")

    if payload.status == "withdrawn":
        if app_row.applicant_user_id != user.id:
            raise HTTPException(status_code=403, detail="Only the applicant can withdraw.")
    else:
        if opp.owner_user_id != user.id and user.system_role != "admin":
            raise HTTPException(status_code=403, detail="Only the opportunity owner can review applications.")

    app_row.status = payload.status
    if payload.status == "accepted":
        opp.status = "in_progress"
    create_notification(
        db,
        user_id=app_row.applicant_user_id,
        kind=f"opportunity_application_{payload.status}",
        title=f"Opportunity update: {payload.status}",
        body=f"Your application for '{opp.title}' is now {payload.status}.",
        link_path=f"/opportunities/{opp.id}",
    )
    db.commit()
    return {"id": app_row.id, "status": app_row.status}

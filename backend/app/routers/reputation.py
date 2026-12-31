from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import (
    get_business_or_404,
    get_current_user,
    require_admin,
    require_business_owner,
)
from app.core.events import log_audit
from app.core.security import utc_now
from app.models import (
    Blueprint,
    BlueprintMember,
    Business,
    BusinessVerification,
    Opportunity,
    OpportunityApplication,
    ReputationFeedback,
    User,
)
from app.schemas import FeedbackCreateRequest, VerificationReviewRequest, VerificationSubmitRequest

router = APIRouter(prefix="/api/reputation", tags=["reputation"])


def _profile_completeness(biz: Business) -> int:
    checks = [
        bool(biz.name.strip()),
        bool(biz.description.strip()),
        bool(biz.location_text.strip() or biz.district.strip()),
        bool(biz.production_capacity.strip()),
        bool(biz.contact_email.strip() or biz.contact_phone.strip()),
        len(biz.capabilities) > 0,
        len(biz.requirements) > 0,
    ]
    return int(round((sum(checks) / len(checks)) * 100))


@router.get("/businesses/{business_id}")
def get_reputation(business_id: str, db: Session = Depends(get_db)):
    biz = get_business_or_404(db, business_id)
    completeness = _profile_completeness(biz)

    collabs = len(
        db.scalars(
            select(BlueprintMember.id).where(
                BlueprintMember.business_id == biz.id,
                BlueprintMember.status == "active",
            )
        ).all()
    )
    completed_opps = len(
        db.scalars(
            select(OpportunityApplication.id).where(
                OpportunityApplication.applicant_business_id == biz.id,
                OpportunityApplication.status == "accepted",
            )
        ).all()
    )
    feedback_rows = db.scalars(
        select(ReputationFeedback)
        .where(ReputationFeedback.to_business_id == biz.id)
        .order_by(ReputationFeedback.created_at.desc())
    ).all()

    avg_rating = (
        round(sum(f.reliability_score for f in feedback_rows) / len(feedback_rows), 2)
        if feedback_rows
        else None
    )

    # Transparent weighted trust score (0–100) derived strictly from legitimate signals.
    trust_score = 0
    trust_score += int(completeness * 0.30)  # up to 30 pts
    trust_score += 25 if biz.verification_status == "verified" else 0
    trust_score += min(collabs * 8, 20)
    trust_score += min(completed_opps * 10, 15)
    if avg_rating is not None:
        trust_score += int(round((avg_rating / 5.0) * 10))

    return {
        "business_id": biz.id,
        "verification_status": biz.verification_status,
        "profile_completeness": completeness,
        "active_collaborations": collabs,
        "accepted_opportunities": completed_opps,
        "feedback_count": len(feedback_rows),
        "average_reliability": avg_rating,
        "trust_score": min(trust_score, 100),
        "trust_note": "Computed strictly from profile completeness, verification status, legitimate collaborations, and verified partner feedback.",
        "feedback": [
            {
                "id": f.id,
                "author_name": (db.get(User, f.from_user_id).full_name if db.get(User, f.from_user_id) else "Partner"),
                "context_type": f.context_type,
                "reliability_score": f.reliability_score,
                "comment": f.comment,
                "created_at": f.created_at.isoformat(),
            }
            for f in feedback_rows[:15]
        ],
    }


@router.post("/businesses/{business_id}/verify-request", status_code=status.HTTP_201_CREATED)
def submit_verification(
    business_id: str,
    payload: VerificationSubmitRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    biz = require_business_owner(db, business_id, user)
    if biz.verification_status == "verified":
        raise HTTPException(status_code=400, detail="Business is already verified.")
    req = BusinessVerification(
        business_id=biz.id,
        submitted_by_user_id=user.id,
        evidence_note=payload.evidence_note.strip(),
        registration_ref=payload.registration_ref.strip(),
        status="pending",
    )
    biz.verification_status = "pending"
    db.add(req)
    log_audit(
        db,
        actor_user_id=user.id,
        action="business.verification_requested",
        resource_type="business",
        resource_id=biz.id,
    )
    db.commit()
    return {"id": req.id, "status": biz.verification_status}


@router.post("/verifications/{verification_id}/review")
def review_verification(
    verification_id: str,
    payload: VerificationReviewRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ver = db.get(BusinessVerification, verification_id)
    if not ver:
        raise HTTPException(status_code=404, detail="Verification request not found.")
    biz = get_business_or_404(db, ver.business_id)
    ver.status = payload.status
    ver.reviewed_by_user_id = admin.id
    ver.reviewed_at = utc_now()
    biz.verification_status = payload.status
    log_audit(
        db,
        actor_user_id=admin.id,
        action=f"business.verification_{payload.status}",
        resource_type="business",
        resource_id=biz.id,
    )
    db.commit()
    return {"business_id": biz.id, "verification_status": biz.verification_status}


@router.post("/feedback", status_code=status.HTTP_201_CREATED)
def submit_feedback(
    payload: FeedbackCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    biz = get_business_or_404(db, payload.to_business_id)
    # Anti-abuse Rule 1: Cannot rate your own business.
    if biz.owner_user_id == user.id:
        raise HTTPException(status_code=403, detail="You cannot submit reliability feedback for your own business.")

    # Anti-abuse Rule 2: Must reference a real, authorized collaboration or accepted opportunity.
    verified_interaction = False
    if payload.context_type == "blueprint_collaboration":
        bp = db.get(Blueprint, payload.context_id)
        if bp:
            user_in_bp = bp.owner_user_id == user.id or bool(
                db.scalar(
                    select(BlueprintMember.id).where(
                        BlueprintMember.blueprint_id == bp.id,
                        BlueprintMember.user_id == user.id,
                        BlueprintMember.status == "active",
                    )
                )
            )
            biz_in_bp = bool(
                db.scalar(
                    select(BlueprintMember.id).where(
                        BlueprintMember.blueprint_id == bp.id,
                        BlueprintMember.business_id == biz.id,
                        BlueprintMember.status == "active",
                    )
                )
            )
            verified_interaction = user_in_bp and biz_in_bp
    elif payload.context_type == "opportunity":
        opp = db.get(Opportunity, payload.context_id)
        if opp:
            accepted_app = db.scalar(
                select(OpportunityApplication).where(
                    OpportunityApplication.opportunity_id == opp.id,
                    OpportunityApplication.applicant_business_id == biz.id,
                    OpportunityApplication.status == "accepted",
                )
            )
            verified_interaction = bool(accepted_app and opp.owner_user_id == user.id)

    if not verified_interaction:
        raise HTTPException(
            status_code=403,
            detail="Feedback requires a verified active collaboration or accepted opportunity between you and this business.",
        )

    existing = db.scalar(
        select(ReputationFeedback).where(
            ReputationFeedback.from_user_id == user.id,
            ReputationFeedback.to_business_id == biz.id,
            ReputationFeedback.context_type == payload.context_type,
            ReputationFeedback.context_id == payload.context_id,
        )
    )
    if existing:
        raise HTTPException(status_code=409, detail="You already submitted feedback for this collaboration.")

    row = ReputationFeedback(
        from_user_id=user.id,
        to_business_id=biz.id,
        context_type=payload.context_type,
        context_id=payload.context_id,
        reliability_score=payload.reliability_score,
        comment=payload.comment.strip(),
    )
    db.add(row)
    db.commit()
    return {"id": row.id, "reliability_score": row.reliability_score}

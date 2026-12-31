from fastapi import APIRouter, Depends
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_optional_user
from app.models import (
    Blueprint,
    BlueprintApplication,
    BlueprintInvitation,
    BlueprintMember,
    Business,
    Opportunity,
    User,
)

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("")
def get_dashboard(
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_user),
):
    public_proposals = db.scalars(
        select(Blueprint)
        .where(Blueprint.visibility == "public_proposal", Blueprint.status == "published")
        .order_by(Blueprint.updated_at.desc())
        .limit(4)
    ).all()

    total_businesses = db.scalar(
        select(func.count(Business.id)).where(Business.is_active.is_(True))
    ) or 0
    open_opportunities = db.scalar(
        select(func.count(Opportunity.id)).where(Opportunity.status == "open")
    ) or 0

    if not user:
        return {
            "authenticated": False,
            "stats": {
                "my_frameworks": len(public_proposals),
                "published_proposals": len(public_proposals),
                "interested_participants": total_businesses,
                "pending_applications": open_opportunities,
            },
            "frameworks": [
                {
                    "id": bp.id,
                    "title": bp.title,
                    "category": bp.category,
                    "description": bp.description,
                    "status": bp.status,
                    "visibility": bp.visibility,
                    "node_count": len(bp.nodes),
                    "version": bp.current_version_number,
                }
                for bp in public_proposals
            ],
            "platform": {
                "businesses": total_businesses,
                "open_opportunities": open_opportunities,
                "published_proposals": len(public_proposals),
            },
        }

    member_bp_ids = list(
        db.scalars(
            select(BlueprintMember.blueprint_id).where(
                BlueprintMember.user_id == user.id,
                BlueprintMember.status == "active",
            )
        ).all()
    )
    my_bps = db.scalars(
        select(Blueprint)
        .where(or_(Blueprint.owner_user_id == user.id, Blueprint.id.in_(member_bp_ids)))
        .order_by(Blueprint.updated_at.desc())
    ).all()
    owned_bp_ids = [bp.id for bp in my_bps if bp.owner_user_id == user.id]

    published_count = len([bp for bp in my_bps if bp.status == "published"])
    participants_count = (
        db.scalar(
            select(func.count(BlueprintMember.id)).where(
                BlueprintMember.blueprint_id.in_(owned_bp_ids),
                BlueprintMember.status == "active",
                BlueprintMember.user_id != user.id,
            )
        )
        if owned_bp_ids
        else 0
    ) or 0
    pending_apps = (
        db.scalar(
            select(func.count(BlueprintApplication.id)).where(
                BlueprintApplication.blueprint_id.in_(owned_bp_ids),
                BlueprintApplication.status == "pending",
            )
        )
        if owned_bp_ids
        else 0
    ) or 0
    pending_invites = db.scalar(
        select(func.count(BlueprintInvitation.id)).where(
            or_(
                BlueprintInvitation.invitee_user_id == user.id,
                BlueprintInvitation.invitee_email == user.email.lower(),
            ),
            BlueprintInvitation.status == "pending",
        )
    ) or 0
    my_businesses = db.scalar(
        select(func.count(Business.id)).where(
            Business.owner_user_id == user.id, Business.is_active.is_(True)
        )
    ) or 0

    return {
        "authenticated": True,
        "stats": {
            "my_frameworks": len(my_bps),
            "published_proposals": published_count,
            "interested_participants": participants_count,
            "pending_applications": pending_apps + pending_invites,
            "my_businesses": my_businesses,
            "open_opportunities": open_opportunities,
        },
        "frameworks": [
            {
                "id": bp.id,
                "title": bp.title,
                "category": bp.category,
                "description": bp.description,
                "status": bp.status,
                "visibility": bp.visibility,
                "node_count": len(bp.nodes),
                "version": bp.current_version_number,
            }
            for bp in my_bps[:6]
        ],
        "platform": {
            "businesses": total_businesses,
            "open_opportunities": open_opportunities,
            "published_proposals": len(public_proposals),
        },
    }

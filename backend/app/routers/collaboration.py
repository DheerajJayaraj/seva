from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_blueprint_for_role, get_current_user
from app.core.events import create_notification, log_audit
from app.core.security import utc_now
from app.models import (
    AuditLog,
    Blueprint,
    BlueprintApplication,
    BlueprintInvitation,
    BlueprintMember,
    BlueprintNode,
    Business,
    User,
)
from app.schemas import (
    BlueprintApplicationCreateRequest,
    BlueprintApplicationReviewRequest,
    InvitationCreateRequest,
    InvitationRespondRequest,
    MemberRoleUpdateRequest,
)

router = APIRouter(prefix="/api", tags=["collaboration"])


@router.post("/blueprints/{blueprint_id}/invitations", status_code=status.HTTP_201_CREATED)
def send_invitation(
    blueprint_id: str,
    payload: InvitationCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    bp, _ = get_blueprint_for_role(db, blueprint_id, user, min_role="admin")

    invitee_user: User | None = None
    invitee_biz: Business | None = None
    invitee_email = payload.invitee_email.strip().lower() if payload.invitee_email else ""

    if payload.invitee_business_id:
        invitee_biz = db.get(Business, payload.invitee_business_id)
        if not invitee_biz:
            raise HTTPException(status_code=404, detail="Invited business not found.")
        invitee_user = db.get(User, invitee_biz.owner_user_id)
        if not invitee_email and invitee_user:
            invitee_email = invitee_user.email
    if not invitee_email:
        raise HTTPException(status_code=400, detail="Provide an invitee email or business.")
    if not invitee_user:
        invitee_user = db.scalar(select(User).where(User.email == invitee_email))

    inv = BlueprintInvitation(
        blueprint_id=bp.id,
        node_key=payload.node_key,
        invited_by_user_id=user.id,
        invitee_user_id=invitee_user.id if invitee_user else None,
        invitee_business_id=invitee_biz.id if invitee_biz else None,
        invitee_email=invitee_email,
        proposed_role=payload.proposed_role,
        status="pending",
        message=payload.message.strip(),
    )
    db.add(inv)
    db.flush()

    if payload.node_key:
        node = db.scalar(
            select(BlueprintNode).where(
                BlueprintNode.blueprint_id == bp.id,
                BlueprintNode.client_node_key == payload.node_key,
            )
        )
        if node:
            node.participation_status = "invited"
            node.participant_email = invitee_email
            if invitee_biz:
                node.participant_name = invitee_biz.name

    if invitee_user:
        create_notification(
            db,
            user_id=invitee_user.id,
            kind="blueprint_invitation",
            title=f"Invitation to join '{bp.title}'",
            body=f"{user.full_name} invited you as {payload.proposed_role}. Explicit acceptance required.",
            link_path="/participants",
        )
    log_audit(
        db,
        actor_user_id=user.id,
        action="blueprint.invitation_sent",
        resource_type="blueprint",
        resource_id=bp.id,
        metadata={"invitee_email": invitee_email, "role": payload.proposed_role, "node_key": payload.node_key},
    )
    db.commit()
    return {"id": inv.id, "status": inv.status, "invitee_email": inv.invitee_email}


@router.get("/invitations/me")
def my_invitations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(BlueprintInvitation)
        .where(
            or_(
                BlueprintInvitation.invitee_user_id == user.id,
                BlueprintInvitation.invitee_email == user.email.lower(),
            )
        )
        .order_by(BlueprintInvitation.created_at.desc())
    ).all()
    out = []
    for inv in rows:
        bp = db.get(Blueprint, inv.blueprint_id)
        sender = db.get(User, inv.invited_by_user_id)
        biz = db.get(Business, inv.invitee_business_id) if inv.invitee_business_id else None
        out.append(
            {
                "id": inv.id,
                "blueprint_id": inv.blueprint_id,
                "blueprint_title": bp.title if bp else "Unknown Blueprint",
                "node_key": inv.node_key,
                "invited_by_name": sender.full_name if sender else "Unknown",
                "invitee_business_name": biz.name if biz else None,
                "proposed_role": inv.proposed_role,
                "status": inv.status,
                "message": inv.message,
                "created_at": inv.created_at.isoformat(),
            }
        )
    return out


@router.post("/invitations/{invitation_id}/respond")
def respond_invitation(
    invitation_id: str,
    payload: InvitationRespondRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = db.get(BlueprintInvitation, invitation_id)
    if not inv:
        raise HTTPException(status_code=404, detail="Invitation not found.")
    if inv.invitee_user_id != user.id and inv.invitee_email.lower() != user.email.lower():
        raise HTTPException(status_code=403, detail="Only the invited person can respond.")
    if inv.status != "pending":
        raise HTTPException(status_code=409, detail=f"Invitation is already {inv.status}.")

    inv.invitee_user_id = user.id
    inv.status = payload.status
    inv.responded_at = utc_now()

    bp = db.get(Blueprint, inv.blueprint_id)
    if payload.status == "accepted" and bp:
        existing = db.scalar(
            select(BlueprintMember).where(
                BlueprintMember.blueprint_id == bp.id,
                BlueprintMember.user_id == user.id,
            )
        )
        if existing:
            existing.status = "active"
            existing.role = inv.proposed_role
            existing.business_id = inv.invitee_business_id or existing.business_id
        else:
            db.add(
                BlueprintMember(
                    blueprint_id=bp.id,
                    user_id=user.id,
                    business_id=inv.invitee_business_id,
                    role=inv.proposed_role,
                    status="active",
                    granted_by_user_id=inv.invited_by_user_id,
                )
            )
        if inv.node_key:
            node = db.scalar(
                select(BlueprintNode).where(
                    BlueprintNode.blueprint_id == bp.id,
                    BlueprintNode.client_node_key == inv.node_key,
                )
            )
            if node:
                node.participation_status = "accepted"
                node.assigned_user_id = user.id
                if inv.invitee_business_id:
                    node.linked_business_id = inv.invitee_business_id
                    biz = db.get(Business, inv.invitee_business_id)
                    if biz:
                        node.participant_name = biz.name
                else:
                    node.participant_name = user.full_name
    elif payload.status == "declined" and bp and inv.node_key:
        node = db.scalar(
            select(BlueprintNode).where(
                BlueprintNode.blueprint_id == bp.id,
                BlueprintNode.client_node_key == inv.node_key,
            )
        )
        if node:
            node.participation_status = "declined"

    if bp:
        create_notification(
            db,
            user_id=bp.owner_user_id,
            kind=f"blueprint_invitation_{payload.status}",
            title=f"{user.full_name} {payload.status} invitation",
            body=f"Blueprint: {bp.title}",
            link_path=f"/frameworks/{bp.id}",
        )
    log_audit(
        db,
        actor_user_id=user.id,
        action=f"blueprint.invitation_{payload.status}",
        resource_type="blueprint",
        resource_id=inv.blueprint_id,
        metadata={"invitation_id": inv.id},
    )
    db.commit()
    return {"id": inv.id, "status": inv.status}


@router.post("/blueprints/{blueprint_id}/apply", status_code=201)
def apply_to_blueprint(
    blueprint_id: str,
    payload: BlueprintApplicationCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    bp = db.get(Blueprint, blueprint_id)
    if not bp or bp.visibility != "public_proposal" or bp.status != "published":
        raise HTTPException(status_code=404, detail="Published blueprint not found.")
    if bp.owner_user_id == user.id:
        raise HTTPException(status_code=400, detail="You already own this blueprint.")

    if payload.applicant_business_id:
        biz = db.get(Business, payload.applicant_business_id)
        if not biz or biz.owner_user_id != user.id:
            raise HTTPException(status_code=403, detail="You can only apply with a business you own.")

    existing = db.scalar(
        select(BlueprintApplication).where(
            BlueprintApplication.blueprint_id == bp.id,
            BlueprintApplication.applicant_user_id == user.id,
            BlueprintApplication.status == "pending",
        )
    )
    if existing:
        raise HTTPException(status_code=409, detail="You already have a pending application.")

    app_row = BlueprintApplication(
        blueprint_id=bp.id,
        node_key=payload.node_key,
        applicant_user_id=user.id,
        applicant_business_id=payload.applicant_business_id,
        message=payload.message.strip(),
        status="pending",
    )
    db.add(app_row)
    db.flush()
    create_notification(
        db,
        user_id=bp.owner_user_id,
        kind="blueprint_application",
        title=f"New application for '{bp.title}'",
        body=f"{user.full_name} requested to participate.",
        link_path="/participants",
    )
    log_audit(
        db,
        actor_user_id=user.id,
        action="blueprint.application_submitted",
        resource_type="blueprint",
        resource_id=bp.id,
        metadata={"application_id": app_row.id, "node_key": payload.node_key},
    )
    db.commit()
    return {"id": app_row.id, "status": app_row.status}


@router.get("/blueprints/{blueprint_id}/collaboration")
def get_blueprint_collaboration(
    blueprint_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    bp, role = get_blueprint_for_role(db, blueprint_id, user, min_role="viewer")
    members = db.scalars(
        select(BlueprintMember).where(BlueprintMember.blueprint_id == bp.id)
    ).all()
    invitations = (
        db.scalars(
            select(BlueprintInvitation)
            .where(BlueprintInvitation.blueprint_id == bp.id)
            .order_by(BlueprintInvitation.created_at.desc())
        ).all()
        if role in {"owner", "admin"}
        else []
    )
    applications = (
        db.scalars(
            select(BlueprintApplication)
            .where(BlueprintApplication.blueprint_id == bp.id)
            .order_by(BlueprintApplication.created_at.desc())
        ).all()
        if role in {"owner", "admin"}
        else []
    )
    logs = db.scalars(
        select(AuditLog)
        .where(AuditLog.resource_type == "blueprint", AuditLog.resource_id == bp.id)
        .order_by(AuditLog.created_at.desc())
        .limit(40)
    ).all()

    return {
        "user_role": role,
        "members": [
            {
                "id": m.id,
                "user_id": m.user_id,
                "user_name": (db.get(User, m.user_id).full_name if db.get(User, m.user_id) else "Unknown"),
                "user_email": (db.get(User, m.user_id).email if (role in {"owner", "admin"} and db.get(User, m.user_id)) else ""),
                "business_id": m.business_id,
                "business_name": (db.get(Business, m.business_id).name if (m.business_id and db.get(Business, m.business_id)) else None),
                "role": m.role,
                "status": m.status,
            }
            for m in members
        ],
        "invitations": [
            {
                "id": i.id,
                "invitee_email": i.invitee_email,
                "node_key": i.node_key,
                "proposed_role": i.proposed_role,
                "status": i.status,
                "message": i.message,
                "created_at": i.created_at.isoformat(),
            }
            for i in invitations
        ],
        "applications": [
            {
                "id": a.id,
                "applicant_name": (db.get(User, a.applicant_user_id).full_name if db.get(User, a.applicant_user_id) else "Unknown"),
                "applicant_business_name": (db.get(Business, a.applicant_business_id).name if (a.applicant_business_id and db.get(Business, a.applicant_business_id)) else None),
                "node_key": a.node_key,
                "message": a.message,
                "status": a.status,
                "created_at": a.created_at.isoformat(),
            }
            for a in applications
        ],
        "activity": [
            {
                "id": l.id,
                "action": l.action,
                "actor_name": (db.get(User, l.actor_user_id).full_name if (l.actor_user_id and db.get(User, l.actor_user_id)) else "System"),
                "metadata": l.metadata_json or {},
                "created_at": l.created_at.isoformat(),
            }
            for l in logs
        ],
    }


@router.get("/applications/incoming")
def incoming_applications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    my_bp_ids = list(
        db.scalars(select(Blueprint.id).where(Blueprint.owner_user_id == user.id)).all()
    )
    if not my_bp_ids:
        return []
    rows = db.scalars(
        select(BlueprintApplication)
        .where(BlueprintApplication.blueprint_id.in_(my_bp_ids))
        .order_by(BlueprintApplication.created_at.desc())
    ).all()
    return [
        {
            "id": a.id,
            "blueprint_id": a.blueprint_id,
            "blueprint_title": (db.get(Blueprint, a.blueprint_id).title if db.get(Blueprint, a.blueprint_id) else "Unknown"),
            "applicant_name": (db.get(User, a.applicant_user_id).full_name if db.get(User, a.applicant_user_id) else "Unknown"),
            "applicant_business_name": (db.get(Business, a.applicant_business_id).name if (a.applicant_business_id and db.get(Business, a.applicant_business_id)) else None),
            "node_key": a.node_key,
            "message": a.message,
            "status": a.status,
            "created_at": a.created_at.isoformat(),
        }
        for a in rows
    ]


@router.post("/applications/{application_id}/review")
def review_application(
    application_id: str,
    payload: BlueprintApplicationReviewRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    app_row = db.get(BlueprintApplication, application_id)
    if not app_row:
        raise HTTPException(status_code=404, detail="Application not found.")
    bp, _ = get_blueprint_for_role(db, app_row.blueprint_id, user, min_role="owner")
    if app_row.status != "pending":
        raise HTTPException(status_code=409, detail=f"Application already {app_row.status}.")

    app_row.status = payload.status
    app_row.reviewed_by_user_id = user.id
    app_row.reviewed_at = utc_now()

    if payload.status == "approved":
        existing = db.scalar(
            select(BlueprintMember).where(
                BlueprintMember.blueprint_id == bp.id,
                BlueprintMember.user_id == app_row.applicant_user_id,
            )
        )
        if existing:
            existing.status = "active"
            existing.role = payload.granted_role
            existing.business_id = app_row.applicant_business_id or existing.business_id
        else:
            db.add(
                BlueprintMember(
                    blueprint_id=bp.id,
                    user_id=app_row.applicant_user_id,
                    business_id=app_row.applicant_business_id,
                    role=payload.granted_role,
                    status="active",
                    granted_by_user_id=user.id,
                )
            )
        if app_row.node_key:
            node = db.scalar(
                select(BlueprintNode).where(
                    BlueprintNode.blueprint_id == bp.id,
                    BlueprintNode.client_node_key == app_row.node_key,
                )
            )
            if node:
                node.participation_status = "accepted"
                node.assigned_user_id = app_row.applicant_user_id
                if app_row.applicant_business_id:
                    node.linked_business_id = app_row.applicant_business_id

    create_notification(
        db,
        user_id=app_row.applicant_user_id,
        kind=f"blueprint_application_{payload.status}",
        title=f"Application {payload.status} for '{bp.title}'",
        body=f"The blueprint owner has {payload.status} your participation request.",
        link_path=f"/frameworks/{bp.id}",
    )
    log_audit(
        db,
        actor_user_id=user.id,
        action=f"blueprint.application_{payload.status}",
        resource_type="blueprint",
        resource_id=bp.id,
        metadata={"application_id": app_row.id, "role": payload.granted_role},
    )
    db.commit()
    return {"id": app_row.id, "status": app_row.status}


@router.patch("/blueprints/{blueprint_id}/members/{member_id}")
def update_member_role(
    blueprint_id: str,
    member_id: str,
    payload: MemberRoleUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    bp, _ = get_blueprint_for_role(db, blueprint_id, user, min_role="owner")
    member = db.get(BlueprintMember, member_id)
    if not member or member.blueprint_id != bp.id:
        raise HTTPException(status_code=404, detail="Member not found.")
    if member.user_id == bp.owner_user_id:
        raise HTTPException(status_code=400, detail="Cannot change owner role here.")
    member.role = payload.role
    log_audit(
        db,
        actor_user_id=user.id,
        action="blueprint.member_role_updated",
        resource_type="blueprint",
        resource_id=bp.id,
        metadata={"member_user_id": member.user_id, "role": payload.role},
    )
    db.commit()
    return {"id": member.id, "role": member.role}


@router.delete("/blueprints/{blueprint_id}/members/{member_id}")
def revoke_member(
    blueprint_id: str,
    member_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    bp, _ = get_blueprint_for_role(db, blueprint_id, user, min_role="owner")
    member = db.get(BlueprintMember, member_id)
    if not member or member.blueprint_id != bp.id:
        raise HTTPException(status_code=404, detail="Member not found.")
    if member.user_id == bp.owner_user_id:
        raise HTTPException(status_code=400, detail="Cannot revoke blueprint owner.")
    member.status = "revoked"
    log_audit(
        db,
        actor_user_id=user.id,
        action="blueprint.member_revoked",
        resource_type="blueprint",
        resource_id=bp.id,
        metadata={"member_user_id": member.user_id},
    )
    db.commit()
    return {"ok": True}

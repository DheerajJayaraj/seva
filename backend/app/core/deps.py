from fastapi import Cookie, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import ensure_utc, hash_session_token, utc_now
from app.models import Blueprint, BlueprintMember, Business, SessionToken, User

ROLE_RANK = {
    "viewer": 1,
    "collaborator": 2,
    "editor": 3,
    "admin": 4,
    "owner": 5,
}


def get_optional_user(
    db: Session = Depends(get_db),
    session_token: str | None = Cookie(default=None, alias=settings.session_cookie_name),
) -> User | None:
    if not session_token:
        return None
    token_hash = hash_session_token(session_token)
    sess = db.scalar(select(SessionToken).where(SessionToken.token_hash == token_hash))
    if not sess or sess.revoked_at is not None:
        return None
    expires = ensure_utc(sess.expires_at)
    if not expires or expires <= utc_now():
        return None
    user = db.get(User, sess.user_id)
    if not user or not user.is_active:
        return None
    return user


def get_current_user(user: User | None = Depends(get_optional_user)) -> User:
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.system_role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access required.",
        )
    return user


def get_business_or_404(db: Session, business_id: str) -> Business:
    business = db.get(Business, business_id)
    if not business or not business.is_active:
        raise HTTPException(status_code=404, detail="Business not found.")
    return business


def require_business_owner(db: Session, business_id: str, user: User) -> Business:
    business = get_business_or_404(db, business_id)
    if business.owner_user_id != user.id and user.system_role != "admin":
        raise HTTPException(status_code=403, detail="Only the business owner can perform this action.")
    return business


def resolve_blueprint_role(db: Session, blueprint: Blueprint, user: User | None) -> str | None:
    if user is None:
        return None
    if user.system_role == "admin":
        return "owner"
    if blueprint.owner_user_id == user.id:
        return "owner"
    member = db.scalar(
        select(BlueprintMember).where(
            BlueprintMember.blueprint_id == blueprint.id,
            BlueprintMember.user_id == user.id,
            BlueprintMember.status == "active",
        )
    )
    if member:
        return member.role
    return None


def can_view_blueprint(
    db: Session, blueprint: Blueprint, user: User | None, share_token: str | None = None
) -> bool:
    if blueprint.visibility == "public_proposal" and blueprint.status == "published":
        return True
    if blueprint.visibility == "shared_link" and share_token and blueprint.share_token == share_token:
        return True
    role = resolve_blueprint_role(db, blueprint, user)
    return role is not None


def get_blueprint_for_view(
    db: Session, blueprint_id: str, user: User | None, share_token: str | None = None
) -> tuple[Blueprint, str]:
    blueprint = db.get(Blueprint, blueprint_id)
    if not blueprint:
        raise HTTPException(status_code=404, detail="Blueprint not found.")
    role = resolve_blueprint_role(db, blueprint, user)
    if role is not None:
        return blueprint, role
    if blueprint.visibility == "public_proposal" and blueprint.status == "published":
        return blueprint, "public_viewer"
    if blueprint.visibility == "shared_link" and share_token and blueprint.share_token == share_token:
        return blueprint, "link_viewer"
    # Return 404 to prevent leaking private blueprint existence.
    raise HTTPException(status_code=404, detail="Blueprint not found.")


def get_blueprint_for_role(
    db: Session, blueprint_id: str, user: User, min_role: str
) -> tuple[Blueprint, str]:
    blueprint = db.get(Blueprint, blueprint_id)
    if not blueprint:
        raise HTTPException(status_code=404, detail="Blueprint not found.")
    role = resolve_blueprint_role(db, blueprint, user)
    if role is None:
        raise HTTPException(status_code=404, detail="Blueprint not found.")
    if ROLE_RANK.get(role, 0) < ROLE_RANK.get(min_role, 99):
        raise HTTPException(
            status_code=403,
            detail=f"Requires '{min_role}' permission on this blueprint.",
        )
    return blueprint, role

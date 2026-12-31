from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_user
from app.core.events import log_audit
from app.core.security import (
    ensure_utc,
    generate_session_token,
    hash_password,
    hash_session_token,
    make_initials,
    session_expiry,
    utc_now,
    verify_password,
)
from app.models import SessionToken, User
from app.schemas import (
    LoginRequest,
    OnboardingUpdateRequest,
    PasswordChangeRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    SessionOut,
    UserOut,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        avatar_initials=user.avatar_initials,
        bio=user.bio,
        phone=user.phone,
        location_text=user.location_text,
        system_role=user.system_role,
        onboarding_status=user.onboarding_status,
        experience_level=user.experience_level,
        interests=user.interests_json or [],
        created_at=user.created_at,
    )


def _create_session_cookie(
    db: Session, response: Response, user: User, request: Request
) -> SessionToken:
    raw_token = generate_session_token()
    sess = SessionToken(
        user_id=user.id,
        token_hash=hash_session_token(raw_token),
        user_agent=(request.headers.get("user-agent") or "")[:250],
        expires_at=session_expiry(),
    )
    db.add(sess)
    db.flush()
    response.set_cookie(
        key=settings.session_cookie_name,
        value=raw_token,
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        max_age=settings.session_ttl_hours * 3600,
        path="/",
    )
    return sess


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    email = payload.email.strip().lower()
    existing = db.scalar(select(User).where(User.email == email))
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    user = User(
        email=email,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        avatar_initials=make_initials(payload.full_name),
        location_text=payload.location_text.strip(),
        system_role="user",
        onboarding_status="pending",
    )
    db.add(user)
    db.flush()
    _create_session_cookie(db, response, user, request)
    log_audit(
        db,
        actor_user_id=user.id,
        action="user.registered",
        resource_type="user",
        resource_id=user.id,
        metadata={"email": email},
    )
    db.commit()
    db.refresh(user)
    return _user_out(user)


@router.post("/login", response_model=UserOut)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    if not user or not user.is_active or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    _create_session_cookie(db, response, user, request)
    log_audit(
        db,
        actor_user_id=user.id,
        action="user.login",
        resource_type="user",
        resource_id=user.id,
    )
    db.commit()
    return _user_out(user)


@router.post("/logout")
def logout(
    response: Response,
    db: Session = Depends(get_db),
    session_token: str | None = Cookie(default=None, alias=settings.session_cookie_name),
):
    if session_token:
        token_hash = hash_session_token(session_token)
        sess = db.scalar(select(SessionToken).where(SessionToken.token_hash == token_hash))
        if sess and sess.revoked_at is None:
            sess.revoked_at = utc_now()
            log_audit(
                db,
                actor_user_id=sess.user_id,
                action="user.logout",
                resource_type="session",
                resource_id=sess.id,
            )
            db.commit()
    response.delete_cookie(key=settings.session_cookie_name, path="/")
    return {"ok": True}


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return _user_out(user)


@router.patch("/profile", response_model=UserOut)
def update_profile(
    payload: ProfileUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
        user.avatar_initials = make_initials(user.full_name)
    if payload.bio is not None:
        user.bio = payload.bio.strip()
    if payload.phone is not None:
        user.phone = payload.phone.strip()
    if payload.location_text is not None:
        user.location_text = payload.location_text.strip()
    log_audit(
        db,
        actor_user_id=user.id,
        action="user.profile_updated",
        resource_type="user",
        resource_id=user.id,
    )
    db.commit()
    db.refresh(user)
    return _user_out(user)


@router.post("/password")
def change_password(
    payload: PasswordChangeRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    session_token: str | None = Cookie(default=None, alias=settings.session_cookie_name),
):
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    if payload.current_password == payload.new_password:
        raise HTTPException(status_code=400, detail="New password must be different.")

    user.password_hash = hash_password(payload.new_password)
    current_hash = hash_session_token(session_token) if session_token else None
    other_sessions = db.scalars(
        select(SessionToken).where(
            SessionToken.user_id == user.id,
            SessionToken.revoked_at.is_(None),
        )
    ).all()
    for sess in other_sessions:
        if sess.token_hash != current_hash:
            sess.revoked_at = utc_now()

    log_audit(
        db,
        actor_user_id=user.id,
        action="user.password_changed",
        resource_type="user",
        resource_id=user.id,
    )
    db.commit()
    return {"ok": True}


@router.patch("/onboarding", response_model=UserOut)
def update_onboarding(
    payload: OnboardingUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user.onboarding_status = payload.status
    if payload.experience_level is not None:
        user.experience_level = payload.experience_level
    if payload.interests:
        user.interests_json = [i.strip() for i in payload.interests if i.strip()][:20]
    if payload.location_text is not None:
        user.location_text = payload.location_text.strip()
    log_audit(
        db,
        actor_user_id=user.id,
        action=f"user.onboarding_{payload.status}",
        resource_type="user",
        resource_id=user.id,
    )
    db.commit()
    db.refresh(user)
    return _user_out(user)


@router.get("/sessions", response_model=list[SessionOut])
def list_sessions(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    session_token: str | None = Cookie(default=None, alias=settings.session_cookie_name),
):
    current_hash = hash_session_token(session_token) if session_token else None
    rows = db.scalars(
        select(SessionToken)
        .where(SessionToken.user_id == user.id, SessionToken.revoked_at.is_(None))
        .order_by(SessionToken.created_at.desc())
    ).all()
    now = utc_now()
    return [
        SessionOut(
            id=r.id,
            user_agent=r.user_agent or "Browser session",
            created_at=r.created_at,
            expires_at=r.expires_at,
            is_current=r.token_hash == current_hash,
        )
        for r in rows
        if (ensure_utc(r.expires_at) or now) > now
    ]


@router.delete("/sessions/{session_id}")
def revoke_session(
    session_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sess = db.get(SessionToken, session_id)
    if not sess or sess.user_id != user.id:
        raise HTTPException(status_code=404, detail="Session not found.")
    sess.revoked_at = utc_now()
    log_audit(
        db,
        actor_user_id=user.id,
        action="session.revoked",
        resource_type="session",
        resource_id=sess.id,
    )
    db.commit()
    return {"ok": True}

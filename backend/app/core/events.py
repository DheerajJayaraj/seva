from typing import Any

from sqlalchemy.orm import Session

from app.models import AuditLog, Notification


def log_audit(
    db: Session,
    *,
    actor_user_id: str | None,
    action: str,
    resource_type: str,
    resource_id: str,
    metadata: dict[str, Any] | None = None,
) -> AuditLog:
    entry = AuditLog(
        actor_user_id=actor_user_id,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        metadata_json=metadata or {},
    )
    db.add(entry)
    return entry


def create_notification(
    db: Session,
    *,
    user_id: str,
    kind: str,
    title: str,
    body: str,
    link_path: str | None = None,
) -> Notification:
    note = Notification(
        user_id=user_id,
        kind=kind,
        title=title,
        body=body,
        link_path=link_path,
        is_read=False,
    )
    db.add(note)
    return note

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_blueprint_for_view, get_business_or_404, get_optional_user
from app.core.security import normalize_key
from app.models import Business, BusinessCategory, User

router = APIRouter(prefix="/api/matching", tags=["matching"])


def _token_overlap(a: str, b: str) -> set[str]:
    ta = {t for t in normalize_key(a).replace(",", " ").split() if len(t) >= 3}
    tb = {t for t in normalize_key(b).replace(",", " ").split() if len(t) >= 3}
    return ta & tb


def _score_business_candidate(
    *,
    need_terms: list[str],
    district: str,
    state: str,
    candidate: Business,
    category_name: str,
) -> dict | None:
    score = 0
    reasons: list[str] = []
    matched_caps: list[str] = []

    for need in need_terms:
        need_norm = normalize_key(need)
        if not need_norm:
            continue
        for cap in candidate.capabilities:
            overlap = _token_overlap(need_norm, cap.normalized_key)
            if need_norm in cap.normalized_key or cap.normalized_key in need_norm or overlap:
                score += 30
                matched_caps.append(cap.name)
                reasons.append(f"Provides '{cap.name}' matching need '{need}'")
                break
        if normalize_key(category_name) and (
            need_norm in normalize_key(category_name) or _token_overlap(need_norm, category_name)
        ):
            score += 12
            reasons.append(f"Business category '{category_name}' aligns with '{need}'")

    if score == 0:
        return None

    if district and candidate.district and normalize_key(district) == normalize_key(candidate.district):
        score += 20
        reasons.append(f"Same district ({candidate.district})")
    elif state and candidate.state and normalize_key(state) == normalize_key(candidate.state):
        score += 10
        reasons.append(f"Same state ({candidate.state})")

    if candidate.verification_status == "verified":
        score += 10
        reasons.append("Verified business identity")

    if candidate.production_capacity:
        score += 5
        reasons.append(f"Stated capacity: {candidate.production_capacity}")

    return {
        "business_id": candidate.id,
        "business_name": candidate.name,
        "category_name": category_name,
        "location_text": candidate.location_text or f"{candidate.district}, {candidate.state}".strip(", "),
        "verification_status": candidate.verification_status,
        "production_capacity": candidate.production_capacity,
        "score": min(score, 100),
        "matched_capabilities": sorted(set(matched_caps)),
        "reasons": reasons[:6],
    }


@router.get("/businesses/{business_id}")
def match_for_business(
    business_id: str,
    db: Session = Depends(get_db),
):
    biz = get_business_or_404(db, business_id)
    need_terms = [r.name for r in biz.requirements]
    if not need_terms:
        return {
            "business_id": biz.id,
            "need_terms": [],
            "matches": [],
            "note": "Add business requirements (materials, services, partners) to unlock tailored matches.",
        }

    candidates = db.scalars(
        select(Business).where(Business.is_active.is_(True), Business.id != biz.id)
    ).all()

    matches = []
    for cand in candidates:
        cat_name = cand.custom_category
        if cand.category_id:
            cat = db.get(BusinessCategory, cand.category_id)
            if cat:
                cat_name = cat.name
        scored = _score_business_candidate(
            need_terms=need_terms,
            district=biz.district,
            state=biz.state,
            candidate=cand,
            category_name=cat_name or "Local Service",
        )
        if scored:
            matches.append(scored)

    matches.sort(key=lambda m: m["score"], reverse=True)
    return {
        "business_id": biz.id,
        "need_terms": need_terms,
        "matches": matches[:12],
        "note": "Transparent rule-based compatibility scoring (supply/demand, category, proximity, verification, capacity).",
    }


@router.get("/blueprints/{blueprint_id}")
def match_for_blueprint(
    blueprint_id: str,
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_user),
):
    bp, _ = get_blueprint_for_view(db, blueprint_id, user)
    owner = db.get(User, bp.owner_user_id)
    owner_location = owner.location_text if owner else ""

    unfilled_nodes = [
        n for n in bp.nodes if not n.linked_business_id and n.participation_status != "accepted"
    ]
    candidates = db.scalars(select(Business).where(Business.is_active.is_(True))).all()

    node_suggestions = []
    for node in unfilled_nodes:
        terms = [t for t in [node.required_capability, node.label, node.description] if t.strip()]
        if not terms:
            continue
        suggestions = []
        for cand in candidates:
            cat_name = cand.custom_category
            if cand.category_id:
                cat = db.get(BusinessCategory, cand.category_id)
                if cat:
                    cat_name = cat.name
            scored = _score_business_candidate(
                need_terms=[node.required_capability or node.label],
                district=owner_location,
                state="",
                candidate=cand,
                category_name=cat_name or "Local Service",
            )
            if scored:
                suggestions.append(scored)
        suggestions.sort(key=lambda m: m["score"], reverse=True)
        node_suggestions.append(
            {
                "node_id": node.client_node_key,
                "node_label": node.label,
                "node_type": node.node_type,
                "required_capability": node.required_capability or node.label,
                "matches": suggestions[:5],
            }
        )

    # Explainable structural blueprint insights (Module N)
    connected = set()
    for e in bp.edges:
        connected.add(e.source_node_key)
        connected.add(e.target_node_key)

    insights = []
    if len(bp.nodes) == 0:
        insights.append("Start by adding a core Business node and its required Service or Resource modules.")
    else:
        unlinked_count = len([n for n in bp.nodes if not n.linked_business_id])
        if unlinked_count > 0:
            insights.append(f"{unlinked_count} module(s) do not yet have a confirmed business linked.")
        isolated = [n.label for n in bp.nodes if len(bp.nodes) > 1 and n.client_node_key not in connected]
        if isolated:
            insights.append(f"Isolated modules needing connections: {', '.join(isolated[:4])}.")
        if not any(n.node_type == "resource" for n in bp.nodes):
            insights.append("Consider adding Resource nodes (raw materials, packaging, tools) to map dependencies.")
        if bp.status == "draft":
            insights.append("Publish this blueprint when ready so compatible rural businesses can discover and apply.")

    return {
        "blueprint_id": bp.id,
        "node_suggestions": node_suggestions,
        "insights": insights,
    }

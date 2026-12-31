import os
import tempfile

import pytest
from fastapi.testclient import TestClient

# Isolate tests in a fresh temporary SQLite DB before importing the app.
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["SEVA_DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"
os.environ["SEVA_ENV"] = "test"

from app.core.database import engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c
    engine.dispose()
    if os.path.exists(_tmp_db.name):
        os.remove(_tmp_db.name)


def register_and_login(client: TestClient, email: str, name: str, password: str = "StrongPass!99"):
    r = client.post(
        "/api/auth/register",
        json={"email": email, "password": password, "full_name": name, "location_text": "Erode"},
    )
    assert r.status_code == 201, r.text
    return r.json()


def test_health_and_categories(client: TestClient):
    assert client.get("/api/health").json()["status"] == "ok"
    cats = client.get("/api/categories").json()
    assert len(cats) >= 10
    assert any(c["slug"] == "tailoring" for c in cats)


def test_auth_lifecycle_and_protection(client: TestClient):
    # Unauthenticated protected route must return 401
    assert client.get("/api/auth/me").status_code == 401

    user = register_and_login(client, "alice@example.com", "Alice Builder")
    assert user["email"] == "alice@example.com"
    assert client.get("/api/auth/me").status_code == 200

    # Duplicate email rejected
    dup = client.post(
        "/api/auth/register",
        json={"email": "alice@example.com", "password": "StrongPass!99", "full_name": "Alice Dup"},
    )
    assert dup.status_code == 409

    # Onboarding skip & update
    ob = client.patch(
        "/api/auth/onboarding",
        json={"status": "skipped", "experience_level": "beginner"},
    )
    assert ob.status_code == 200
    assert ob.json()["onboarding_status"] == "skipped"

    # Logout revokes session
    assert client.post("/api/auth/logout").status_code == 200
    assert client.get("/api/auth/me").status_code == 401


def test_private_blueprint_isolation_and_versioning(client: TestClient):
    # Alice creates a private blueprint
    client.post("/api/auth/login", json={"email": "alice@example.com", "password": "StrongPass!99"})
    bp_resp = client.post(
        "/api/blueprints",
        json={
            "title": "Alice Secret Loom Network",
            "category": "Manufacturing",
            "visibility": "private",
            "nodes": [
                {"id": "n1", "type": "business", "label": "Alice Loom", "position_x": 0, "position_y": 0},
                {"id": "n2", "type": "resource", "label": "Cotton Yarn", "position_x": 200, "position_y": 0},
            ],
            "edges": [{"id": "e1", "source": "n1", "target": "n2", "relationship_type": "depends_on"}],
        },
    )
    assert bp_resp.status_code == 201, bp_resp.text
    bp_id = bp_resp.json()["id"]

    # Reject self-edge
    bad_save = client.put(
        f"/api/blueprints/{bp_id}/graph",
        json={
            "nodes": [{"id": "n1", "type": "business", "label": "Alice Loom"}],
            "edges": [{"id": "bad", "source": "n1", "target": "n1", "relationship_type": "supplies"}],
        },
    )
    assert bad_save.status_code == 422

    # Save revision v2 (creates immutable version history)
    v2 = client.put(
        f"/api/blueprints/{bp_id}/graph",
        json={
            "nodes": [
                {"id": "n1", "type": "business", "label": "Alice Loom Updated", "position_x": 0, "position_y": 0},
                {"id": "n2", "type": "resource", "label": "Cotton Yarn", "position_x": 200, "position_y": 0},
                {"id": "n3", "type": "service", "label": "Transport", "position_x": 400, "position_y": 0},
            ],
            "edges": [
                {"id": "e1", "source": "n1", "target": "n2", "relationship_type": "depends_on"},
                {"id": "e2", "source": "n2", "target": "n3", "relationship_type": "delivers_to"},
            ],
            "commit_message": "Added transport node",
        },
    )
    assert v2.status_code == 200
    assert v2.json()["current_version_number"] == 2

    versions = client.get(f"/api/blueprints/{bp_id}/versions").json()
    assert len(versions) == 2

    # Bob cannot read or modify Alice's private blueprint (404 — no leakage!)
    client.post("/api/auth/logout")
    register_and_login(client, "bob@example.com", "Bob Partner")
    assert client.get(f"/api/blueprints/{bp_id}").status_code == 404
    assert client.get(f"/api/blueprints/{bp_id}/versions").status_code == 404
    assert client.delete(f"/api/blueprints/{bp_id}").status_code == 404

    # Alice invites Bob; Bob must EXPLICITLY accept before getting access
    client.post("/api/auth/logout")
    client.post("/api/auth/login", json={"email": "alice@example.com", "password": "StrongPass!99"})
    inv = client.post(
        f"/api/blueprints/{bp_id}/invitations",
        json={"invitee_email": "bob@example.com", "proposed_role": "viewer", "message": "Please join"},
    )
    assert inv.status_code == 201, inv.text
    inv_id = inv.json()["id"]

    # Bob still blocked BEFORE accepting
    client.post("/api/auth/logout")
    client.post("/api/auth/login", json={"email": "bob@example.com", "password": "StrongPass!99"})
    assert client.get(f"/api/blueprints/{bp_id}").status_code == 404

    # Bob accepts explicitly -> can view, CANNOT edit (403)
    assert client.post(f"/api/invitations/{inv_id}/respond", json={"status": "accepted"}).status_code == 200
    assert client.get(f"/api/blueprints/{bp_id}").status_code == 200
    deny_edit = client.put(
        f"/api/blueprints/{bp_id}/graph",
        json={"nodes": [{"id": "n1", "type": "business", "label": "Hack"}], "edges": []},
    )
    assert deny_edit.status_code == 403

    # Alice restores v1 -> creates NEW v3 (history preserved, never overwritten!)
    client.post("/api/auth/logout")
    client.post("/api/auth/login", json={"email": "alice@example.com", "password": "StrongPass!99"})
    v1_id = [v for v in versions if v["version_number"] == 1][0]["id"]
    restored = client.post(f"/api/blueprints/{bp_id}/versions/{v1_id}/restore")
    assert restored.status_code == 200
    assert restored.json()["current_version_number"] == 3
    assert len(client.get(f"/api/blueprints/{bp_id}/versions").json()) == 3


def test_matching_opportunities_and_reputation_anti_abuse(client: TestClient):
    # Alice registers a tailoring business needing fabric + packaging
    biz_a = client.post(
        "/api/businesses",
        json={
            "name": "Alice Tailoring Unit",
            "district": "Erode",
            "state": "Tamil Nadu",
            "capabilities": [{"kind": "service", "name": "Garment Tailoring"}],
            "requirements": [
                {"kind": "material", "name": "Cotton Fabric"},
                {"kind": "service", "name": "Eco Packaging Boxes"},
            ],
        },
    )
    assert biz_a.status_code == 201
    biz_a_id = biz_a.json()["id"]

    # Compatibility matching finds seeded Erode fabric & packaging providers with explanations
    matches = client.get(f"/api/matching/businesses/{biz_a_id}").json()
    assert len(matches["matches"]) >= 1
    assert len(matches["matches"][0]["reasons"]) >= 1

    # Reputation anti-abuse: cannot rate your own business
    self_rate = client.post(
        "/api/reputation/feedback",
        json={
            "to_business_id": biz_a_id,
            "context_type": "opportunity",
            "context_id": "fake-id",
            "reliability_score": 5,
        },
    )
    assert self_rate.status_code == 403

    # Reputation anti-abuse: cannot rate another business without completed collaboration/opp
    all_biz = client.get("/api/businesses").json()
    other = next(b for b in all_biz if b["id"] != biz_a_id)
    fake_rate = client.post(
        "/api/reputation/feedback",
        json={
            "to_business_id": other["id"],
            "context_type": "opportunity",
            "context_id": "nonexistent-opp",
            "reliability_score": 5,
        },
    )
    assert fake_rate.status_code == 403

    # Marketplace & ecosystems respond cleanly
    mkt = client.get("/api/marketplace/listings").json()
    assert len(mkt["supply"]) >= 1
    ecos = client.get("/api/ecosystems").json()
    assert len(ecos) >= 1
    eco_graph = client.get(f"/api/ecosystems/{ecos[0]['id']}").json()
    assert len(eco_graph["blueprints"]) >= 2

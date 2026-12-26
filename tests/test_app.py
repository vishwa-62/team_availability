import os
import tempfile

import pytest

from app import create_app


@pytest.fixture
def client(tmp_path):
    database = tmp_path / "test_team.db"
    app = create_app({"TESTING": True, "DATABASE": str(database)})
    with app.test_client() as test_client:
        yield test_client


def test_page_and_eight_members_load(client):
    page = client.get("/")
    assert page.status_code == 200
    response = client.get("/members")
    assert response.status_code == 200
    assert len(response.get_json()) == 8


def test_get_members_shape(client):
    members = client.get("/members").get_json()
    assert {"id", "name", "role", "available"} <= set(members[0])
    assert all(isinstance(member["available"], bool) for member in members)


def test_patch_and_persistence(client):
    response = client.patch("/members/1", json={"available": False})
    assert response.status_code == 200
    assert response.get_json()["available"] is False
    members = client.get("/members").get_json()
    assert next(member for member in members if member["id"] == 1)["available"] is False


@pytest.mark.parametrize("payload", [None, {}, {"available": 1}, {"available": "true"}])
def test_invalid_availability(client, payload):
    response = client.patch("/members/1", json=payload)
    assert response.status_code == 400


def test_unknown_member(client):
    response = client.patch("/members/999", json={"available": True})
    assert response.status_code == 404


def test_database_restart_persists(tmp_path):
    database = tmp_path / "persistent.db"
    first_app = create_app({"TESTING": True, "DATABASE": str(database)})
    with first_app.test_client() as first_client:
        assert first_client.patch("/members/2", json={"available": False}).status_code == 200
    second_app = create_app({"TESTING": True, "DATABASE": str(database)})
    with second_app.test_client() as second_client:
        members = second_client.get("/members").get_json()
        member = next(item for item in members if item["id"] == 2)
        assert member["available"] is False

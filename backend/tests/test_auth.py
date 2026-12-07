from __future__ import annotations

from datetime import datetime, timedelta, timezone

import jwt
import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.email_verification import EmailVerification
from tests.conftest import create_test_user


@pytest.mark.asyncio
async def test_register_and_login_flow(
    client: AsyncClient,
    db_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sent_codes: list[tuple[str, str]] = []

    async def fake_send_email(email: str, code: str) -> None:
        sent_codes.append((email, code))

    monkeypatch.setattr("app.api.auth.send_verification_email", fake_send_email)

    resp = await client.post("/api/auth/send-code", json={"email": "alex@example.com"})
    assert resp.status_code == 200
    assert len(sent_codes) == 1

    verification = await db_session.scalar(
        select(EmailVerification).where(EmailVerification.email == "alex@example.com")
    )
    assert verification is not None
    assert len(verification.code) == 6

    reg_resp = await client.post(
        "/api/auth/register",
        json={
            "display_name": "Alex",
            "email": "alex@example.com",
            "password": "StrongPassword1",
            "fund_password": "654321",
            "code": verification.code,
        },
    )
    assert reg_resp.status_code == 200
    token = reg_resp.json()["access_token"]

    state_resp = await client.get(
        "/api/users/me/state",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert state_resp.status_code == 200
    state = state_resp.json()
    assert state["spot_balance"] == "8000.00"
    assert state["balance"] == "2000.00"
    assert state["status"] == "Verified"

    login_resp = await client.post(
        "/api/auth/login",
        json={"email": "alex@example.com", "password": "StrongPassword1"},
    )
    assert login_resp.status_code == 200
    assert "access_token" in login_resp.json()


@pytest.mark.asyncio
async def test_malformed_jwt_subject_returns_401(client: AsyncClient) -> None:
    bad_token = jwt.encode(
        {
            "sub": "not-a-valid-uuid",
            "exp": datetime.now(timezone.utc) + timedelta(minutes=10),
        },
        settings.secret_key,
        algorithm="HS256",
    )
    resp = await client.get(
        "/api/users/me/state",
        headers={"Authorization": f"Bearer {bad_token}"},
    )
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_send_code_rate_limit(
    client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def noop_email(email: str, code: str) -> None:
        del email, code

    monkeypatch.setattr("app.api.auth.send_verification_email", noop_email)

    for _ in range(5):
        ok = await client.post("/api/auth/send-code", json={"email": "burst@example.com"})
        assert ok.status_code == 200

    blocked = await client.post("/api/auth/send-code", json={"email": "burst@example.com"})
    assert blocked.status_code == 429


@pytest.mark.asyncio
async def test_login_invalid_password_returns_400(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    await create_test_user(db_session, email="wrong@nx.local")
    resp = await client.post(
        "/api/auth/login",
        json={"email": "wrong@nx.local", "password": "WrongPassword1"},
    )
    assert resp.status_code == 400

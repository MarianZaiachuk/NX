from __future__ import annotations

import hashlib
import hmac
import json
from decimal import Decimal

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.transaction import Deposit
from tests.conftest import auth_header_for, create_test_user


@pytest.mark.asyncio
async def test_webhook_rejects_when_secret_unconfigured(
    client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "nowpayments_ipn_secret", "")
    resp = await client.post(
        "/api/wallet/webhook",
        json={"order_id": "123", "payment_status": "finished"},
        headers={"x-nowpayments-sig": "deadbeef"},
    )
    assert resp.status_code == 503


@pytest.mark.asyncio
async def test_webhook_hmac_verification_and_invalid_uuid(
    client: AsyncClient,
    db_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    secret = "test-ipn-secret"
    monkeypatch.setattr(settings, "nowpayments_ipn_secret", secret)

    bad_payload = json.dumps({"order_id": "not-a-uuid", "payment_status": "finished"}).encode()
    bad_sig = hmac.new(secret.encode(), bad_payload, hashlib.sha512).hexdigest()
    bad_uuid_resp = await client.post(
        "/api/wallet/webhook",
        content=bad_payload,
        headers={"x-nowpayments-sig": bad_sig, "Content-Type": "application/json"},
    )
    assert bad_uuid_resp.status_code == 400

    user = await create_test_user(db_session, spot_balance=Decimal("100.00"))
    deposit = Deposit(user_id=user.id, amount=Decimal("250.00"), status="Pending")
    db_session.add(deposit)
    await db_session.commit()
    await db_session.refresh(deposit)

    ok_payload = json.dumps({"order_id": str(deposit.id), "payment_status": "finished"}).encode()
    ok_sig = hmac.new(secret.encode(), ok_payload, hashlib.sha512).hexdigest()
    ok_resp = await client.post(
        "/api/wallet/webhook",
        content=ok_payload,
        headers={"x-nowpayments-sig": ok_sig, "Content-Type": "application/json"},
    )
    assert ok_resp.status_code == 200

    state_resp = await client.get("/api/users/me/state", headers=auth_header_for(user))
    assert state_resp.json()["spot_balance"] == "350.00"


@pytest.mark.asyncio
async def test_withdraw_null_fund_password_and_flat_fee(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    user_no_fp = await create_test_user(
        db_session,
        email="nofp@nx.local",
        spot_balance=Decimal("500.00"),
        fund_password=None,
    )
    resp_no_fp = await client.post(
        "/api/wallet/withdraw",
        json={"amount": "100.00", "wallet_address": "TAbc123", "fund_password": "123456"},
        headers=auth_header_for(user_no_fp),
    )
    assert resp_no_fp.status_code == 400

    user_ok = await create_test_user(
        db_session,
        email="withfp@nx.local",
        spot_balance=Decimal("500.00"),
        fund_password="123456",
    )
    resp_ok = await client.post(
        "/api/wallet/withdraw",
        json={"amount": "100.00", "wallet_address": "TValidAddress999", "fund_password": "123456"},
        headers=auth_header_for(user_ok),
    )
    assert resp_ok.status_code == 200

    faucet_resp = await client.post("/api/wallet/faucet", headers=auth_header_for(user_ok))
    assert faucet_resp.status_code == 200
    assert faucet_resp.json()["spot_balance"] == "1400.00"

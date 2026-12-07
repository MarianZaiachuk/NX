from __future__ import annotations

from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.trade import Trade, TradeStatus
from app.services.trading import process_expired_trades
from tests.conftest import auth_header_for, create_test_user


@pytest.mark.asyncio
async def test_delegate_and_settle_strategy_trade(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    user = await create_test_user(db_session, balance=Decimal("2000.00"))
    headers = auth_header_for(user)

    session_resp = await client.get("/api/session/current", headers=headers)
    assert session_resp.status_code == 200
    assert session_resp.json()["is_active"] is True
    assert session_resp.json()["is_locked"] is False

    delegate_resp = await client.post("/api/trades/delegate", headers=headers)
    assert delegate_resp.status_code == 200
    body = delegate_resp.json()
    assert body["balance"] == "1960.00"
    assert body["trade"]["stake_amount"] == "40.00"
    assert body["trade"]["profit_amount"] == "20.00"
    assert body["trade"]["payout_amount"] == "60.00"

    trade_id = body["trade"]["trade_id"]
    trade = await db_session.scalar(select(Trade))
    assert trade is not None
    trade.unlock_time = datetime.now(timezone.utc) - timedelta(seconds=5)
    await db_session.commit()

    closed = await process_expired_trades(db_session, trade_id=trade.id, batch_size=1)
    assert closed == 1

    status_resp = await client.get(f"/api/trades/status/{trade_id}", headers=headers)
    assert status_resp.status_code == 200
    assert status_resp.json()["balance"] == "2020.00"
    assert status_resp.json()["trade"]["status"] == "COMPLETED"


@pytest.mark.asyncio
async def test_today_profit_filters_previous_days(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    user = await create_test_user(db_session, balance=Decimal("1000.00"))
    now = datetime.now(timezone.utc)
    yesterday = now - timedelta(days=1)

    db_session.add_all(
        [
            Trade(
                user_id=user.id,
                status=TradeStatus.COMPLETED,
                stake_amount=Decimal("20.00"),
                payout_amount=Decimal("30.00"),
                profit_amount=Decimal("10.00"),
                unlock_time=yesterday,
                completed_at=yesterday,
            ),
            Trade(
                user_id=user.id,
                status=TradeStatus.COMPLETED,
                stake_amount=Decimal("20.00"),
                payout_amount=Decimal("25.00"),
                profit_amount=Decimal("5.00"),
                unlock_time=now,
                completed_at=now,
            ),
        ]
    )
    await db_session.commit()

    resp = await client.get("/api/users/me/state", headers=auth_header_for(user))
    assert resp.status_code == 200
    assert resp.json()["today_profit"] == "5.00"


@pytest.mark.asyncio
async def test_wallet_internal_transfer(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    user = await create_test_user(
        db_session,
        balance=Decimal("1000.00"),
        spot_balance=Decimal("500.00"),
    )
    headers = auth_header_for(user)

    resp = await client.post(
        "/api/wallet/transfer",
        json={"amount": "250.00", "from_wallet": "Funds", "to_wallet": "Spot"},
        headers=headers,
    )
    assert resp.status_code == 200
    assert resp.json()["balance"] == "750.00"
    assert resp.json()["spot_balance"] == "750.00"

    bad = await client.post(
        "/api/wallet/transfer",
        json={"amount": "9000.00", "from_wallet": "Spot", "to_wallet": "Funds"},
        headers=headers,
    )
    assert bad.status_code == 400

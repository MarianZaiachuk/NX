from __future__ import annotations

from decimal import Decimal

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from tests.conftest import auth_header_for, create_test_user


@pytest.mark.asyncio
async def test_spot_buy_sell_updates_holdings_and_balance(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    user = await create_test_user(db_session, spot_balance=Decimal("5000.00"))
    headers = auth_header_for(user)

    buy_1 = await client.post(
        "/api/spot/order",
        json={"symbol": "BTCUSDT", "side": "BUY", "amount_usdt": "1000.00", "price": "50000.00"},
        headers=headers,
    )
    assert buy_1.status_code == 200
    assert Decimal(buy_1.json()["spot_balance"]) == Decimal("3999.00")

    buy_2 = await client.post(
        "/api/spot/order",
        json={"symbol": "BTCUSDT", "side": "BUY", "amount_usdt": "1000.00", "price": "100000.00"},
        headers=headers,
    )
    assert buy_2.status_code == 200

    holdings_resp = await client.get("/api/spot/holdings", headers=headers)
    assert holdings_resp.status_code == 200
    holdings = holdings_resp.json()["holdings"]
    assert len(holdings) == 1
    assert holdings[0]["asset"] == "BTC"
    assert Decimal(holdings[0]["quantity"]) == Decimal("0.03000000")
    assert Decimal("66666.00") < Decimal(holdings[0]["avg_entry_price"]) < Decimal("66667.00")

    sell_resp = await client.post(
        "/api/spot/order",
        json={"symbol": "BTCUSDT", "side": "SELL", "quantity": "0.01500000", "price": "80000.00"},
        headers=headers,
    )
    assert sell_resp.status_code == 200
    after_sell = await client.get("/api/spot/holdings", headers=headers)
    assert Decimal(after_sell.json()["holdings"][0]["quantity"]) == Decimal("0.01500000")


@pytest.mark.asyncio
async def test_spot_validation_and_oversell_rejection(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    user = await create_test_user(db_session, spot_balance=Decimal("100.00"))
    headers = auth_header_for(user)

    insufficient = await client.post(
        "/api/spot/order",
        json={"symbol": "ETHUSDT", "side": "BUY", "amount_usdt": "500.00", "price": "2500.00"},
        headers=headers,
    )
    assert insufficient.status_code == 409

    oversell = await client.post(
        "/api/spot/order",
        json={"symbol": "ETHUSDT", "side": "SELL", "quantity": "1.0", "price": "2500.00"},
        headers=headers,
    )
    assert oversell.status_code == 409

    bad_symbol = await client.post(
        "/api/spot/order",
        json={"symbol": "SCAMUSDT", "side": "BUY", "amount_usdt": "50.00", "price": "1.00"},
        headers=headers,
    )
    assert bad_symbol.status_code == 400

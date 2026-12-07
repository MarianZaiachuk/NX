from __future__ import annotations

from decimal import Decimal

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from tests.conftest import auth_header_for, create_test_user


@pytest.mark.asyncio
async def test_admin_permissions_and_user_adjustment(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    regular = await create_test_user(db_session, email="regular@nx.local", is_admin=False)
    admin = await create_test_user(db_session, email="admin@nx.local", is_admin=True)

    forbidden = await client.get("/api/admin/users", headers=auth_header_for(regular))
    assert forbidden.status_code == 403

    users_resp = await client.get("/api/admin/users", headers=auth_header_for(admin))
    assert users_resp.status_code == 200
    assert users_resp.json()["total"] >= 2

    patch_resp = await client.patch(
        f"/api/admin/users/{regular.id}",
        json={"spot_balance": "9999.00", "status": "Verified"},
        headers=auth_header_for(admin),
    )
    assert patch_resp.status_code == 200

    updated_state = await client.get("/api/users/me/state", headers=auth_header_for(regular))
    assert Decimal(updated_state.json()["spot_balance"]) == Decimal("9999.00")

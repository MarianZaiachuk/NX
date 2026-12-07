from __future__ import annotations

import asyncio
from decimal import Decimal
from uuid import UUID

from sqlalchemy import select

from app.db.base import Base
from app.db.session import AsyncSessionLocal, engine
from app.models import SpotHolding, Trade, User  # noqa: F401 - imports register metadata

DEMO_USER_ID = UUID("32196215-0000-4000-8000-000000000001")


async def main() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncSessionLocal() as session:
        async with session.begin():
            existing = await session.scalar(select(User).where(User.id == DEMO_USER_ID))
            if existing is None:
                from app.core.security import get_password_hash
                session.add(
                    User(
                        id=DEMO_USER_ID,
                        uid=32196215,
                        email="demo@nx.local",
                        display_name="Marian Zaiachuk",
                        hashed_password=get_password_hash("DemoPass123"),
                        fund_password_hashed=get_password_hash("123456"),
                        balance=Decimal("2000.00"),
                        spot_balance=Decimal("8000.00"),
                        status="Verified",
                        has_signals_access=True,
                        referral_code="32196215",
                    )
                )
                session.add_all(
                    [
                        SpotHolding(
                            user_id=DEMO_USER_ID,
                            asset="BTC",
                            quantity=Decimal("0.04500000"),
                            avg_entry_price=Decimal("91800.0000"),
                        ),
                        SpotHolding(
                            user_id=DEMO_USER_ID,
                            asset="ETH",
                            quantity=Decimal("0.85000000"),
                            avg_entry_price=Decimal("2720.0000"),
                        ),
                    ]
                )


if __name__ == "__main__":
    asyncio.run(main())


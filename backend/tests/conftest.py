from __future__ import annotations

import secrets
import sys
from collections.abc import AsyncGenerator
from decimal import Decimal
from pathlib import Path

import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

import app.models  # noqa: E402, F401 - register SQLAlchemy metadata
from app.api.auth import login_limiter, send_code_limiter  # noqa: E402
from app.core.security import create_access_token, get_password_hash  # noqa: E402
from app.db.base import Base  # noqa: E402
from app.db.session import get_session  # noqa: E402
from app.main import app  # noqa: E402
from app.models.user import User  # noqa: E402


@pytest_asyncio.fixture()
async def db_session() -> AsyncGenerator[AsyncSession, None]:
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

    async def override_get_session() -> AsyncGenerator[AsyncSession, None]:
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_session] = override_get_session
    await send_code_limiter.reset()
    await login_limiter.reset()

    async with session_factory() as session:
        yield session

    app.dependency_overrides.clear()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()


@pytest_asyncio.fixture()
async def client(db_session: AsyncSession) -> AsyncGenerator[AsyncClient, None]:
    del db_session
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as async_client:
        yield async_client


async def create_test_user(
    session: AsyncSession,
    *,
    email: str = "trader@nx.local",
    display_name: str = "Trader",
    balance: Decimal = Decimal("2000.00"),
    spot_balance: Decimal = Decimal("8000.00"),
    status: str = "Verified",
    is_admin: bool = False,
    fund_password: str | None = "123456",
) -> User:
    uid = 10_000_000 + secrets.randbelow(89_999_999)
    user = User(
        email=email,
        display_name=display_name,
        uid=uid,
        referral_code=str(uid),
        hashed_password=get_password_hash("StrongPass1"),
        fund_password_hashed=get_password_hash(fund_password) if fund_password else None,
        balance=balance,
        spot_balance=spot_balance,
        status=status,
        has_signals_access=True,
        is_admin=is_admin,
    )
    session.add(user)
    await session.commit()
    await session.refresh(user)
    return user


def auth_header_for(user: User) -> dict[str, str]:
    token = create_access_token(subject=str(user.id))
    return {"Authorization": f"Bearer {token}"}

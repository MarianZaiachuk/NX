from __future__ import annotations

import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.ratelimit import RateLimiter
from app.core.security import create_access_token, get_password_hash, verify_password
from app.db.session import get_session
from app.models.email_verification import EmailVerification
from app.models.user import User
from app.schemas.auth import SendCodeRequest, Token, UserLogin, UserRegister
from app.services.email import send_verification_email

router = APIRouter(prefix="/auth", tags=["auth"])

send_code_limiter = RateLimiter(max_requests=5, window_seconds=60)
login_limiter = RateLimiter(max_requests=10, window_seconds=60)


def _ensure_utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)


def _client_key(request: Request, suffix: str) -> str:
    host = request.client.host if request.client else "unknown"
    return f"{host}:{suffix.lower()}"


@router.post("/send-code")
async def send_code(
    data: SendCodeRequest,
    request: Request,
    session: AsyncSession = Depends(get_session),
):
    if not await send_code_limiter.allow(_client_key(request, data.email)):
        raise HTTPException(status_code=429, detail="Too many verification requests. Please wait a minute.")

    existing = await session.scalar(select(User).where(User.email == data.email))
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    await session.execute(delete(EmailVerification).where(EmailVerification.email == data.email))

    code = f"{secrets.randbelow(1_000_000):06d}"
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=5)

    verification = EmailVerification(email=data.email, code=code, expires_at=expires_at)
    session.add(verification)
    await session.commit()

    await send_verification_email(data.email, code)
    return {"message": "Verification code sent"}


@router.post("/register", response_model=Token)
async def register(
    data: UserRegister,
    session: AsyncSession = Depends(get_session),
):
    existing = await session.scalar(select(User).where(User.email == data.email))
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    if not data.fund_password.isdigit() or len(data.fund_password) < 6:
        raise HTTPException(status_code=400, detail="Fund password must be at least 6 digits")

    verification = await session.scalar(
        select(EmailVerification)
        .where(EmailVerification.email == data.email)
        .where(EmailVerification.code == data.code)
    )
    if not verification:
        raise HTTPException(status_code=400, detail="Invalid verification code")
    if _ensure_utc(verification.expires_at) < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Verification code expired")

    referrer_id = None
    if data.referral_code:
        referrer = await session.scalar(
            select(User).where(User.referral_code == data.referral_code)
        )
        if referrer:
            referrer_id = referrer.id

    while True:
        new_uid = 10_000_000 + secrets.randbelow(90_000_000)
        existing_uid = await session.scalar(select(User).where(User.uid == new_uid))
        if not existing_uid:
            break

    user = User(
        email=data.email,
        display_name=data.display_name,
        hashed_password=get_password_hash(data.password),
        fund_password_hashed=get_password_hash(data.fund_password),
        balance=settings.initial_vault_balance,
        spot_balance=settings.initial_spot_balance,
        status="Verified",
        has_signals_access=True,
        referral_code=str(new_uid),
        uid=new_uid,
        referred_by_id=referrer_id,
    )
    session.add(user)
    await session.execute(delete(EmailVerification).where(EmailVerification.email == data.email))
    await session.commit()
    await session.refresh(user)

    access_token = create_access_token(subject=str(user.id))
    return Token(access_token=access_token, token_type="bearer")


@router.post("/login", response_model=Token)
async def login(
    data: UserLogin,
    request: Request,
    session: AsyncSession = Depends(get_session),
):
    if not await login_limiter.allow(_client_key(request, data.email)):
        raise HTTPException(status_code=429, detail="Too many login attempts. Please wait a minute.")

    user = await session.scalar(select(User).where(User.email == data.email))
    if not user or not user.hashed_password or not verify_password(data.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect email or password")

    access_token = create_access_token(subject=str(user.id))
    return Token(access_token=access_token, token_type="bearer")

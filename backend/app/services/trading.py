from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timedelta, timezone
from decimal import ROUND_DOWN, Decimal
from uuid import UUID

from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models import SpotHolding, SpotOrder, Trade, TradeStatus, User
from app.schemas.trading import SpotHoldingView, SpotOrderView, TradeView, UserStateResponse

SUPPORTED_SPOT_PRICES: dict[str, Decimal] = {
    "BTCUSDT": Decimal("96420.00"),
    "ETHUSDT": Decimal("2845.50"),
    "SOLUSDT": Decimal("194.20"),
    "BNBUSDT": Decimal("642.10"),
    "XRPUSDT": Decimal("2.48"),
    "ADAUSDT": Decimal("0.78"),
    "DOGEUSDT": Decimal("0.26"),
    "AVAXUSDT": Decimal("26.40"),
    "LINKUSDT": Decimal("18.90"),
    "DOTUSDT": Decimal("4.95"),
}


class TradingError(Exception):
    pass


class UserNotFoundError(TradingError):
    pass


class TradeNotFoundError(TradingError):
    pass


class InsufficientBalanceError(TradingError):
    pass


class SessionLockedError(TradingError):
    pass


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def to_trade_view(trade: Trade) -> TradeView:
    return TradeView(
        trade_id=trade.id,
        status=trade.status,
        stake_amount=trade.stake_amount,
        payout_amount=trade.payout_amount,
        profit_amount=trade.profit_amount,
        unlock_time=trade.unlock_time,
        created_at=trade.created_at,
        completed_at=trade.completed_at,
    )


def to_spot_order_view(order: SpotOrder) -> SpotOrderView:
    return SpotOrderView(
        id=order.id,
        symbol=order.symbol,
        asset=order.asset,
        side=order.side,
        quantity=order.quantity,
        price=order.price,
        notional_usdt=order.notional_usdt,
        fee_usdt=order.fee_usdt,
        created_at=order.created_at,
    )


def get_global_session(
    has_referral_deposit_met: bool = True,
    has_signals_access: bool = True,
) -> tuple[bool, datetime, datetime, bool]:
    """Return 24/7 open simulator window (is_active, session_start, session_end, is_locked)."""
    del has_referral_deposit_met, has_signals_access
    now = utc_now()
    start = now.replace(minute=0, second=0, microsecond=0)
    end = start + timedelta(hours=1)
    return True, start, end, False


async def create_delegated_trade(
    session: AsyncSession,
    *,
    user_id: UUID,
) -> tuple[User, Trade]:
    user_result = await session.execute(
        select(User)
        .where(User.id == user_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    user = user_result.scalar_one_or_none()
    if user is None:
        raise UserNotFoundError(f"User {user_id} was not found")

    is_active, _, _, is_locked = get_global_session()
    if is_locked:
        raise SessionLockedError("Strategy window is locked.")
    if not is_active:
        raise TradingError("Strategy simulator is currently paused.")

    active_trade = await session.scalar(
        select(Trade).where(Trade.user_id == user_id, Trade.status == TradeStatus.IN_PROGRESS).limit(1)
    )
    if active_trade:
        raise TradingError("An active strategy run is already in progress.")

    today_start = datetime.combine(utc_now().date(), datetime.min.time(), tzinfo=timezone.utc)
    trades_today = await session.scalar(
        select(func.count(Trade.id))
        .where(Trade.user_id == user_id, Trade.created_at >= today_start)
    ) or 0
    if trades_today >= 20:
        raise TradingError("Daily simulator run limit (20/20) reached. Try again tomorrow.")

    stake = (user.balance * Decimal("0.02")).quantize(Decimal("0.01"))
    if stake < Decimal("1.00") and user.balance >= Decimal("1.00"):
        stake = min(user.balance, settings.trade_stake_amount)
    profit = (stake * Decimal("0.50")).quantize(Decimal("0.01"))
    payout = stake + profit

    if user.balance < stake or stake <= 0:
        raise InsufficientBalanceError("Insufficient strategy vault balance to run this simulation.")

    unlock_time = utc_now() + timedelta(minutes=settings.trade_duration_minutes)

    user.balance -= stake
    trade = Trade(
        user_id=user.id,
        status=TradeStatus.IN_PROGRESS,
        stake_amount=stake,
        payout_amount=payout,
        profit_amount=profit,
        unlock_time=unlock_time,
    )
    session.add(trade)
    await session.commit()

    return user, trade


async def get_user_state(session: AsyncSession, *, user_id: UUID) -> UserStateResponse:
    user = await session.get(User, user_id)
    if user is None:
        raise UserNotFoundError(f"User {user_id} was not found")

    active_trade = (
        await session.execute(
            select(Trade)
            .where(Trade.user_id == user_id, Trade.status == TradeStatus.IN_PROGRESS)
            .order_by(Trade.unlock_time.asc())
            .limit(1)
        )
    ).scalar_one_or_none()

    latest_trade = (
        await session.execute(
            select(Trade)
            .where(Trade.user_id == user_id)
            .order_by(Trade.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()

    today_start = datetime.combine(utc_now().date(), datetime.min.time(), tzinfo=timezone.utc)
    today_profit = await session.scalar(
        select(func.sum(Trade.profit_amount))
        .where(
            Trade.user_id == user_id,
            Trade.status == TradeStatus.COMPLETED,
            Trade.completed_at >= today_start,
        )
    ) or Decimal("0.00")

    return UserStateResponse(
        user_id=user.id,
        uid=user.uid,
        email=user.email,
        phone=user.phone,
        referral_code=user.referral_code,
        display_name=user.display_name,
        status=user.status,
        balance=user.balance,
        spot_balance=user.spot_balance,
        total_deposit=user.total_deposit,
        today_profit=today_profit,
        is_admin=user.is_admin,
        has_signals_access=True,
        agent_level=getattr(user, "agent_level", 0),
        active_trade=to_trade_view(active_trade) if active_trade else None,
        latest_trade=to_trade_view(latest_trade) if latest_trade else None,
        server_time=utc_now(),
    )


async def get_trade_state(session: AsyncSession, *, user_id: UUID, trade_id: UUID) -> tuple[User, Trade]:
    user = await session.get(User, user_id)
    if user is None:
        raise UserNotFoundError(f"User {user_id} was not found")

    trade = (
        await session.execute(
            select(Trade).where(Trade.id == trade_id, Trade.user_id == user_id)
        )
    ).scalar_one_or_none()
    if trade is None:
        raise TradeNotFoundError(f"Trade {trade_id} was not found")

    return user, trade


async def get_trade_history(session: AsyncSession, *, user_id: UUID, limit: int = 50) -> list[TradeView]:
    trades = (
        await session.scalars(
            select(Trade)
            .where(Trade.user_id == user_id)
            .order_by(Trade.created_at.desc())
            .limit(limit)
        )
    ).all()
    return [to_trade_view(trade) for trade in trades]


async def execute_spot_order(
    session: AsyncSession,
    *,
    user_id: UUID,
    symbol: str,
    side: str,
    amount_usdt: Decimal | None = None,
    quantity: Decimal | None = None,
    price: Decimal | None = None,
) -> tuple[User, SpotOrder]:
    """Execute a simulated spot market BUY or SELL order with row locking."""
    normalized_symbol = symbol.strip().upper()
    if normalized_symbol not in SUPPORTED_SPOT_PRICES:
        raise TradingError(f"Unsupported spot symbol: {symbol}")

    normalized_side = side.strip().upper()
    if normalized_side not in {"BUY", "SELL"}:
        raise TradingError("Side must be BUY or SELL")

    exec_price = price if price is not None else SUPPORTED_SPOT_PRICES[normalized_symbol]
    if exec_price <= 0:
        raise TradingError("Execution price must be positive")
    exec_price = exec_price.quantize(Decimal("0.0001"))

    asset = normalized_symbol.removesuffix("USDT")

    user = await session.scalar(
        select(User).where(User.id == user_id).with_for_update()
    )
    if user is None:
        raise UserNotFoundError(f"User {user_id} was not found")

    holding = await session.scalar(
        select(SpotHolding)
        .where(SpotHolding.user_id == user_id, SpotHolding.asset == asset)
        .with_for_update()
    )

    if normalized_side == "BUY":
        if amount_usdt is not None:
            if amount_usdt <= 0:
                raise TradingError("Order amount must be positive")
            notional = amount_usdt.quantize(Decimal("0.01"))
            qty = (notional / exec_price).quantize(Decimal("0.00000001"), rounding=ROUND_DOWN)
        elif quantity is not None:
            if quantity <= 0:
                raise TradingError("Order quantity must be positive")
            qty = quantity.quantize(Decimal("0.00000001"), rounding=ROUND_DOWN)
            notional = (qty * exec_price).quantize(Decimal("0.01"))
        else:
            raise TradingError("Either amount_usdt or quantity is required")

        if qty <= 0 or notional < Decimal("1.00"):
            raise TradingError("Minimum spot order size is 1.00 USDT")

        fee = (notional * settings.spot_fee_rate).quantize(Decimal("0.0001"))
        total_debit = (notional + fee).quantize(Decimal("0.01"))
        if user.spot_balance < total_debit:
            raise InsufficientBalanceError("Insufficient USDT spot balance")

        user.spot_balance = (user.spot_balance - total_debit).quantize(Decimal("0.01"))

        if holding is None:
            holding = SpotHolding(
                user_id=user.id,
                asset=asset,
                quantity=qty,
                avg_entry_price=exec_price,
            )
            session.add(holding)
        else:
            existing_cost = holding.quantity * holding.avg_entry_price
            new_cost = qty * exec_price
            total_qty = (holding.quantity + qty).quantize(Decimal("0.00000001"))
            holding.avg_entry_price = ((existing_cost + new_cost) / total_qty).quantize(Decimal("0.0001"))
            holding.quantity = total_qty
    else:
        if holding is None or holding.quantity <= 0:
            raise InsufficientBalanceError(f"No {asset} balance available to sell")

        if quantity is not None:
            if quantity <= 0:
                raise TradingError("Order quantity must be positive")
            qty = quantity.quantize(Decimal("0.00000001"), rounding=ROUND_DOWN)
        elif amount_usdt is not None:
            if amount_usdt <= 0:
                raise TradingError("Order amount must be positive")
            qty = (amount_usdt / exec_price).quantize(Decimal("0.00000001"), rounding=ROUND_DOWN)
        else:
            raise TradingError("Either quantity or amount_usdt is required")

        if qty <= 0:
            raise TradingError("Sell quantity is too small")
        if holding.quantity < qty:
            raise InsufficientBalanceError(f"Insufficient {asset} holdings")

        notional = (qty * exec_price).quantize(Decimal("0.01"))
        if notional < Decimal("1.00"):
            raise TradingError("Minimum spot order size is 1.00 USDT")

        fee = (notional * settings.spot_fee_rate).quantize(Decimal("0.0001"))
        net_credit = max(Decimal("0.00"), (notional - fee).quantize(Decimal("0.01")))
        user.spot_balance = (user.spot_balance + net_credit).quantize(Decimal("0.01"))

        remaining_qty = (holding.quantity - qty).quantize(Decimal("0.00000001"))
        if remaining_qty <= Decimal("0"):
            await session.delete(holding)
        else:
            holding.quantity = remaining_qty

    order = SpotOrder(
        user_id=user.id,
        symbol=normalized_symbol,
        asset=asset,
        side=normalized_side,
        quantity=qty,
        price=exec_price,
        notional_usdt=notional,
        fee_usdt=fee,
    )
    session.add(order)
    await session.commit()
    await session.refresh(order)
    return user, order


async def get_spot_holdings(session: AsyncSession, *, user_id: UUID) -> list[SpotHoldingView]:
    rows = (
        await session.scalars(
            select(SpotHolding)
            .where(SpotHolding.user_id == user_id, SpotHolding.quantity > 0)
            .order_by(SpotHolding.asset.asc())
        )
    ).all()
    return [
        SpotHoldingView(
            asset=row.asset,
            quantity=row.quantity,
            avg_entry_price=row.avg_entry_price,
        )
        for row in rows
    ]


async def get_spot_orders(session: AsyncSession, *, user_id: UUID, limit: int = 50) -> list[SpotOrderView]:
    rows = (
        await session.scalars(
            select(SpotOrder)
            .where(SpotOrder.user_id == user_id)
            .order_by(SpotOrder.created_at.desc())
            .limit(limit)
        )
    ).all()
    return [to_spot_order_view(row) for row in rows]


def _expired_trade_stmt(*, trade_id: UUID | None, batch_size: int) -> Select[tuple[Trade]]:
    stmt = (
        select(Trade)
        .where(
            Trade.status == TradeStatus.IN_PROGRESS,
            Trade.unlock_time <= utc_now(),
        )
        .order_by(Trade.unlock_time.asc(), Trade.id.asc())
        .limit(batch_size)
        .with_for_update(skip_locked=True)
    )
    if trade_id is not None:
        stmt = stmt.where(Trade.id == trade_id)
    return stmt


async def process_expired_trades(
    session: AsyncSession,
    *,
    trade_id: UUID | None = None,
    batch_size: int | None = None,
) -> int:
    """Close expired trades and credit payouts with deterministic user lock ordering."""
    limit = batch_size or settings.trade_batch_size
    now = utc_now()

    trades = (
        await session.execute(_expired_trade_stmt(trade_id=trade_id, batch_size=limit))
    ).scalars().all()
    if not trades:
        return 0

    payouts_by_user: dict[UUID, Decimal] = defaultdict(lambda: Decimal("0.00"))
    for trade in trades:
        payouts_by_user[trade.user_id] += trade.payout_amount

    user_ids = sorted(payouts_by_user)
    users = (
        await session.execute(
            select(User)
            .where(User.id.in_(user_ids))
            .order_by(User.id.asc())
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    ).scalars().all()
    users_by_id = {user.id: user for user in users}

    for trade in trades:
        user = users_by_id.get(trade.user_id)
        if user is None:
            continue
        user.balance += trade.payout_amount
        trade.status = TradeStatus.COMPLETED
        trade.completed_at = now

    await session.commit()
    return len(trades)

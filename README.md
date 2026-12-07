# NX Exchange | Crypto & Paper-Trading Simulator

[Live Demo](https://marianzaiachuk.github.io/NX/) | [Українська версія](./README.uk.md)

NX Exchange is a full-stack crypto exchange and paper-trading simulator built with FastAPI, SQLAlchemy 2.0, Celery, React 18, Tailwind CSS, and TradingView Lightweight Charts. It combines a concurrent spot order engine, a row-locked automated strategy simulator, real-time Binance market feeds with offline fallback, and a standalone static demo mode for GitHub Pages.

## Key Engineering Highlights

- **Spot Market Engine:** `POST /api/spot/order`, `GET /api/spot/holdings`, and `GET /api/spot/orders` execute simulated BUY/SELL market orders with row-level `SELECT ... FOR UPDATE` locking, weighted average entry price tracking in `spot_holdings`, and immutable execution records in `spot_orders`.
- **Concurrent Timed Settlement:** The timed vault simulator (`POST /api/trades/delegate`) and worker task (`process_expired_trades`) use PostgreSQL `FOR UPDATE SKIP LOCKED` together with deterministic UUID-sorted user locking to settle expired runs without race conditions or deadlocks.
- **Security Hardening:**
  - Strict HMAC-SHA512 webhook verification with `hmac.compare_digest` and explicit HTTP 503 failure when `NOWPAYMENTS_IPN_SECRET` is unset.
  - Safe JWT `sub` UUID parsing (HTTP 401 on malformed tokens instead of HTTP 500) and `secrets.randbelow` OTP/UID generation.
  - Sliding-window in-memory `RateLimiter` on authentication endpoints (`/auth/send-code` and `/auth/login`).
  - Production startup guard (`validate_runtime_security`) rejecting default dev JWT signing secrets.
- **Apple-Inspired UI/UX (EN / UA, Light / Dark):** Desktop sidebar and mobile tab bar workspace supporting live Binance OHLC candlesticks, instant pair and timeframe switching (`1m`, `5m`, `15m`, `1h`, `4h`), live order book ladder, and a built-in Paper USDT Faucet (`+$1,000`).
- **Automated Tests & CI:** 13 async `pytest` integration tests running on in-memory SQLite (`aiosqlite`) plus `ruff` linting via `.github/workflows/ci.yml`.

## Tech Stack

- **Backend:** Python 3.11, FastAPI, Pydantic v2, SQLAlchemy 2.0 (Async), Alembic, PostgreSQL (`asyncpg`), Celery + Beat (`redis`).
- **Frontend:** React 18, Vite, Tailwind CSS, TradingView `lightweight-charts`, Lucide Icons, React Router v6.
- **Testing & Quality:** `pytest`, `pytest-asyncio`, `aiosqlite`, `httpx`, `ruff`, GitHub Actions CI.

## Repository Layout

```text
NX/
├── .github/workflows/ci.yml    # Backend ruff + pytest and frontend demo build checks
├── DESIGN.md                   # UI design tokens and typography rules
├── docker-compose.yml          # PostgreSQL, Redis, FastAPI, and Celery worker + beat
├── backend/
│   ├── app/
│   │   ├── api/                # auth, routes (spot + strategy), wallet, admin, deps
│   │   ├── core/               # config, security, ratelimit
│   │   ├── models/             # portable SQLAlchemy models (User, Trade, SpotHolding, SpotOrder, etc.)
│   │   ├── schemas/            # Pydantic request/response contracts
│   │   ├── services/           # trading execution & settlement logic
│   │   └── worker/             # Celery app & 60s Beat expiration task
│   └── tests/                  # pytest test suite (auth, spot, trading, wallet security, admin)
└── frontend/
    └── src/
        ├── components/         # Layout, BottomNav, PriceChart, Wallet modals
        ├── context/            # AuthContext, LanguageContext, ThemeContext
        ├── lib/                # api client, demoBackend fetch interceptor, i18n, markets
        └── pages/              # Overview, Markets, TradingTerminal, Portfolio, Account, Admin
```

## Quick Start

### 1. Run Backend Checks & Tests

```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
ruff check app tests
pytest -v
```

### 2. Run Full Stack with Docker

```bash
docker compose up --build
```

Backend API runs on `http://localhost:8000` (Swagger docs at `/docs`), and frontend runs on Vite or your reverse proxy.

### 3. Build & Preview Static Demo Mode (No Backend Required)

```bash
cd frontend
npm ci
VITE_DEMO_MODE=true VITE_BASE_PATH=/ npm run build
npm run preview
```

In Demo Mode, a `window.fetch` interceptor persists virtual Spot (`$8,000`), Strategy Vault (`$2,000`), initial `BTC`/`ETH` holdings, spot order history, and 10-second strategy settlements in `localStorage`.

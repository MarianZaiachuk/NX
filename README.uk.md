# NX Exchange | Криптобіржа та симулятор торгівлі

[Живе демо](https://marianzaiachuk.github.io/NX/) | [English version](./README.md)

NX Exchange є full-stack платформою для симуляції спотової торгівлі та автоматизованих стратегій, побудованою на FastAPI, SQLAlchemy 2.0, Celery, React 18, Tailwind CSS і TradingView Lightweight Charts. Застосунок поєднує бекенд із конкурентним блокуванням транзакцій, живі ринкові графіки Binance з локальним фолбеком та автономний демо-режим для GitHub Pages.

## Основні інженерні рішення

- **Спотовий торговий рушій:** Ендпоінти `POST /api/spot/order`, `GET /api/spot/holdings` і `GET /api/spot/orders` виконують ринкові ордери BUY/SELL із блокуванням рядків `SELECT ... FOR UPDATE`, перерахунком середньої ціни входу в `spot_holdings` та збереженням журналу ордерів у `spot_orders`.
- **Конкурентний розрахунок позицій:** Фоновий воркер (`process_expired_trades`) використовує `FOR UPDATE SKIP LOCKED` і детерміноване впорядкування блокувань користувачів за UUID, щоб уникати стану гонки та взаємоблокувань (deadlocks).
- **Безпека бекенду:**
  - Перевірка підписів вебхуків HMAC-SHA512 через `hmac.compare_digest` із відмовою (HTTP 503), якщо `NOWPAYMENTS_IPN_SECRET` не налаштований.
  - Безпечний парсинг UUID із JWT `sub` (HTTP 401 замість 500) та криптографічна генерація кодів через `secrets.randbelow`.
  - Вбудований `RateLimiter` зі ковзним вікном для `/auth/send-code` та `/auth/login`.
  - Перевірка `SECRET_KEY` на старті в production-режимі (`validate_runtime_security`).
- **Адаптивний інтерфейс (EN / UA, Light / Dark):** Десктопний сайдбар та мобільна нижня навігація, живі свічкові графіки Binance (`1m`, `5m`, `15m`, `1h`, `4h`), стакан ордерів, пошук ринків та кран віртуальних USDT (`+$1,000`).
- **Автоматизовані тести та CI:** 13 інтеграційних тестів на `pytest` з `aiosqlite` та перевірка коду через `ruff` у `.github/workflows/ci.yml`.

## Локальний запуск і перевірка

### Бекенд тести та лінтер

```bash
cd backend
pip install -r requirements-dev.txt
ruff check app tests
pytest -v
```

### Демо-збірка фронтенду (без запуску БД)

```bash
cd frontend
npm ci
VITE_DEMO_MODE=true VITE_BASE_PATH=/ npm run build
npm run preview
```

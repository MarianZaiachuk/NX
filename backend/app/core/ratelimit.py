from __future__ import annotations

import asyncio
import time
from collections import defaultdict, deque


class RateLimiter:
    """In-memory sliding-window rate limiter keyed by client/account identifier."""

    def __init__(self, max_requests: int = 5, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = asyncio.Lock()

    async def allow(self, key: str) -> bool:
        """Record a request for ``key`` and return False if the window quota is exceeded."""
        now = time.monotonic()
        cutoff = now - self.window_seconds
        async with self._lock:
            bucket = self._hits[key]
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            if len(bucket) >= self.max_requests:
                return False
            bucket.append(now)
            return True

    async def reset(self) -> None:
        """Clear all recorded rate-limit buckets (used in test fixtures)."""
        async with self._lock:
            self._hits.clear()

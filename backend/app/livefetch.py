"""Live rescue for searches the local catalog cannot answer.

The catalog answers almost everything instantly. When a search finds too few on-topic videos, this
asks YouTube once, saves the good results into the catalog (so the next person gets them locally),
and goes away. It is built to never hurt the site:

* it runs only for a weak search, never for one the catalog already answers
* a query is looked up at most once a week, whatever the result
* a daily cap (LIVE_DAILY, default 40 searches, about 4,000 quota units) protects the YouTube quota
* at most two lookups run at once, and each gives up after LIVE_TIMEOUT seconds (default 8)
* any error, quota or network, is swallowed: the search just carries on with what the catalog has
* LIVE_FETCH=0 turns it off
"""

import asyncio
import logging
import os
import re
import time

from . import catalog, relevance
from .config import Settings
from .sources import youtube

log = logging.getLogger("geekstube.live")
_gate = asyncio.Semaphore(2)
MIN_SECONDS = 120
MIN_VIEWS = 500
ENOUGH = 3  # on-topic catalog hits at or above this: no live lookup


def _enabled() -> bool:
    return os.getenv("LIVE_FETCH", "1") not in ("0", "false", "no")


def _daily_cap() -> int:
    return int(os.getenv("LIVE_DAILY", "40") or 40)


def _norm(q: str) -> str:
    return re.sub(r"\s+", " ", q.lower()).strip()[:200]


def is_weak(query: str) -> bool:
    toks = relevance.core_tokens(query)
    rows = catalog.search(query, limit=20)
    good = [r for r in rows if relevance.is_relevant(toks, f"{r['title']} {r['channel']}")] if toks else rows
    return len(good) < ENOUGH


def _take_budget() -> bool:
    """One unit of today's allowance, or False when it is used up."""
    today = time.strftime("%Y-%m-%d", time.gmtime())
    day, _, n = (catalog.get_state("live-day") or "").partition(":")
    used = int(n or 0) if day == today else 0
    if used >= _daily_cap():
        return False
    catalog.set_state("live-day", f"{today}:{used + 1}")
    return True


async def _fetch(query: str, s: Settings) -> int:
    ids = await youtube.search_ids(query, s, limit=15)
    if not ids:
        return 0
    info = await youtube._api_details(ids, s)
    toks = relevance.core_tokens(query)
    good = [
        dict(v, topics=relevance.topic_text(query) or query)
        for v in info.values()
        if v["duration"] >= MIN_SECONDS and v["views"] >= MIN_VIEWS
        and (not toks or relevance.is_relevant(toks, f"{v['title']} {v['channel']}"))
    ]
    return catalog.upsert(good, source="live")


async def rescue(query: str, s: Settings) -> int:
    """Try to fill a gap in the catalog. Returns how many new videos were saved (0 on any problem)."""
    try:
        if not _enabled() or not s.has_youtube:
            return 0
        key = f"live:{_norm(query)}"
        seen = catalog.get_state(key)
        if seen and time.time() - float(seen) < 7 * 86400:
            return 0
        if not is_weak(query) or not _take_budget():
            return 0
        catalog.set_state(key, str(time.time()))  # mark first: a timeout or error must not repeat the lookup
        timeout = float(os.getenv("LIVE_TIMEOUT", "8") or 8)
        async with _gate:
            added = await asyncio.wait_for(_fetch(query, s), timeout=timeout)
        log.info("live rescue %r: %s new videos", query, added)
        return added
    except asyncio.CancelledError:
        raise
    except Exception:
        log.exception("live rescue failed for %r (ignored)", query)
        return 0

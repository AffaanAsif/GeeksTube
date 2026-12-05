"""Papers and articles for a query, paged, with a small in-memory cache so repeat views are free."""

import asyncio
import time

from .config import Settings
from .models import ResourcesResponse
from .sources import articles, papers

TTL = 6 * 3600
_cache: dict[tuple, tuple[float, ResourcesResponse]] = {}


async def find(
    query: str, s: Settings, kind: str = "all", page: int = 1, sort: str = "cited", surveys: bool = False,
) -> ResourcesResponse:
    key = (query.strip().lower(), kind, page, sort, surveys)
    hit = _cache.get(key)
    if hit and time.time() - hit[0] < TTL:
        return hit[1]
    p: list = []
    a: list = []
    jobs = []
    if kind in ("all", "papers"):
        jobs.append(papers.search(query, s, page=page, sort=sort, surveys=surveys))
    if kind in ("all", "articles"):
        jobs.append(articles.search(query, s, page=page))
    got = await asyncio.gather(*jobs)
    if kind == "articles":
        a = got[0]
    else:
        p = got[0]
        if kind == "all":
            a = got[1]
    resp = ResourcesResponse(query=query, page=page, papers=p, articles=a, more_papers=len(p) >= 8, more_articles=len(a) >= 8)
    if p or a:  # do not cache a total miss: the sources may only be briefly down
        if len(_cache) > 500:
            _cache.clear()
        _cache[key] = (time.time(), resp)
    return resp

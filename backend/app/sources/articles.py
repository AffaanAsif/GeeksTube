"""Free reading: Wikipedia for background, Hacker News for well-regarded articles and docs."""

import asyncio
import re

import httpx

from .. import relevance
from ..config import Settings
from ..models import Resource

WIKI = "https://en.wikipedia.org/w/api.php"
ALGOLIA = "https://hn.algolia.com/api/v1/search"
DEVTO = "https://dev.to/api/articles"
_SKIP = re.compile(r"youtube\.com|youtu\.be|twitter\.com|x\.com|reddit\.com", re.I)


def _strip(html: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html or "")).strip()


async def wikipedia(query: str, client: httpx.AsyncClient, limit: int = 3) -> list[Resource]:
    try:
        r = await client.get(
            WIKI,
            params={"action": "query", "list": "search", "srsearch": query, "srlimit": limit,
                    "format": "json"},
        )
        hits = r.json()["query"]["search"] if r.status_code == 200 else []
    except (httpx.HTTPError, ValueError, KeyError):
        return []
    return [
        Resource(
            kind="article", source="Wikipedia", title=h["title"],
            url="https://en.wikipedia.org/wiki/" + h["title"].replace(" ", "_"),
            summary=_strip(h.get("snippet", ""))[:240],
        )
        for h in hits
    ]


async def hn_articles(query: str, client: httpx.AsyncClient, page: int = 1, limit: int = 20) -> list[Resource]:
    try:
        r = await client.get(
            ALGOLIA,
            params={"query": query, "tags": "story", "numericFilters": "points>=30", "hitsPerPage": 40, "page": page - 1},
        )
        hits = r.json().get("hits", []) if r.status_code == 200 else []
    except (httpx.HTTPError, ValueError):
        return []
    out: list[Resource] = []
    for h in hits:
        url = h.get("url") or ""
        if not url or _SKIP.search(url) or not h.get("title"):
            continue
        out.append(
            Resource(
                kind="article", source="Hacker News", title=h["title"], url=url,
                citations=int(h.get("points") or 0),
                summary=f"{h.get('points', 0)} points · {h.get('num_comments', 0)} comments on Hacker News",
            )
        )
        if len(out) >= limit:
            break
    return out


async def devto(query: str, client: httpx.AsyncClient, page: int = 1) -> list[Resource]:
    """Tutorials on dev.to, found by tag (only works for a single-word topic)."""
    toks = relevance.core_tokens(query)
    if len(toks) != 1:
        return []
    tag = re.sub(r"[^a-z0-9]", "", toks[0].replace("c++", "cpp").replace("c#", "csharp"))
    if not tag:
        return []
    try:
        r = await client.get(DEVTO, params={"tag": tag, "top": 365, "per_page": 20, "page": page})
        items = r.json() if r.status_code == 200 else []
    except (httpx.HTTPError, ValueError):
        return []
    return [
        Resource(
            kind="article", source="dev.to", title=i["title"], url=i["url"],
            citations=int(i.get("public_reactions_count") or 0),
            summary=_strip(i.get("description") or "")[:240],
        )
        for i in items if isinstance(i, dict) and i.get("title") and i.get("url")
    ]


async def search(query: str, s: Settings, page: int = 1) -> list[Resource]:
    """One page of articles. Only pieces whose title mentions the topic are kept."""
    toks = relevance.core_tokens(query)
    headers = {"User-Agent": s.reddit_user_agent}
    async with httpx.AsyncClient(timeout=15, headers=headers) as client:
        tasks = [hn_articles(query, client, page), devto(query, client, page)]
        if page == 1:
            tasks.append(wikipedia(query, client))
        got = await asyncio.gather(*tasks)
    seen: set[str] = set()
    out: list[Resource] = []
    for item in [x for part in got for x in part]:
        if item.source != "Wikipedia" and not relevance.is_relevant(toks, item.title):
            continue
        if item.url in seen:
            continue
        seen.add(item.url)
        out.append(item)
    out.sort(key=lambda x: (x.source != "Wikipedia", -(x.citations or 0)))
    return out

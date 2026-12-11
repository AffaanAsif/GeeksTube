"""Hacker News via the free Algolia search API: comments that mention YouTube."""

import httpx

from ..config import Settings
from ..extract import snippet_around, videos_in_text
from ..models import Mention


async def search_stories(query: str, s: Settings, limit: int = 40) -> list[Mention]:
    """Stories that ARE a YouTube link and match the topic, for example "C++" or "linux hacking"."""
    import asyncio

    async def one(client: httpx.AsyncClient, q: str) -> list[dict]:
        return await _page(client, {"query": q, "tags": "story", "hitsPerPage": limit})

    async with httpx.AsyncClient(timeout=20) as client:
        batches = await asyncio.gather(one(client, f"{query} youtube"), one(client, query))
    out: list[Mention] = []
    seen: set[str] = set()
    for hits in batches:
        for hit in hits:
            oid = hit.get("objectID")
            if not hit.get("url") or oid in seen:
                continue
            seen.add(oid)
            for vid, start in videos_in_text(hit["url"]):
                out.append(
                    Mention(
                        video_id=vid, start=start, source="hackernews", community="Hacker News",
                        thread_id=f"hn:{oid}",
                        thread_url=f"https://news.ycombinator.com/item?id={oid}",
                        votes=max(int(hit.get("points") or 0), 0),
                        snippet=snippet_around(hit.get("title") or ""),
                    )
                )
    return out


async def search(query: str, s: Settings, limit: int = 30) -> list[Mention]:
    async with httpx.AsyncClient(timeout=20) as client:
        r = await client.get(
            "https://hn.algolia.com/api/v1/search",
            params={"query": f"{query} youtube", "tags": "comment", "hitsPerPage": limit},
        )
    if r.status_code != 200:
        return []
    out: list[Mention] = []
    for hit in r.json().get("hits", []):
        text = hit.get("comment_text") or ""
        for vid, start in videos_in_text(text):
            out.append(
                Mention(
                    video_id=vid,
                    start=start,
                    source="hackernews",
                    community="Hacker News",
                    thread_id=f"hn:{hit.get('story_id')}",
                    thread_url=f"https://news.ycombinator.com/item?id={hit['objectID']}",
                    votes=max(int(hit.get("points") or 0), 0),
                    snippet=snippet_around(text),
                )
            )
    return out


ALGOLIA = "https://hn.algolia.com/api/v1/search"


async def _page(client: httpx.AsyncClient, params: dict) -> list[dict]:
    try:
        r = await client.get(ALGOLIA, params=params)
    except httpx.HTTPError:
        return []
    return r.json().get("hits", []) if r.status_code == 200 else []


async def video_feed(
    s: Settings, since_year: int = 2013, pages: int = 2, min_points: int = 3, quarterly: bool = False
) -> list[Mention]:
    """Videos Hacker News keeps recommending: stories that ARE a YouTube link, plus comments that link one.

    Algolia only returns the first 1,000 hits of a query, so the story crawl is split into one
    window per year (or per quarter when `quarterly` is set). That reaches thousands of videos
    instead of a few hundred.
    """
    import asyncio
    from datetime import datetime, timezone

    now_year = datetime.now(timezone.utc).year
    sem = asyncio.Semaphore(8)

    async def limited(client: httpx.AsyncClient, params: dict) -> list[dict]:
        async with sem:
            return await _page(client, params)

    out: list[Mention] = []
    async with httpx.AsyncClient(timeout=20) as client:
        jobs = []
        for year in range(since_year, now_year + 1):
            spans = [(1, 4), (4, 7), (7, 10), (10, 13)] if quarterly else [(1, 13)]
            for m1, m2 in spans:
                lo = int(datetime(year, m1, 1, tzinfo=timezone.utc).timestamp())
                hi = int(
                    datetime(year + (m2 > 12), 1 if m2 > 12 else m2, 1, tzinfo=timezone.utc).timestamp()
                )
                for site in ("youtube.com", "youtu.be"):
                    for p in range(pages):
                        jobs.append(limited(client, {
                            "query": site, "tags": "story", "restrictSearchableAttributes": "url",
                            "numericFilters": f"points>={min_points},created_at_i>={lo},created_at_i<{hi}",
                            "hitsPerPage": 100, "page": p,
                        }))
        for p in range(3):
            jobs.append(limited(client, {
                "query": "youtube.com/watch youtu.be", "tags": "comment",
                "restrictSearchableAttributes": "comment_text", "hitsPerPage": 100, "page": p,
            }))
        results = await asyncio.gather(*jobs)
    seen: set[tuple[str, str]] = set()
    for hits in results:
        for hit in hits:
            if hit.get("url"):  # a story whose link is the video
                found = [(v, st) for v, st in videos_in_text(hit["url"])]
                text = hit.get("title") or ""
            else:  # a comment
                text = hit.get("comment_text") or ""
                found = videos_in_text(text)
            votes = int(hit.get("points") or 0)
            for vid, start in found:
                key = (vid, hit["objectID"])
                if key in seen:
                    continue
                seen.add(key)
                out.append(
                    Mention(
                        video_id=vid, start=start, source="hackernews", community="Hacker News",
                        thread_id=f"hn:{hit.get('story_id') or hit['objectID']}",
                        thread_url=f"https://news.ycombinator.com/item?id={hit['objectID']}",
                        votes=max(votes, 0), snippet=snippet_around(text),
                    )
                )
    return out

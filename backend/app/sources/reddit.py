"""Reddit: find threads about a problem and collect the YouTube links people recommend.

With REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET it uses Reddit's official OAuth API
(client-credentials, read-only). Without keys it falls back to Reddit's public .json pages
with a descriptive User-Agent. That fallback is rate limited and Reddit may block some
networks, so on any refusal it quietly returns nothing. Keep traffic low and cache results;
see Reddit's API terms before any commercial use.
"""

import asyncio
import time

import httpx

from ..config import Settings
from ..extract import count_worked, snippet_around, videos_in_text
from ..models import Mention

_token: dict = {"value": None, "exp": 0.0}


async def _get_token(client: httpx.AsyncClient, s: Settings) -> str | None:
    if _token["value"] and time.time() < _token["exp"] - 60:
        return _token["value"]
    r = await client.post(
        "https://www.reddit.com/api/v1/access_token",
        auth=(s.reddit_client_id, s.reddit_client_secret),
        data={"grant_type": "client_credentials"},
        headers={"User-Agent": s.reddit_user_agent},
    )
    if r.status_code != 200:
        return None
    data = r.json()
    _token["value"] = data.get("access_token")
    _token["exp"] = time.time() + int(data.get("expires_in", 3600))
    return _token["value"]


def _walk(children: list, out: list[dict]) -> None:
    for ch in children:
        if ch.get("kind") != "t1":
            continue
        d = ch["data"]
        out.append(d)
        replies = d.get("replies")
        if isinstance(replies, dict):
            _walk(replies["data"]["children"], out)


async def _thread_mentions(
    client: httpx.AsyncClient, base: str, headers: dict, post: dict, sem: asyncio.Semaphore
) -> list[Mention]:
    pid = post["id"]
    suffix = "" if "oauth" in base else ".json"
    async with sem:
        r = await client.get(
            f"{base}/comments/{pid}{suffix}",
            params={"limit": 150, "depth": 3, "raw_json": 1},
            headers=headers,
        )
    if r.status_code != 200:
        return []
    listing = r.json()
    comments: list[dict] = []
    _walk(listing[1]["data"]["children"], comments)

    bodies = [c.get("body", "") for c in comments]
    worked = count_worked(bodies)
    thread_url = "https://www.reddit.com" + post["permalink"]
    community = "r/" + post.get("subreddit", "reddit")

    mentions: list[Mention] = []
    # The post body itself can contain a link, too
    candidates = [(post.get("selftext", ""), post.get("score", 0), thread_url)]
    for c in comments:
        candidates.append(
            (c.get("body", ""), c.get("score", 0), "https://www.reddit.com" + c.get("permalink", ""))
        )
    for text, score, url in candidates:
        for vid, start in videos_in_text(text):
            mentions.append(
                Mention(
                    video_id=vid,
                    start=start,
                    source="reddit",
                    community=community,
                    thread_id=f"reddit:{pid}",
                    thread_url=url or thread_url,
                    votes=max(int(score or 0), 0),
                    snippet=snippet_around(text),
                    worked_signals=worked,
                )
            )
    return mentions


async def search(query: str, s: Settings, max_threads: int = 8) -> list[Mention]:
    async with httpx.AsyncClient(timeout=20, follow_redirects=True) as client:
        headers = {"User-Agent": s.reddit_user_agent}
        if s.has_reddit:
            token = await _get_token(client, s)
            if not token:
                return []
            headers["Authorization"] = f"bearer {token}"
            base = "https://oauth.reddit.com"
            search_url = f"{base}/search"
        else:
            base = "https://www.reddit.com"
            search_url = f"{base}/search.json"
        try:
            r = await client.get(
                search_url,
                params={"q": query, "sort": "relevance", "limit": max_threads, "type": "link", "raw_json": 1},
                headers=headers,
            )
            if r.status_code != 200:
                return []
            posts = [c["data"] for c in r.json()["data"]["children"]]
        except (httpx.HTTPError, KeyError, ValueError):
            return []
        sem = asyncio.Semaphore(2 if not s.has_reddit else 3)
        results = await asyncio.gather(
            *[_thread_mentions(client, base, headers, p, sem) for p in posts], return_exceptions=True
        )
    out: list[Mention] = []
    for res in results:
        if isinstance(res, list):
            out.extend(res)
    return out

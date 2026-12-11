"""Stack Exchange: search questions, then read their answers for YouTube links."""

import asyncio

import httpx

from ..config import Settings
from ..extract import snippet_around, videos_in_text
from ..models import Mention

API = "https://api.stackexchange.com/2.3"

SITES = {
    "unix": ("Unix and Linux", "unix.stackexchange.com"),
    "askubuntu": ("Ask Ubuntu", "askubuntu.com"),
    "superuser": ("Super User", "superuser.com"),
    "serverfault": ("Server Fault", "serverfault.com"),
    "stackoverflow": ("Stack Overflow", "stackoverflow.com"),
    "softwareengineering": ("Software Engineering", "softwareengineering.stackexchange.com"),
    "security": ("Information Security", "security.stackexchange.com"),
    "datascience": ("Data Science", "datascience.stackexchange.com"),
    "stats": ("Cross Validated", "stats.stackexchange.com"),
    "math": ("Mathematics", "math.stackexchange.com"),
    "electronics": ("Electronics", "electronics.stackexchange.com"),
    "gamedev": ("Game Development", "gamedev.stackexchange.com"),
    "codereview": ("Code Review", "codereview.stackexchange.com"),
}


async def _site(
    client: httpx.AsyncClient, site: str, query: str, s: Settings, per_site: int
) -> list[Mention]:
    base = {"site": site}
    if s.stackexchange_key:
        base["key"] = s.stackexchange_key
    r = await client.get(
        f"{API}/search/advanced",
        params={**base, "q": query, "order": "desc", "sort": "relevance", "pagesize": per_site},
    )
    if r.status_code != 200:
        return []
    ids = [str(q["question_id"]) for q in r.json().get("items", [])]
    if not ids:
        return []
    r = await client.get(
        f"{API}/questions/{';'.join(ids)}/answers",
        params={**base, "order": "desc", "sort": "votes", "pagesize": 50, "filter": "withbody"},
    )
    if r.status_code != 200:
        return []
    label, domain = SITES[site]
    out: list[Mention] = []
    for a in r.json().get("items", []):
        body = a.get("body", "")
        for vid, start in videos_in_text(body):
            out.append(
                Mention(
                    video_id=vid,
                    start=start,
                    source="stackexchange",
                    community=label,
                    thread_id=f"{site}:{a['question_id']}",
                    thread_url=f"https://{domain}/a/{a['answer_id']}",
                    votes=max(int(a.get("score", 0)), 0),
                    snippet=snippet_around(body),
                    accepted=bool(a.get("is_accepted")),
                    worked_signals=1 if a.get("is_accepted") else 0,
                )
            )
    return out


async def search(
    query: str, s: Settings, sites: tuple[str, ...] = ("unix", "askubuntu", "stackoverflow"), per_site: int = 8
) -> list[Mention]:
    async with httpx.AsyncClient(timeout=20) as client:
        results = await asyncio.gather(
            *[_site(client, site, query, s, per_site) for site in sites], return_exceptions=True
        )
    out: list[Mention] = []
    for res in results:
        if isinstance(res, list):
            out.extend(res)
    return out

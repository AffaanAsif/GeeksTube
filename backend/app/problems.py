"""Problems: solved questions from the places developers actually ask them.

Stack Overflow and the Stack Exchange network (accepted answers only), plus closed GitHub issues
that got a real discussion. Nothing is stored; results are cached in memory for an hour.
"""

import asyncio
import html
import re
import time

import httpx

from .config import Settings

API = "https://api.stackexchange.com/2.3"
SITES = {
    "stackoverflow": "Stack Overflow", "superuser": "Super User", "serverfault": "Server Fault", "askubuntu": "Ask Ubuntu",
    "unix": "Unix and Linux", "dba": "Database Administrators", "security": "Information Security",
    "datascience": "Data Science", "softwareengineering": "Software Engineering",
}
DEFAULT_SITES = ("stackoverflow", "superuser", "serverfault", "unix", "dba")
_cache: dict[tuple, tuple[float, list[dict]]] = {}
_TAG = re.compile(r"<(?!/?(?:code|pre)\b)[^>]+>")


def excerpt(body: str, n: int = 420) -> str:
    """Answer HTML -> plain text, keeping code blocks readable and the length short."""
    t = re.sub(r"<pre[^>]*>(.*?)</pre>", lambda m: "\n" + re.sub(r"<[^>]+>", "", m[1]) + "\n", body or "", flags=re.S)
    t = re.sub(r"<[^>]+>", "", t)
    t = html.unescape(t)
    t = re.sub(r"\n{3,}", "\n\n", t).strip()
    return t if len(t) <= n else t[:n].rsplit(" ", 1)[0] + "..."


async def _se(client: httpx.AsyncClient, site: str, q: str, s: Settings, n: int) -> list[dict]:
    base = {"site": site, **({"key": s.stackexchange_key} if s.stackexchange_key else {})}
    r = await client.get(f"{API}/search/advanced", params={**base, "q": q, "accepted": "True", "order": "desc",
                                                          "sort": "relevance", "pagesize": n})
    if r.status_code != 200:
        return []
    qs = [i for i in r.json().get("items", []) if i.get("accepted_answer_id")]
    if not qs:
        return []
    ids = ";".join(str(i["accepted_answer_id"]) for i in qs)
    r = await client.get(f"{API}/answers/{ids}", params={**base, "filter": "withbody", "pagesize": 50})
    bodies = {a["answer_id"]: a for a in r.json().get("items", [])} if r.status_code == 200 else {}
    out = []
    for i in qs:
        a = bodies.get(i["accepted_answer_id"])
        out.append({
            "kind": "qa", "site": SITES.get(site, site), "title": html.unescape(i.get("title", "")), "url": i.get("link", ""),
            "score": int(i.get("score", 0)), "answers": int(i.get("answer_count", 0)), "tags": i.get("tags", [])[:5],
            "answer": excerpt(a["body"]) if a else "", "answer_score": int(a.get("score", 0)) if a else 0,
        })
    return out


async def _github(client: httpx.AsyncClient, q: str, s: Settings, n: int) -> list[dict]:
    headers = {"Accept": "application/vnd.github+json", **({"Authorization": f"Bearer {s.github_token}"} if s.github_token else {})}
    r = await client.get("https://api.github.com/search/issues", headers=headers,
                         params={"q": f"{q} is:issue is:closed comments:>3", "sort": "reactions", "order": "desc", "per_page": n})
    if r.status_code != 200:
        return []
    out = []
    for i in r.json().get("items", []):
        repo = i.get("repository_url", "").replace("https://api.github.com/repos/", "")
        out.append({"kind": "issue", "site": f"GitHub: {repo}", "title": i.get("title", ""), "url": i.get("html_url", ""),
                    "score": int(i.get("reactions", {}).get("total_count", 0)), "answers": int(i.get("comments", 0)),
                    "tags": [l["name"] for l in i.get("labels", [])[:4]], "answer": "", "answer_score": 0})
    return out


async def search(q: str, s: Settings, sites: tuple[str, ...] = DEFAULT_SITES, per_site: int = 5, github: bool = True) -> list[dict]:
    sites = tuple(x for x in sites if x in SITES) or DEFAULT_SITES
    key = (q.lower().strip(), sites, github)
    hit = _cache.get(key)
    if hit and time.time() - hit[0] < 3600:
        return hit[1]
    async with httpx.AsyncClient(timeout=15) as client:
        jobs = [_se(client, x, q, s, per_site) for x in sites] + ([_github(client, q, s, per_site)] if github else [])
        got = await asyncio.gather(*jobs, return_exceptions=True)
    out = [i for g in got if isinstance(g, list) for i in g]
    out.sort(key=lambda i: (i["kind"] != "qa", -(i["score"] + i["answer_score"])))
    if out:
        _cache[key] = (time.time(), out)
        if len(_cache) > 300:
            _cache.pop(next(iter(_cache)))
    return out

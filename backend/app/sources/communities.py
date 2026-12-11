"""Community sources that need no approval: GitHub awesome lists, Discourse forums, Lobsters, Lemmy.

Each one answers the same question as Reddit and Hacker News: which YouTube videos do people
point learners to for this topic? Every function returns Mention objects and quietly returns
nothing on any failure, so one slow or blocked site never breaks a search.
"""

import asyncio
import re

import httpx

from ..config import Settings
from ..extract import snippet_around, strip_html, videos_in_text
from ..models import Mention

UA = {"User-Agent": "geekstube/1.0 (educational project)"}

DISCOURSE_FORUMS = [
    ("forum.freecodecamp.org", "freeCodeCamp forum"),
    ("discuss.python.org", "Python forum"),
    ("discourse.julialang.org", "Julia forum"),
    ("users.rust-lang.org", "Rust forum"),
    ("forum.arduino.cc", "Arduino forum"),
    ("discuss.pytorch.org", "PyTorch forum"),
    ("discuss.huggingface.co", "Hugging Face forum"),
    ("discourse.threejs.org", "three.js forum"),
    ("discuss.ocaml.org", "OCaml forum"),
    ("elixirforum.com", "Elixir forum"),
    ("forum.godotengine.org", "Godot forum"),
    ("forum.djangoproject.com", "Django forum"),
    ("discuss.kubernetes.io", "Kubernetes forum"),
    ("discourse.nixos.org", "NixOS forum"),
    ("discourse.haskell.org", "Haskell forum"),
    ("community.cloudflare.com", "Cloudflare community"),
    ("forum.obsidian.md", "Obsidian forum"),
]
LEMMY_INSTANCE = "https://lemmy.world"
LEMMY_MORE = ("https://programming.dev", "https://lemmy.ml")


def _client(**kw) -> httpx.AsyncClient:
    return httpx.AsyncClient(timeout=kw.pop("timeout", 20), headers=UA, **kw)


# ---------- GitHub awesome lists ----------

async def awesome(query: str, s: Settings, repos: int = 3) -> list[Mention]:
    """Curated 'awesome-<topic>' README files. A video listed there was chosen by people who know the topic."""
    headers = dict(UA)
    if s.github_token:
        headers["Authorization"] = f"Bearer {s.github_token}"
    out: list[Mention] = []
    try:
        async with httpx.AsyncClient(timeout=20, headers=headers) as c:
            r = await c.get(
                "https://api.github.com/search/repositories",
                params={"q": f"awesome {query} in:name,description", "sort": "stars", "per_page": repos},
            )
            if r.status_code != 200:
                return []
            items = r.json().get("items", [])[:repos]

            async def readme(repo: dict) -> list[Mention]:
                name = repo["full_name"]
                rr = await c.get(f"https://api.github.com/repos/{name}/readme",
                                 headers={**headers, "Accept": "application/vnd.github.raw+json"})
                if rr.status_code != 200:
                    return []
                found: list[Mention] = []
                stars = int(repo.get("stargazers_count") or 0)
                for line in rr.text.splitlines():
                    for vid, start in videos_in_text(line):
                        found.append(Mention(
                            video_id=vid, start=start, source="github", community=f"{name} (GitHub list)",
                            thread_id=f"gh:{name}", thread_url=repo.get("html_url") or f"https://github.com/{name}",
                            votes=min(stars // 50, 300), snippet=snippet_around(re.sub(r"[\[\]()*_`>#-]+", " ", line)),
                        ))
                return found

            for batch in await asyncio.gather(*[readme(i) for i in items], return_exceptions=True):
                if isinstance(batch, list):
                    out.extend(batch)
    except (httpx.HTTPError, ValueError, KeyError):
        return []
    return out


# ---------- Discourse forums ----------

async def _discourse_one(host: str, label: str, query: str) -> list[Mention]:
    out: list[Mention] = []
    try:
        async with _client() as c:
            r = await c.get(f"https://{host}/search.json", params={"q": f"{query} youtube"})
            if r.status_code != 200:
                return []
            topics = [t["id"] for t in r.json().get("topics", [])[:6]]

            async def topic(tid: int) -> list[Mention]:
                tr = await c.get(f"https://{host}/t/{tid}.json")
                if tr.status_code != 200:
                    return []
                body = tr.json()
                found = []
                for p in body.get("post_stream", {}).get("posts", []):
                    cooked = p.get("cooked") or ""
                    for vid, start in videos_in_text(cooked):
                        found.append(Mention(
                            video_id=vid, start=start, source="discourse", community=label,
                            thread_id=f"dc:{host}:{tid}", thread_url=f"https://{host}/t/{tid}",
                            votes=int(p.get("score") or 0) // 5 + sum(
                                a.get("count", 0) for a in p.get("actions_summary", []) if a.get("id") == 2),
                            snippet=snippet_around(strip_html(cooked)), worked_signals=0,
                        ))
                return found

            for batch in await asyncio.gather(*[topic(t) for t in topics], return_exceptions=True):
                if isinstance(batch, list):
                    out.extend(batch)
    except (httpx.HTTPError, ValueError, KeyError):
        return []
    return out


async def discourse(query: str, s: Settings) -> list[Mention]:
    got = await asyncio.gather(*[_discourse_one(h, l, query) for h, l in DISCOURSE_FORUMS], return_exceptions=True)
    return [m for b in got if isinstance(b, list) for m in b]


# ---------- Lobsters ----------

async def lobsters(query: str, s: Settings) -> list[Mention]:
    """Lobsters stories that are a YouTube link and match the topic."""
    try:
        async with _client() as c:
            r = await c.get("https://lobste.rs/search.json", params={"q": query, "what": "stories", "order": "relevance"})
        if r.status_code != 200:
            return []
        stories = r.json()
    except (httpx.HTTPError, ValueError):
        return []
    out = []
    for st in stories if isinstance(stories, list) else []:
        for vid, start in videos_in_text(st.get("url") or ""):
            out.append(Mention(
                video_id=vid, start=start, source="lobsters", community="Lobsters",
                thread_id=f"lb:{st.get('short_id')}", thread_url=st.get("comments_url") or st.get("short_id_url") or "",
                votes=max(int(st.get("score") or 0), 0), snippet=snippet_around(st.get("title") or ""),
            ))
    return out


# ---------- Lemmy ----------

async def lemmy(query: str, s: Settings, instance: str | None = None) -> list[Mention]:
    LEMMY_INSTANCE = instance or globals()["LEMMY_INSTANCE"]
    out: list[Mention] = []
    try:
        async with _client() as c:
            posts, comments = await asyncio.gather(
                c.get(f"{LEMMY_INSTANCE}/api/v3/search", params={"q": f"{query} youtube", "type_": "Posts", "sort": "TopAll", "limit": 40}),
                c.get(f"{LEMMY_INSTANCE}/api/v3/search", params={"q": f"{query} youtube", "type_": "Comments", "sort": "TopAll", "limit": 40}),
            )
        for p in (posts.json().get("posts", []) if posts.status_code == 200 else []):
            post, counts = p.get("post", {}), p.get("counts", {})
            for vid, start in videos_in_text(post.get("url") or "") + videos_in_text(post.get("body") or ""):
                out.append(Mention(
                    video_id=vid, start=start, source="lemmy", community=f"Lemmy {p.get('community', {}).get('name', '')}".strip(),
                    thread_id=f"lm:{post.get('id')}", thread_url=post.get("ap_id") or "",
                    votes=max(int(counts.get("score") or 0), 0), snippet=snippet_around(post.get("name") or ""),
                ))
        for cm in (comments.json().get("comments", []) if comments.status_code == 200 else []):
            c0, counts = cm.get("comment", {}), cm.get("counts", {})
            for vid, start in videos_in_text(c0.get("content") or ""):
                out.append(Mention(
                    video_id=vid, start=start, source="lemmy", community=f"Lemmy {cm.get('community', {}).get('name', '')}".strip(),
                    thread_id=f"lm:{cm.get('post', {}).get('id')}", thread_url=c0.get("ap_id") or "",
                    votes=max(int(counts.get("score") or 0), 0), snippet=snippet_around(c0.get("content") or ""),
                ))
    except (httpx.HTTPError, ValueError, KeyError, AttributeError):
        return out
    return out


# ---------- dev.to ----------

async def devto(query: str, s: Settings, articles: int = 6) -> list[Mention]:
    """dev.to posts about the topic that link a YouTube video (learning lists, "resources I used")."""
    out: list[Mention] = []
    tag = re.sub(r"[^a-z0-9]", "", query.lower())
    try:
        async with _client() as c:
            r = await c.get("https://dev.to/api/articles", params={"tag": tag, "per_page": 30, "top": 365})
            rows = r.json() if r.status_code == 200 else []
            for a in [x for x in rows if isinstance(x, dict)][:articles]:
                d = await c.get(f"https://dev.to/api/articles/{a['id']}")
                if d.status_code != 200:
                    continue
                body = d.json().get("body_html") or ""
                for vid, start in videos_in_text(body):
                    out.append(Mention(
                        video_id=vid, start=start, source="devto", community="DEV Community",
                        thread_id=f"dv:{a['id']}", thread_url=a.get("url") or "",
                        votes=max(int(a.get("positive_reactions_count") or 0), 0),
                        snippet=snippet_around(strip_html(body)),
                    ))
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        return out
    return out


async def all_open(query: str, s: Settings) -> list[Mention]:
    """Everything above, in parallel. Never raises."""
    got = await asyncio.gather(awesome(query, s), discourse(query, s), lobsters(query, s), lemmy(query, s),
                               *(lemmy(query, s, i) for i in LEMMY_MORE), devto(query, s),
                               return_exceptions=True)
    return [m for b in got if isinstance(b, list) for m in b]

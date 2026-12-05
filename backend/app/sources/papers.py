"""Research papers from three free sources: arXiv, OpenAlex and Semantic Scholar.

Every paper must really be about the topic: its title or abstract has to mention every topic word.
Results come in pages, so a learner can keep going until the topic is exhausted.
"""

import asyncio
import re
import xml.etree.ElementTree as ET

import httpx

from .. import relevance
from ..config import Settings
from ..models import Resource

ARXIV = "https://export.arxiv.org/api/query"
OPENALEX = "https://api.openalex.org/works"
S2 = "https://api.semanticscholar.org/graph/v1/paper/search"
_NS = {"a": "http://www.w3.org/2005/Atom"}
PAGE = 20  # papers asked from each source per page
SURVEY = re.compile(r"survey|tutorial|review|overview|introduction|primer|guide|handbook|lecture notes|roadmap", re.I)


def _clean(text: str) -> str:
    return re.sub(r"\s+", " ", text or "").strip()


def _phrase(query: str) -> str:
    return relevance.topic_text(query) or query.strip()


def _abstract(inv: dict | None) -> str:
    if not inv:
        return ""
    words: dict[int, str] = {}
    for w, pos in inv.items():
        for p in pos:
            words[p] = w
    return " ".join(words[i] for i in sorted(words))


async def arxiv(query: str, client: httpx.AsyncClient, page: int = 1, sort: str = "relevance") -> list[Resource]:
    ph = _phrase(query).replace('"', "")
    try:
        r = await client.get(
            ARXIV,
            params={
                "search_query": f'ti:"{ph}" OR abs:"{ph}"',
                "start": (page - 1) * PAGE, "max_results": PAGE,
                "sortBy": "submittedDate" if sort == "new" else "relevance", "sortOrder": "descending",
            },
        )
        if r.status_code != 200:
            return []
        root = ET.fromstring(r.text)
    except (httpx.HTTPError, ET.ParseError):
        return []
    out: list[Resource] = []
    for e in root.findall("a:entry", _NS):
        title = _clean(e.findtext("a:title", "", _NS))
        link = _clean(e.findtext("a:id", "", _NS))
        if not title or not link:
            continue
        pdf = next((l.get("href", "") for l in e.findall("a:link", _NS) if l.get("title") == "pdf"), "")
        out.append(
            Resource(
                kind="paper", source="arXiv", title=title, url=link, pdf_url=pdf or None,
                authors=[_clean(a.findtext("a:name", "", _NS)) for a in e.findall("a:author", _NS)][:4],
                year=int((e.findtext("a:published", "", _NS) or "0")[:4] or 0) or None,
                summary=_clean(e.findtext("a:summary", "", _NS))[:360], open_access=True,
            )
        )
    return out


async def openalex(query: str, client: httpx.AsyncClient, s: Settings, page: int = 1, sort: str = "relevance") -> list[Resource]:
    ph = re.sub(r"[,:|]", " ", _phrase(query))
    params: dict[str, str | int] = {"per-page": PAGE, "page": page}
    if sort == "relevance":
        params["search"] = ph
    else:
        params["filter"] = f"title_and_abstract.search:{ph}"
        params["sort"] = "cited_by_count:desc" if sort == "cited" else "publication_date:desc"
    if s.contact_email:
        params["mailto"] = s.contact_email
    try:
        r = await client.get(OPENALEX, params=params)
        if r.status_code != 200:
            return []
        works = r.json().get("results", [])
    except (httpx.HTTPError, ValueError):
        return []
    out: list[Resource] = []
    for w in works:
        title = _clean(w.get("title") or "")
        oa = (w.get("open_access") or {}).get("oa_url")
        url = w.get("doi") or (w.get("primary_location") or {}).get("landing_page_url") or oa
        if not title or not url:
            continue
        out.append(
            Resource(
                kind="paper", source="OpenAlex", title=title, url=url, pdf_url=oa,
                authors=[(a.get("author") or {}).get("display_name", "") for a in (w.get("authorships") or [])[:4]],
                year=w.get("publication_year"), citations=w.get("cited_by_count") or 0,
                summary=_clean(_abstract(w.get("abstract_inverted_index")))[:360],
                open_access=bool((w.get("open_access") or {}).get("is_oa")),
            )
        )
    return out


async def semantic_scholar(query: str, client: httpx.AsyncClient, page: int = 1) -> list[Resource]:
    try:
        r = await client.get(
            S2,
            params={
                "query": _phrase(query), "limit": PAGE, "offset": (page - 1) * PAGE,
                "fields": "title,abstract,year,authors,citationCount,openAccessPdf,url",
            },
        )
        if r.status_code != 200:
            return []
        items = r.json().get("data", [])
    except (httpx.HTTPError, ValueError):
        return []
    out: list[Resource] = []
    for p in items:
        title = _clean(p.get("title") or "")
        if not title or not p.get("url"):
            continue
        pdf = (p.get("openAccessPdf") or {}).get("url")
        out.append(
            Resource(
                kind="paper", source="Semantic Scholar", title=title, url=p["url"], pdf_url=pdf,
                authors=[a.get("name", "") for a in (p.get("authors") or [])[:4]],
                year=p.get("year"), citations=p.get("citationCount") or 0,
                summary=_clean(p.get("abstract") or "")[:360], open_access=bool(pdf),
            )
        )
    return out


def _key(title: str) -> str:
    return re.sub(r"\W+", "", title.lower())[:60]


async def search(
    query: str, s: Settings, page: int = 1, sort: str = "cited", surveys: bool = False,
) -> list[Resource]:
    """One page of papers. sort: cited (most cited first), new (newest first) or relevance.

    surveys=True keeps only surveys, tutorials and reviews, the easiest way into a new field.
    """
    q = f"{_phrase(query)} survey" if surveys else query
    toks = relevance.core_tokens(query)
    headers = {"User-Agent": s.reddit_user_agent}
    async with httpx.AsyncClient(timeout=20, headers=headers, follow_redirects=True) as client:
        a, o, ss = await asyncio.gather(
            arxiv(q, client, page, sort), openalex(q, client, s, page, sort), semantic_scholar(q, client, page)
        )
    seen: set[str] = set()
    merged: list[Resource] = []
    for item in a + o + ss:
        text = f"{item.title} {item.summary}"
        if not relevance.is_relevant(toks, text):
            continue  # the paper does not mention the topic: out of context
        if surveys and not SURVEY.search(item.title):
            continue
        key = _key(item.title)
        if key in seen:
            continue
        seen.add(key)
        merged.append(item)
    if sort == "new":
        merged.sort(key=lambda x: -(x.year or 0))
    elif sort == "cited":
        merged.sort(key=lambda x: (not (x.pdf_url or x.open_access), -(x.citations or 0)))
    else:
        merged.sort(key=lambda x: not (x.pdf_url or x.open_access))
    return merged

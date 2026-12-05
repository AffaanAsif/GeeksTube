"""Internet Archive: a very large free library of lectures and courses (MIT, universities, more).

No key. Videos play in archive.org's own embed player.
"""

import re

import httpx

from .. import platforms

API = "https://archive.org/advancedsearch.php"
_CLOCK = re.compile(r"^(?:(\d+):)?(\d+):(\d+)(?:\.\d+)?$")


def seconds(runtime) -> int:
    """Archive runtimes come as '1:02:03', '42:10', '2523.5' or nothing."""
    if runtime is None:
        return 0
    if isinstance(runtime, list):
        runtime = runtime[0] if runtime else ""
    t = str(runtime).strip()
    m = _CLOCK.match(t)
    if m:
        h, mi, sec = (int(x) if x else 0 for x in m.groups())
        return h * 3600 + mi * 60 + sec
    try:
        return int(float(t))
    except ValueError:
        return 0


def _text(v) -> str:
    if isinstance(v, list):
        v = " ".join(str(x) for x in v)
    return re.sub(r"<[^>]+>", " ", str(v or ""))


def parse(doc: dict) -> dict | None:
    vid = platforms.ia_id(doc.get("identifier", ""))
    title = _text(doc.get("title")).strip()
    if not vid or not title:
        return None
    return {
        "video_id": vid,
        "title": title,
        "channel": _text(doc.get("creator")).strip()[:120] or "Internet Archive",
        "thumbnail": f"https://archive.org/services/img/{doc['identifier']}",
        "published": doc.get("publicdate"),
        "duration": seconds(doc.get("runtime")),
        "description": _text(doc.get("description"))[:600],
    }


async def search(query: str, page: int = 1, rows: int = 100) -> tuple[list[dict], int]:
    q = query.replace('"', " ").strip()
    params = {
        "q": f'(title:("{q}") OR subject:("{q}")) AND mediatype:movies AND (subject:(lecture OR course OR tutorial OR education OR lectures))',
        "fl[]": ["identifier", "title", "creator", "description", "publicdate", "runtime"],
        "rows": rows, "page": page, "output": "json", "sort[]": "downloads desc",
    }
    try:
        async with httpx.AsyncClient(timeout=25) as c:
            r = await c.get(API, params=params)
        if r.status_code != 200:
            return [], 0
        resp = r.json().get("response", {})
    except (httpx.HTTPError, ValueError):
        return [], 0
    vids = [v for v in (parse(d) for d in resp.get("docs", [])) if v]
    return vids, int(resp.get("numFound") or 0)

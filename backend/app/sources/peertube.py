"""PeerTube: thousands of independent video sites, searched together through Sepia Search.

Free, no key. Videos stay on their own server and play in that server's own embed player.
PeerTube category numbers: 12 How To, 13 Education, 15 Science and Technology.
"""

import httpx

from .. import platforms

SEPIA = "https://sepiasearch.org/api/v1/search/videos"
CATEGORIES = (13, 12, 15)


def parse(item: dict) -> dict | None:
    if item.get("isLive"):
        return None
    host = (item.get("channel") or {}).get("host") or (item.get("account") or {}).get("host") or ""
    vid = platforms.pt_id(host, item.get("uuid") or "")
    if not vid or not item.get("name"):
        return None
    thumb = item.get("thumbnailUrl") or ""
    if not thumb.startswith("https://"):
        thumb = f"https://{host}{item.get('thumbnailPath', '')}" if item.get("thumbnailPath") else ""
    return {
        "video_id": vid,
        "title": item["name"],
        "channel": (item.get("channel") or {}).get("displayName") or (item.get("account") or {}).get("displayName") or host,
        "thumbnail": thumb,
        "published": item.get("publishedAt"),
        "duration": int(item.get("duration") or 0),
        "description": item.get("description") or "",
    }


async def search(query: str, start: int = 0, count: int = 50, category: int | None = None,
                 min_seconds: int = 240) -> tuple[list[dict], int]:
    """Returns (videos, total_matches)."""
    params: dict = {"search": query, "start": start, "count": count, "sort": "-match",
                    "durationMin": min_seconds, "nsfw": "false"}
    if category:
        params["categoryOneOf"] = category
    try:
        async with httpx.AsyncClient(timeout=20) as c:
            r = await c.get(SEPIA, params=params)
        if r.status_code != 200:
            return [], 0
        body = r.json()
    except (httpx.HTTPError, ValueError):
        return [], 0
    vids = [v for v in (parse(i) for i in body.get("data", [])) if v]
    return vids, int(body.get("total") or 0)

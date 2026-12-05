"""YouTube channels as a bulk source.

Search costs 100 quota units per call. Listing a channel's uploads costs 1 unit per 50 videos
(playlistItems) and their details another 1 unit per 50 (videos). That is roughly 100 times
cheaper, so we crawl education channels and playlists instead of searching.
"""

import httpx

from ..config import Settings
from . import youtube

API = youtube.API


async def uploads_playlist(handle: str, s: Settings) -> str | None:
    """'@mitocw', 'UC...' or a channel id -> the id of its 'uploads' playlist (1 quota unit)."""
    h = handle.strip()
    if h.startswith("UC") and len(h) == 24:
        return "UU" + h[2:]  # the uploads playlist id is the channel id with UC replaced by UU
    params = {"part": "contentDetails", "key": s.youtube_api_key}
    if h.startswith("@"):
        params["forHandle"] = h
    else:
        params["forUsername"] = h
    async with youtube._client(timeout=20) as c:
        r = await c.get(f"{API}/channels", params=params)
    if r.status_code != 200:
        return None
    items = r.json().get("items") or []
    if not items:
        return None
    return items[0].get("contentDetails", {}).get("relatedPlaylists", {}).get("uploads")


async def page(playlist_id: str, s: Settings, token: str | None = None) -> tuple[list[dict], str | None]:
    """One page (up to 50 videos) of a playlist with full details. Returns (videos, next_token)."""
    params = {"part": "contentDetails", "playlistId": playlist_id, "maxResults": 50, "key": s.youtube_api_key}
    if token:
        params["pageToken"] = token
    async with youtube._client(timeout=20) as c:
        r = await c.get(f"{API}/playlistItems", params=params)
    if r.status_code != 200:
        raise httpx.HTTPStatusError(f"playlistItems {r.status_code}", request=r.request, response=r)
    body = r.json()
    ids = [i["contentDetails"]["videoId"] for i in body.get("items", []) if i.get("contentDetails", {}).get("videoId")]
    info = await youtube._api_details(ids, s) if ids else {}
    return list(info.values()), body.get("nextPageToken")

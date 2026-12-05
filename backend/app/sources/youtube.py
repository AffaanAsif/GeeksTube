"""YouTube: video details through the official Data API, transcripts through a helper library.

Videos are only ever shown with YouTube's own embedded player.
"""

import asyncio
import re

import httpx

from ..config import Settings

API = "https://www.googleapis.com/youtube/v3"
DUR_RE = re.compile(r"PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?")


def parse_duration(iso: str) -> int:
    m = DUR_RE.match(iso or "")
    if not m:
        return 0
    h, mi, sec = (int(g) if g else 0 for g in m.groups())
    return h * 3600 + mi * 60 + sec


def _video(item: dict) -> dict:
    sn = item["snippet"]
    thumbs = sn.get("thumbnails", {})
    thumb = (thumbs.get("medium") or thumbs.get("high") or thumbs.get("default") or {}).get("url", "")
    return {
        "video_id": item["id"],
        "title": sn.get("title", ""),
        "channel": sn.get("channelTitle", ""),
        "thumbnail": thumb or f"https://i.ytimg.com/vi/{item['id']}/mqdefault.jpg",
        "published": sn.get("publishedAt"),
        "duration": parse_duration(item.get("contentDetails", {}).get("duration", "")),
        "description": sn.get("description", "")[:1200],
        "views": int(item.get("statistics", {}).get("viewCount") or 0),
        "likes": int(item.get("statistics", {}).get("likeCount") or 0),
    }


def _client(**kw) -> httpx.AsyncClient:
    return httpx.AsyncClient(**kw)


async def oembed(ids: list[str]) -> dict[str, dict]:
    """Keyless lookup of title, channel and thumbnail through YouTube's public oEmbed endpoint.

    Videos that cannot be embedded (private, removed, embedding off) answer 401 or 404 and
    are left out. oEmbed has no duration, so that field is 0 until a transcript fills it in.
    """
    out: dict[str, dict] = {}
    sem = asyncio.Semaphore(6)

    async def one(client: httpx.AsyncClient, vid: str) -> None:
        async with sem:
            try:
                r = await client.get(
                    "https://www.youtube.com/oembed",
                    params={"url": f"https://www.youtube.com/watch?v={vid}", "format": "json"},
                )
            except httpx.HTTPError:
                return
        if r.status_code != 200:
            return
        d = r.json()
        out[vid] = {
            "video_id": vid,
            "title": d.get("title", ""),
            "channel": d.get("author_name", ""),
            "thumbnail": f"https://i.ytimg.com/vi/{vid}/mqdefault.jpg",
            "published": None,
            "duration": 0,
            "description": "",
        }

    async with _client(timeout=15) as client:
        await asyncio.gather(*[one(client, v) for v in ids])
    return out


async def details(ids: list[str], s: Settings) -> dict[str, dict]:
    """Title, channel, thumbnail, duration for videos. Uses the Data API when a key is set,
    and falls back to oEmbed for anything it could not return (or for everything, with no key)."""
    if not ids:
        return {}
    out = await _api_details(ids, s) if s.has_youtube else {}
    missing = [i for i in ids if i not in out]
    if missing:
        out.update(await oembed(missing))
    return out


async def _api_details(ids: list[str], s: Settings) -> dict[str, dict]:
    out: dict[str, dict] = {}
    async with _client(timeout=20) as client:
        for i in range(0, len(ids), 50):
            chunk = ids[i : i + 50]
            r = await client.get(
                f"{API}/videos",
                params={
                    "part": "snippet,contentDetails,status,statistics",
                    "id": ",".join(chunk),
                    "key": s.youtube_api_key,
                },
            )
            if r.status_code != 200:
                continue
            for item in r.json().get("items", []):
                if not item.get("status", {}).get("embeddable", True):
                    continue
                out[item["id"]] = _video(item)
    return out


async def search_ids(query: str, s: Settings, limit: int = 8, short: bool = False) -> list[str]:
    """Plain YouTube search, used as a fallback when threads give too few videos."""
    if not s.has_youtube:
        return []
    async with httpx.AsyncClient(timeout=20) as client:
        r = await client.get(
            f"{API}/search",
            params={
                "part": "id",
                "q": query,
                "type": "video",
                "videoEmbeddable": "true",
                "maxResults": limit,
                "key": s.youtube_api_key,
                **({"videoDuration": "short"} if short else {}),
            },
        )
    if r.status_code != 200:
        return []
    return [i["id"]["videoId"] for i in r.json().get("items", []) if i.get("id", {}).get("videoId")]


def _fetch_transcript(video_id: str) -> list[dict]:
    from youtube_transcript_api import YouTubeTranscriptApi

    try:
        return YouTubeTranscriptApi.get_transcript(video_id, languages=["en", "en-US", "en-GB"])
    except Exception:
        return []


async def transcript(video_id: str) -> list[dict]:
    """Lines as {text,start,duration}. Empty list when captions are unavailable."""
    return await asyncio.to_thread(_fetch_transcript, video_id)

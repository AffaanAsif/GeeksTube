"""Collector for recommended courses: YouTube playlists that people point learners to.

Run it on your own computer, then commit the file it writes:

    python -m app.course_collect --topics 5          # quick try
    python -m app.course_collect --export            # every topic, then write data/courses.seed.jsonl.gz

Where it looks (all free):
  * the free-programming-books course lists on GitHub (curated by hundreds of contributors)
  * Hacker News comments and stories that link a YouTube playlist, topic by topic

A course is kept only when it has at least 3 lectures and 40 minutes of embeddable (playable here) video.
Lectures YouTube does not allow to be embedded are left out, so everything on a course page plays in our player.
Cost: about 2 quota units per 50 lectures, so a few hundred courses fit in one day's free quota.
"""

import argparse
import asyncio
import html
import json
import re
from urllib.parse import parse_qs, urlparse

import httpx

from . import courselib, relevance
from .config import Settings, get_settings
from .extract import HREF_RE, URL_RE
from .ingest import seeds
from .sources import youtube

API = youtube.API
ALGOLIA = "https://hn.algolia.com/api/v1/search"
LIST_FILES = [
    ("free-programming-books", "https://raw.githubusercontent.com/EbookFoundation/free-programming-books/main/courses/free-courses-en.md"),
]
PLAYLIST_RE = re.compile(r"^PL[A-Za-z0-9_-]{10,40}$")
MIN_LECTURES = 3
MIN_SECONDS = 40 * 60
MAX_LECTURES = 300
UA = {"User-Agent": "geekstube/1.0 (educational project)"}


def playlist_id(url: str) -> str | None:
    """The playlist id inside a YouTube link, or None. Mixes, 'watch later' and liked lists are ignored."""
    try:
        u = urlparse(html.unescape(url).rstrip(".,;)"))
    except ValueError:
        return None
    host = (u.hostname or "").lower().removeprefix("www.").removeprefix("m.")
    if host not in ("youtube.com", "youtu.be", "youtube-nocookie.com"):
        return None
    lid = (parse_qs(u.query).get("list") or [None])[0]
    return lid if lid and PLAYLIST_RE.match(lid) else None


def playlists_in_text(text: str) -> list[str]:
    out: list[str] = []
    for url in HREF_RE.findall(text or "") + URL_RE.findall(text or ""):
        pid = playlist_id(url)
        if pid and pid not in out:
            out.append(pid)
    return out


# ---------- finding recommendations ----------

def parse_list_file(markdown: str) -> list[tuple[str, str]]:
    """(topic heading, playlist id) pairs from a markdown list such as free-programming-books."""
    topic = ""
    out: list[tuple[str, str]] = []
    for line in markdown.splitlines():
        m = re.match(r"^#{2,4}\s+(.*)", line)
        if m:
            topic = re.sub(r"[\[\]*_`]|\(.*?\)", "", m.group(1)).strip()
            continue
        for pid in playlists_in_text(line):
            out.append((topic, pid))
    return out


async def _from_lists(client: httpx.AsyncClient) -> dict[str, dict]:
    found: dict[str, dict] = {}
    for label, url in LIST_FILES:
        try:
            r = await client.get(url)
        except httpx.HTTPError:
            continue
        if r.status_code != 200:
            continue
        for topic, pid in parse_list_file(r.text):
            d = found.setdefault(pid, {"topics": set(), "threads": set(), "upvotes": 0, "evidence": []})
            d["topics"].add(topic)
            if label not in d["threads"]:
                d["threads"].add(label)
                d["evidence"].append({"source": label, "url": url.replace("raw.githubusercontent.com", "github.com").replace("/main/", "/blob/main/"),
                                      "votes": 0})
    return found


async def _hn(client: httpx.AsyncClient, topic: str, sem: asyncio.Semaphore) -> dict[str, dict]:
    """Hacker News threads (comments and stories) that link a YouTube playlist for this topic."""
    found: dict[str, dict] = {}
    async with sem:
        for tag in ("comment", "story"):
            try:
                r = await client.get(ALGOLIA, params={"query": f"youtube.com/playlist {topic}", "tags": tag, "hitsPerPage": 50})
            except httpx.HTTPError:
                continue
            if r.status_code != 200:
                continue
            for hit in r.json().get("hits", []):
                text = (hit.get("comment_text") or "") + " " + (hit.get("url") or "")
                thread = f"hn:{hit.get('story_id') or hit.get('objectID')}"
                votes = max(int(hit.get("points") or 0), 0)
                for pid in playlists_in_text(text):
                    d = found.setdefault(pid, {"topics": set(), "threads": set(), "upvotes": 0, "evidence": []})
                    d["topics"].add(topic)
                    if thread not in d["threads"]:
                        d["threads"].add(thread)
                        d["upvotes"] += votes
                        d["evidence"].append({"source": "Hacker News", "votes": votes,
                                              "url": f"https://news.ycombinator.com/item?id={hit.get('story_id') or hit['objectID']}"})
    return found


def _merge(into: dict[str, dict], more: dict[str, dict]) -> None:
    for pid, d in more.items():
        t = into.setdefault(pid, {"topics": set(), "threads": set(), "upvotes": 0, "evidence": []})
        t["topics"] |= d["topics"]
        new = d["threads"] - t["threads"]
        if new:
            t["threads"] |= new
            t["upvotes"] += d["upvotes"]
            t["evidence"] += [e for e in d["evidence"]]


# ---------- looking the playlists up on YouTube ----------

async def _meta(client: httpx.AsyncClient, ids: list[str], s: Settings) -> dict[str, dict]:
    """Title, channel, description and thumbnail of up to 50 playlists per call (1 quota unit each call)."""
    out: dict[str, dict] = {}
    for i in range(0, len(ids), 50):
        r = await client.get(f"{API}/playlists", params={"part": "snippet", "id": ",".join(ids[i:i + 50]), "maxResults": 50, "key": s.youtube_api_key})
        if r.status_code != 200:
            continue
        for it in r.json().get("items", []):
            sn = it["snippet"]
            th = sn.get("thumbnails", {})
            out[it["id"]] = {"title": sn.get("title", ""), "channel": sn.get("channelTitle", ""),
                             "description": sn.get("description", ""),
                             "thumbnail": (th.get("medium") or th.get("high") or th.get("default") or {}).get("url", "")}
    return out


async def _lectures(client: httpx.AsyncClient, pid: str, s: Settings) -> list[dict]:
    """The playlist's playable lectures, in the playlist's own order."""
    ids: list[str] = []
    token = None
    while len(ids) < MAX_LECTURES:
        params = {"part": "contentDetails", "playlistId": pid, "maxResults": 50, "key": s.youtube_api_key}
        if token:
            params["pageToken"] = token
        r = await client.get(f"{API}/playlistItems", params=params)
        if r.status_code != 200:
            break
        body = r.json()
        ids += [i["contentDetails"]["videoId"] for i in body.get("items", []) if i.get("contentDetails", {}).get("videoId")]
        token = body.get("nextPageToken")
        if not token:
            break
    ids = list(dict.fromkeys(ids))[:MAX_LECTURES]
    info = await youtube._api_details(ids, s) if ids else {}  # only embeddable videos come back
    return [info[v] for v in ids if v in info]


async def collect(s: Settings, topics: list[str], concurrency: int = 4, log=print) -> dict:
    if not s.has_youtube:
        raise SystemExit("This needs YOUTUBE_API_KEY in backend/.env (it only costs a few quota units per course).")
    found: dict[str, dict] = {}
    sem = asyncio.Semaphore(concurrency)
    async with httpx.AsyncClient(timeout=30, headers=UA) as client:
        _merge(found, await _from_lists(client))
        log(f"  course lists: {len(found)} playlists")
        parts = await asyncio.gather(*(_hn(client, t, sem) for t in topics))
        for p in parts:
            _merge(found, p)
        log(f"  with Hacker News: {len(found)} playlists to check")

        stats = {"playlists_found": len(found), "saved": 0, "too_small": 0, "not_found": 0}
        ids = list(found)
        meta: dict[str, dict] = {}
        for i in range(0, len(ids), 50):
            meta.update(await _meta(client, ids[i:i + 50], s))
        for n, pid in enumerate(ids, 1):
            m = meta.get(pid)
            if not m:
                stats["not_found"] += 1
                continue
            lectures = await _lectures(client, pid, s)
            if len(lectures) < MIN_LECTURES or sum(int(v["duration"] or 0) for v in lectures) < MIN_SECONDS:
                stats["too_small"] += 1
                continue
            d = found[pid]
            courselib.save({
                "course_id": pid, "title": m["title"], "channel": m["channel"], "description": m["description"],
                "thumbnail": m["thumbnail"] or lectures[0]["thumbnail"], "topics": ", ".join(sorted(t for t in d["topics"] if t)),
                "level": relevance.classify_level(m["title"], m["channel"], 0),
                "threads": len(d["threads"]), "upvotes": d["upvotes"], "evidence": d["evidence"][:4],
            }, lectures)
            stats["saved"] += 1
            if n % 25 == 0:
                log(f"  checked {n}/{len(ids)} playlists, {stats['saved']} saved")
    return stats


def main() -> None:
    p = argparse.ArgumentParser(description="Collect the YouTube course playlists people recommend.")
    p.add_argument("--topics", type=int, default=0, help="only the first N topics from seeds.json (0 = all)")
    p.add_argument("--topic", action="append", default=[], help="a topic of your own; repeat for more")
    p.add_argument("--export", action="store_true", help="write data/courses.seed.jsonl.gz when done (this is what ships)")
    a = p.parse_args()
    s = get_settings()
    topics = a.topic or seeds()["topics"]
    if a.topics:
        topics = topics[:a.topics]
    print(f"Looking for recommended courses ({len(topics)} topics)...")
    stats = asyncio.run(collect(s, topics))
    print(json.dumps(stats, indent=2))
    print(f"courses in the database now: {courselib.count()}")
    if a.export:
        print(json.dumps(courselib.export()))
        print("commit data/courses.seed.jsonl.gz so the website ships these courses.")


if __name__ == "__main__":
    main()

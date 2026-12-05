"""The HackerTube-style feed: YouTube videos Hacker News keeps recommending, with categories."""

import asyncio
import math
import random
import re
import time

from . import db, fixtures, ranking, relevance
from .config import Settings
from .models import Segment, VideoResult
from .sources import hackernews, youtube

REFRESH_AFTER = 6 * 3600  # seconds before the feed is rebuilt in the background
FEED_SIZE = 10000  # videos kept in the feed
QUICK_SIZE = 48  # videos fetched synchronously the very first time, so the page is not empty
FULL_ENOUGH = 300  # below this many videos a full crawl is still worth running
CHUNK = 60  # videos looked up per batch, and saved after each batch
SHUFFLE = 4.0  # how much random variety is mixed into the ranking on every page load
AUTO_REFRESH = True  # tests switch this off

CATEGORIES: dict[str, list[str]] = {
    "AI and ML": ["ai", "gpt", "llm", "neural", "machine learning", "deep learning", "transformer", "diffusion", "karpathy", "agents", "chatgpt", "openai"],
    "Programming": ["programming", "code", "coding", "compiler", "language", "software", "algorithm", "developer", "engineering", "debugging", "architecture"],
    "C and C++": ["c++", "cpp", "c#", "c programming", "pointers", "stl", "cppcon"],
    "Python": ["python", "django", "flask", "pandas", "numpy"],
    "Web development": ["javascript", "typescript", "react", "css", "html", "browser", "frontend", "node", "nextjs", "web"],
    "Rust and Go": ["rust", "golang", "zig"],
    "Security": ["security", "hack", "hacking", "hacker", "exploit", "vulnerab", "crypto", "encryption", "malware", "reverse engineering", "cve", "ctf", "privacy", "pentest"],
    "Linux and systems": ["linux", "kernel", "unix", "bash", "shell", "operating system", "docker", "kubernetes", "filesystem", "network", "devops", "database", "sql", "ssh"],
    "Science and math": ["physics", "math", "mathematics", "quantum", "biology", "chemistry", "space", "universe", "science", "theorem", "proof"],
    "Hardware": ["hardware", "chip", "cpu", "gpu", "fpga", "circuit", "electronics", "semiconductor", "raspberry", "arduino", "embedded"],
    "Games and graphics": ["game", "games", "graphics", "shader", "rendering", "unity", "unreal", "opengl", "vulkan"],
    "Business and startups": ["startup", "founder", "business", "company", "career", "hiring", "management", "product", "economy"],
    "Talks and interviews": ["talk", "keynote", "interview", "conference", "lecture", "podcast", "conversation", "panel"],
}

DURATION = {  # bucket -> (min seconds, max seconds)
    "short": (0, 600),
    "medium": (600, 1800),
    "long": (1800, 3600),
    "xlong": (3600, 10**9),
}

_WORD = re.compile(r"[a-z0-9+#]+")
STOP = {
    "a", "an", "the", "how", "to", "do", "i", "in", "of", "for", "and", "with", "on", "is", "what",
    "why", "can", "my", "me", "learn", "using", "use", "about", "tutorial", "video", "videos",
}
SYNONYMS = {
    "hacking": ["hack", "hacker", "security", "exploit", "pentest", "ctf", "vulnerability"],
    "hacker": ["hack", "hacking", "security", "exploit"],
    "cpp": ["c++"],
    "c++": ["cpp"],
    "js": ["javascript"],
    "py": ["python"],
    "ml": ["machine learning"],
    "k8s": ["kubernetes"],
    "os": ["operating system", "kernel"],
}


def _words(text: str) -> list[str]:
    return _WORD.findall(text.lower())


def _stem(w: str) -> str:
    for suf in ("ing", "ers", "er", "ed", "es", "s"):
        if len(w) > len(suf) + 3 and w.endswith(suf):
            return w[: -len(suf)]
    return w


def _hit(token: str, words: set[str], text: str) -> bool:
    if token in words:
        return True
    if " " in token:
        return token in text
    if len(token) >= 4:
        stem = _stem(token)
        return any(w.startswith(stem) for w in words)
    return False


def categorize(title: str, channel: str = "") -> list[str]:
    text = f" {title} {channel} ".lower()
    words = set(_words(text))
    hits = []
    for name, keys in CATEGORIES.items():
        n = 0
        for w in keys:
            if " " in w:
                n += w in text
            elif w in words or (len(w) > 4 and any(x.startswith(w) for x in words)):
                n += 1
        if n:
            hits.append((n, name))
    hits.sort(reverse=True)
    return [h[1] for h in hits[:2]] or ["Other"]


def in_duration(seconds: int, bucket: str | None) -> bool:
    if not bucket or bucket not in DURATION:
        return True
    lo, hi = DURATION[bucket]
    return seconds > 0 and lo <= seconds < hi


def search_local(query: str, limit: int = 40) -> list[tuple[dict, float]]:
    """Find feed videos whose title or channel is really about the topic of a search.

    Strict on purpose: every topic word (or a known synonym) must appear in the title or channel,
    so "C++" never returns a video that only says "c" or "code". Returns (video, relevance 0..1).
    """
    tokens = relevance.core_tokens(query)
    if not tokens:
        return []
    videos, _ = db.load_feed()
    out: list[tuple[dict, float]] = []
    for v in videos:
        title = v.get("title", "")
        if not relevance.is_relevant(tokens, f"{title} {v.get('channel', '')}"):
            continue
        in_title = sum(relevance.hit(t, title) for t in tokens) / len(tokens)
        out.append((v, round(0.6 + 0.4 * in_title, 3)))
    out.sort(key=lambda x: (x[1], x[0].get("score", 0)), reverse=True)
    return out[:limit]


def _to_item(vid: str, a: dict, d: dict) -> dict:
    start = a["near"] or 0
    dur = d["duration"]
    end = dur if dur and dur > start else 0
    item = VideoResult(
        video_id=vid, title=d["title"], channel=d["channel"], duration=dur,
        thumbnail=d["thumbnail"], published=d["published"],
        segment=Segment(start=start, end=end, from_transcript=False),
        threads=a["threads"], upvotes=a["upvotes"], worked=0, sources=a["sources"],
        evidence=a["evidence"],
        score=round(2 * math.log1p(a["threads"]) + math.log1p(a["upvotes"]), 3),
    ).model_dump()
    item["categories"] = categorize(d["title"], d["channel"])
    return item


async def refresh(s: Settings, limit: int | None = None) -> int:
    """Crawl Hacker News and store the feed. Videos are saved batch by batch, so the page
    fills up while a long crawl is still running. Returns how many videos were stored."""
    from datetime import datetime, timezone

    quick = limit is not None
    since = datetime.now(timezone.utc).year - 2 if quick else 2013
    mentions = await hackernews.video_feed(
        s, since_year=since, pages=2 if quick else 3, quarterly=not quick
    )
    agg = ranking.aggregate(mentions)
    cap = limit or FEED_SIZE
    ranked = sorted(agg, key=lambda v: (agg[v]["threads"], agg[v]["upvotes"]), reverse=True)[: cap + cap // 4]

    known = {v["video_id"]: v for v in db.load_feed()[0]}
    stored = 0
    for i in range(0, len(ranked), CHUNK):
        chunk = ranked[i : i + CHUNK]
        fresh_ids = [v for v in chunk if v not in known]
        info = await youtube.details(fresh_ids, s) if fresh_ids else {}
        batch = []
        for vid in chunk:
            a = agg[vid]
            if vid in known:  # already looked up: only refresh the numbers
                d = {k: known[vid][k] for k in ("title", "channel", "duration", "thumbnail", "published")}
            elif vid in info:
                d = info[vid]
            else:
                continue
            batch.append(_to_item(vid, a, d))
        if batch:
            db.save_feed(batch)
            stored += len(batch)
        if stored >= cap:
            break
    if not quick and stored:
        db.save_feed([], prune_days=45)
    return stored


_refreshing = False
_last_try = 0.0


async def _bg_refresh(s: Settings) -> None:
    global _refreshing, _last_try
    if _refreshing:
        return
    _refreshing, _last_try = True, time.time()
    try:
        await refresh(s)
    except Exception:
        pass
    finally:
        _refreshing = False


def _maybe_refresh_in_background(s: Settings, count: int, updated: float) -> None:
    now = time.time()
    due = now - updated > REFRESH_AFTER or count < FULL_ENOUGH
    if AUTO_REFRESH and due and not _refreshing and now - _last_try > 900:
        asyncio.create_task(_bg_refresh(s))


def _demo_pool() -> list[dict]:
    pool = []
    for v, _ in fixtures.DEMO_VIDEOS:
        item = v.model_dump()
        item["categories"] = categorize(v.title, v.channel)
        pool.append(item)
    return pool


def _order(videos: list[dict], seed: int) -> list[dict]:
    """Best videos first, with a seeded dash of randomness: the same seed gives the same order
    (so paging is stable) and a new seed gives a fresh mix."""
    rng = random.Random(seed)
    keyed = [(v.get("score", 0) + rng.uniform(0, SHUFFLE), v) for v in sorted(videos, key=lambda v: v["video_id"])]
    keyed.sort(key=lambda x: x[0], reverse=True)
    return [v for _, v in keyed]


async def get_feed(
    s: Settings, cat: str | None, dur: str | None, limit: int = 24, offset: int = 0, seed: int | None = None
) -> dict:
    note = None
    if s.demo_mode:
        videos, updated, demo = _demo_pool(), time.time(), True
    else:
        demo = False
        videos, updated = db.load_feed()
        if not videos:
            try:
                await asyncio.wait_for(refresh(s, limit=QUICK_SIZE), timeout=50)
            except Exception:
                pass
            videos, updated = db.load_feed()
        if videos:
            _maybe_refresh_in_background(s, len(videos), updated)
        else:
            videos, updated, demo = _demo_pool(), time.time(), True
            note = (
                "Could not reach Hacker News, so these are sample videos. Check your internet "
                "connection and restart the backend."
            )
            if AUTO_REFRESH:
                _maybe_refresh_in_background(s, 0, 0)

    counts: dict[str, int] = {}
    for v in videos:
        for c in v.get("categories", []):
            counts[c] = counts.get(c, 0) + 1
    categories = [{"name": k, "count": n} for k, n in sorted(counts.items(), key=lambda x: -x[1])]

    shown = [
        v for v in videos
        if (not cat or cat in v.get("categories", [])) and in_duration(v.get("duration", 0), dur)
    ]
    if seed is None:
        seed = random.randrange(1 << 30)
    shown = _order(shown, seed)
    page = shown[offset : offset + limit]
    nxt = offset + limit if offset + limit < len(shown) else None
    return {
        "videos": page,
        "categories": categories,
        "updated_at": updated,
        "demo": demo,
        "note": note,
        "total": len(shown),
        "next_offset": nxt,
        "seed": seed,
    }

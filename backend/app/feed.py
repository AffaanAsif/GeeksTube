"""The HackerTube-style feed: YouTube videos Hacker News keeps recommending, with categories."""

import asyncio
import math
import os
import random
import re
import time

from . import db, fixtures, ranking, relevance
from .config import Settings, get_settings
from .models import Segment, VideoResult
from .sources import hackernews, youtube

REFRESH_AFTER = 6 * 3600  # seconds before the feed is rebuilt in the background
FEED_SIZE = 15000  # videos kept in the feed
CATALOG_IN_FEED = 15000  # best catalog videos mixed into the feed; the rest of the catalog stays searchable
POOL_TTL = 600  # seconds the prepared feed is reused before it is rebuilt
QUICK_SIZE = 48  # videos fetched synchronously the very first time, so the page is not empty
FULL_ENOUGH = 300  # below this many videos a full crawl is still worth running
CHUNK = 60  # videos looked up per batch, and saved after each batch
SHUFFLE = 4.0  # how much random variety is mixed into the ranking on every page load
# The curated video pack is the feed now. A background crawl of Hacker News would only burn the small
# free server's CPU and keep rebuilding the feed while people browse, so it is off unless FEED_REFRESH=1.
AUTO_REFRESH = os.getenv("FEED_REFRESH", "0") == "1"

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
    "Design and media": ["design", "animation", "graphic", "typography", "ux", "film", "music", "photography", "creative coding"],
    "Computing history": ["history of", "retro", "vintage", "pioneer", "demoscene", "documentary", "legacy", "mainframe"],
    "Engineering and making": ["mechanical", "3d printing", "cnc", "maker", "diy", "woodworking", "aerospace", "aviation", "civil", "manufacturing", "robotics", "electric vehicle"],
    "Talks and interviews": ["talk", "keynote", "interview", "conference", "lecture", "podcast", "conversation", "panel"],
}


# Second level: each top category has a few sub-topics, so the Categories page can show counts like
# "Python, Ruby and scripting 120". A video gets the best-matching sub-topic of each of its categories.
SUBS: dict[str, dict[str, list[str]]] = {
    "AI and ML": {
        "Machine learning and deep learning": ["machine learning", "deep learning", "neural", "training", "pytorch", "tensorflow"],
        "LLMs and generative AI": ["llm", "gpt", "chatgpt", "openai", "transformer", "diffusion", "agents", "claude", "gemini"],
        "Robotics and vision": ["robot", "vision", "autonomous", "self-driving", "speech", "nlp"],
        "Data science and statistics": ["data", "statistics", "pandas", "analysis", "visualization"],
    },
    "Programming": {
        "Software architecture and design": ["architecture", "design pattern", "microservice", "system design", "clean code"],
        "Algorithms and data structures": ["algorithm", "data structure", "sorting", "graph", "dynamic programming", "leetcode"],
        "Compilers and language design": ["compiler", "interpreter", "parser", "language design", "type system", "lisp", "functional"],
        "Testing and debugging": ["testing", "debugging", "debugger", "profiling", "tdd"],
        "Careers and open source": ["career", "open source", "interview", "hiring", "developer"],
    },
    "C and C++": {
        "Modern C++": ["c++", "cpp", "stl", "template", "cppcon", "c++20", "c++17"],
        "C and pointers": ["c programming", "pointers", "malloc", "memory", "c language"],
    },
    "Python": {
        "Python basics": ["python", "beginner", "tutorial"],
        "Python web and data": ["django", "flask", "pandas", "numpy", "fastapi"],
    },
    "Web development": {
        "JavaScript and TypeScript": ["javascript", "typescript", "node", "js"],
        "React and front end": ["react", "nextjs", "css", "html", "frontend", "svelte", "vue"],
        "Browsers and the web": ["browser", "web", "http", "chrome", "firefox"],
    },
    "Rust and Go": {
        "Rust": ["rust", "cargo"],
        "Go and Zig": ["golang", "zig", "go "],
    },
    "Security": {
        "Hacking and exploits": ["hack", "hacking", "exploit", "ctf", "pentest", "vulnerab", "cve"],
        "Cryptography": ["crypto", "encryption", "cipher", "tls"],
        "Reverse engineering and malware": ["reverse engineering", "malware", "binary", "disassembl"],
        "Privacy and surveillance": ["privacy", "surveillance", "tracking", "tor"],
    },
    "Linux and systems": {
        "Linux and open source": ["linux", "kernel", "unix", "bash", "shell", "ssh"],
        "Cloud and DevOps": ["docker", "kubernetes", "devops", "cloud", "aws", "deployment"],
        "Networking": ["network", "tcp", "dns", "routing", "packet"],
        "Databases and storage": ["database", "sql", "postgres", "sqlite", "storage", "filesystem"],
        "Operating systems": ["operating system", "kernel", "scheduler", "boot"],
        "Distributed systems": ["distributed", "consensus", "scaling", "reliability"],
    },
    "Science and math": {
        "Physics and space": ["physics", "space", "universe", "quantum", "cosmos", "astronomy"],
        "Mathematics": ["math", "mathematics", "theorem", "proof", "algebra", "calculus"],
        "Biology and chemistry": ["biology", "chemistry", "dna", "cell", "molecule"],
        "Computation theory": ["complexity", "computability", "automata", "logic"],
    },
    "Hardware": {
        "Computer architecture and CPUs": ["cpu", "architecture", "chip", "risc", "pipeline"],
        "Electronics and circuits": ["circuit", "electronics", "fpga", "analog", "pcb"],
        "Embedded and DIY": ["raspberry", "arduino", "embedded", "microcontroller"],
        "Semiconductors": ["semiconductor", "lithography", "fab", "transistor"],
    },
    "Games and graphics": {
        "Game programming and engines": ["game", "unity", "unreal", "godot", "engine"],
        "Computer graphics and rendering": ["graphics", "shader", "rendering", "opengl", "vulkan", "ray tracing"],
    },
    "Business and startups": {
        "Startups and founders": ["startup", "founder", "funding", "venture"],
        "Product and management": ["product", "management", "leadership", "company", "hiring"],
        "Economy": ["economy", "market", "finance", "investing"],
    },
    "Design and media": {
        "UX and UI design": ["ux", "ui", "design", "interface"],
        "Animation and film": ["animation", "film", "video production", "effects"],
        "Music and creative coding": ["music", "synth", "creative coding", "generative"],
    },
    "Computing history": {
        "History of computing": ["history of", "mainframe", "early computers", "legacy"],
        "Retro and demoscene": ["retro", "vintage", "demoscene", "8-bit", "commodore", "amiga"],
        "Tech stories and documentaries": ["documentary", "story", "pioneer", "interview"],
    },
    "Engineering and making": {
        "Mechanical and aerospace": ["mechanical", "aerospace", "aviation", "engine", "rocket"],
        "Making and DIY": ["diy", "maker", "3d printing", "cnc", "woodworking"],
        "Robotics and vehicles": ["robotics", "electric vehicle", "car", "drone"],
    },
    "Talks and interviews": {
        "Conference talks": ["talk", "keynote", "conference", "panel"],
        "Interviews and podcasts": ["interview", "podcast", "conversation", "lecture"],
    },
}

MODES = ("recent", "longs", "gems", "all")
_sub_cache: dict[str, list[str]] = {}


def subcategorize(title: str, channel: str, tops: list[str]) -> list[str]:
    """For each top category of a video, its best-matching sub-topic (or "<top> (other)")."""
    text = f" {title} {channel} ".lower()
    words = set(_words(text))
    out = []
    for top in tops:
        best, best_n = f"{top} (other)", 0
        for name, keys in SUBS.get(top, {}).items():
            n = 0
            for w in keys:
                n += (w in text) if " " in w.strip() else (w.strip() in words)
            if n > best_n:
                best, best_n = name, n
        out.append(best)
    return out


def _subs_of(v: dict) -> list[str]:
    vid = v.get("video_id", "")
    got = _sub_cache.get(vid)
    if got is None:
        got = subcategorize(v.get("title", ""), v.get("channel", ""), v.get("categories", []))
        if len(_sub_cache) > 60000:
            _sub_cache.clear()
        _sub_cache[vid] = got
    return got


def _catalog_items(known: set[str]) -> list[dict]:
    """The best crawled catalog videos, shaped like feed videos, so the feed also grows with every crawl."""
    from . import catalog
    out = []
    try:
        rows = catalog.feed_rows(CATALOG_IN_FEED)
    except Exception:
        return out
    for d in rows:
        if d["video_id"] in known:
            continue
        out.append({
            "video_id": d["video_id"], "title": d["title"], "channel": d["channel"], "duration": d["duration"],
            "thumbnail": d["thumbnail"], "published": d["published"],
            "segment": {"start": 0, "end": 0, "from_transcript": False},
            "level": d["level"], "course": bool(d["course"]), "free_course": bool(d["free_course"]),
            "score": d["score"] or 1.0, "views": d["views"] or 0, "likes": d["likes"] or 0, "threads": 0, "upvotes": 0, "worked": 0, "sources": [], "evidence": [],
            "categories": categorize(d["title"], d["channel"]),
        })
    return out


def course_like(v: dict) -> bool:
    """Full courses and free-course channels belong in the Courses section, not in the home feed."""
    return bool(v.get("course") or v.get("free_course"))


MIN_FEED = 30  # if taking courses out would leave fewer videos than this, keep them rather than show an empty feed


def _mode_filter(videos: list[dict], mode: str | None) -> list[dict]:
    if mode == "longs":
        return [v for v in videos if v.get("duration", 0) >= 3600]
    if mode == "gems":  # recommended by only a few threads, but well liked
        vids = [v for v in videos if 0 < v.get("threads", 0) <= 2 and v.get("upvotes", 0) >= 10]
    else:
        vids = videos
    singles = [v for v in vids if not course_like(v)]
    return singles if len(singles) >= MIN_FEED or len(singles) == len(vids) else vids


def _tree(videos: list[dict]) -> list[dict]:
    top: dict[str, dict] = {}
    for v in videos:
        cats = v.get("categories", [])
        for c, sub in zip(cats, _subs_of(v)):
            t = top.setdefault(c, {"name": c, "count": 0, "subs": {}})
            t["count"] += 1
            t["subs"][sub] = t["subs"].get(sub, 0) + 1
    rows = []
    for t in sorted(top.values(), key=lambda x: -x["count"]):
        subs = sorted(t["subs"].items(), key=lambda x: (x[0].endswith("(other)"), -x[1]))
        rows.append({"name": t["name"], "count": t["count"], "subs": [{"name": n, "count": c} for n, c in subs]})
    return rows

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
_first_lock = asyncio.Lock()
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


COURSE_SHARE = 5  # at most one course in every five videos on the home feed
LONG_AFTER = 5400  # videos longer than 90 minutes start losing rank on the home feed
RECOMMENDED_LIFT = 12.0  # bigger than any quality score, so every recommended video comes before every generic one


def _feed_score(v: dict) -> float:
    """Home-feed score: quality without the course bonus, a penalty for marathon videos, and a lift for
    videos that people (Hacker News threads) actually recommended."""
    sc = v.get("score", 0)
    if v.get("course"):
        sc -= 0.8
    if v.get("free_course"):
        sc -= 0.5
    dur = v.get("duration", 0) or 0
    if dur > LONG_AFTER:
        sc -= min((dur - LONG_AFTER) / 3600, 4.0) * 1.2  # 3 h is about -1.8, 6 h and up is -4.8
    if v.get("threads", 0) > 0:  # people recommended it: always above videos nobody recommended
        sc += RECOMMENDED_LIFT + min(v["threads"], 6) * 0.5
    return sc


def _order(videos: list[dict], seed: int, mode: str | None = None) -> list[dict]:
    """Best videos first, with a seeded dash of randomness: the same seed gives the same order
    (so paging is stable) and a new seed gives a fresh mix.

    The home feed favours single, productive videos people recommend: courses and very long videos rank
    lower and courses are spread out (one in five at most) so they cannot flood the page. The 'longs'
    mode is the place for long videos, so it keeps the plain order."""
    rng = random.Random(seed)
    plain = mode == "longs"
    keyed = [((v.get("score", 0) if plain else _feed_score(v)) + rng.uniform(0, SHUFFLE), v)
             for v in sorted(videos, key=lambda v: v["video_id"])]
    keyed.sort(key=lambda x: x[0], reverse=True)
    ordered = [v for _, v in keyed]
    if plain:
        return ordered
    singles = [v for v in ordered if not v.get("course")]
    courses = [v for v in ordered if v.get("course")]
    out: list[dict] = []
    i = j = 0
    while i < len(singles) or j < len(courses):
        for _ in range(COURSE_SHARE - 1):
            if i < len(singles):
                out.append(singles[i]); i += 1
        if j < len(courses):
            out.append(courses[j]); j += 1
        elif i >= len(singles):
            break
    return out


class _Pool:
    """The prepared feed, built once and shared by every request.

    Building it means reading thousands of rows, parsing them and sorting them into categories. Doing that
    for every page load is what ran a small server out of memory, so it happens once every few minutes
    (or when Hacker News data changes), and each request only slices the finished list.
    """
    key: tuple | None = None
    built: float = 0.0
    videos: list[dict] = []
    updated: float = 0.0
    views: dict[str | None, dict] = {}  # mode -> {"videos", "tree", "categories"}


_pool = _Pool()
_pool_lock = asyncio.Lock()


def _prepare(mode: str | None) -> dict:
    """Videos for one mode with the category tree and counts, cached next to the pool."""
    got = _pool.views.get(mode)
    if got is None:
        vids = _mode_filter(_pool.videos, mode)
        counts: dict[str, int] = {}
        for v in vids:
            for c in v.get("categories", []):
                counts[c] = counts.get(c, 0) + 1
        got = {
            "videos": vids,
            "tree": _tree(vids),
            "categories": [{"name": k, "count": n} for k, n in sorted(counts.items(), key=lambda x: -x[1])],
        }
        _pool.views[mode] = got
    return got


# School-exam and test-prep videos are not what this feed is for; they stay in the catalog and in search.
_OFF_TOPIC = re.compile(
    r"\b(class|grade|std)\.? ?(6|7|8|9|10|11|12)(th)?\b|\b(jee|neet|upsc|ssc|dsssb|ncert|cbse|icse|gcse|mdcat|ecat|css exam|board exams?|aptitude|reasoning tricks?|short trick|ielts|sat prep)\b",
    re.I,
)


def _on_topic(v: dict) -> bool:
    return not _OFF_TOPIC.search(v.get("title", ""))


def _build_pool() -> tuple[list[dict], float]:
    videos, updated = db.load_feed()
    for v in videos:
        v.pop("evidence", None)  # the grid never shows it, and it is the heaviest part of an item
    videos = videos + _catalog_items({v["video_id"] for v in videos})
    videos = [v for v in videos if _on_topic(v)]
    return videos, updated


async def _shared_pool(updated_now: float) -> None:
    """Rebuild the shared pool when the stored feed changed or the cache is old."""
    key = (get_settings().db_path, updated_now)
    fresh = _pool.key == key and time.time() - _pool.built < POOL_TTL
    if fresh:
        return
    async with _pool_lock:
        if _pool.key == key and time.time() - _pool.built < POOL_TTL:
            return
        videos, updated = await asyncio.to_thread(_build_pool)
        _pool.videos, _pool.updated, _pool.views = videos, updated, {}
        _pool.key, _pool.built = key, time.time()


async def get_feed(
    s: Settings, cat: str | None, dur: str | None, limit: int = 24, offset: int = 0, seed: int | None = None,
    mode: str | None = None, sub: str | None = None,
) -> dict:
    note = None
    demo = False
    if s.demo_mode:
        demo, updated = True, time.time()
        videos = _demo_pool()
    else:
        from . import catalog
        count, updated = db.feed_stamp()
        if count == 0 and catalog.count() == 0:
            async with _first_lock:  # many requests at once (a cold start) share one fetch
                if db.feed_stamp()[0] == 0:
                    try:
                        await asyncio.wait_for(refresh(s, limit=QUICK_SIZE), timeout=25)
                    except Exception:
                        pass
            count, updated = db.feed_stamp()
        if count or catalog.count():  # the curated catalog alone is enough to fill the page
            _maybe_refresh_in_background(s, count, updated)
            await _shared_pool(updated)
        else:
            demo, updated = True, time.time()
            note = (
                "Could not reach Hacker News, so these are sample videos. Check your internet "
                "connection and restart the backend."
            )
            if AUTO_REFRESH:
                _maybe_refresh_in_background(s, 0, 0)
        videos = _demo_pool() if demo else []
    if demo:
        view = {"videos": _mode_filter(videos, mode)}
        view["tree"] = _tree(view["videos"])
        counts: dict[str, int] = {}
        for v in view["videos"]:
            for c in v.get("categories", []):
                counts[c] = counts.get(c, 0) + 1
        view["categories"] = [{"name": k, "count": n} for k, n in sorted(counts.items(), key=lambda x: -x[1])]
    else:
        view = _prepare(mode)
        updated = _pool.updated
    videos, tree, categories = view["videos"], view["tree"], view["categories"]

    shown = [
        v for v in videos
        if (not cat or cat in v.get("categories", [])) and in_duration(v.get("duration", 0), dur)
        and (not sub or sub in _subs_of(v))
    ]
    if seed is None:
        seed = random.randrange(1 << 30)
    if mode == "recent":
        shown = sorted(shown, key=lambda v: (v.get("published") or "", v.get("score", 0)), reverse=True)
    else:
        shown = _order(shown, seed, mode)
    page = shown[offset : offset + limit]
    nxt = offset + limit if offset + limit < len(shown) else None
    return {
        "videos": page,
        "categories": categories,
        "tree": tree,
        "updated_at": updated,
        "demo": demo,
        "note": note,
        "total": len(shown),
        "next_offset": nxt,
        "seed": seed,
    }

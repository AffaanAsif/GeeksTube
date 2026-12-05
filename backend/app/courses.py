"""Free university courses: lecture videos from the providers' own YouTube channels, playable here without enrolling.

Only material the providers publish openly is listed. Platforms that gate videos behind an account
(Coursera, edX paid tracks) cannot be embedded, so they appear only as outbound links.
"""

from . import catalog, relevance
from .models import Segment, VideoResult

PROVIDERS = [
    {"slug": "mit", "name": "MIT OpenCourseWare", "blurb": "Full lecture series from MIT classes, free for everyone.",
     "match": ["mit opencourseware", "mit ocw", "mit 6.", "mit csail"], "site": "https://ocw.mit.edu"},
    {"slug": "harvard", "name": "Harvard CS50", "blurb": "Harvard's famous intro to computer science and its follow-up courses.",
     "match": ["cs50", "harvard"], "site": "https://cs50.harvard.edu"},
    {"slug": "stanford", "name": "Stanford Online", "blurb": "Stanford lectures in AI, systems, algorithms and more.",
     "match": ["stanford"], "site": "https://online.stanford.edu"},
    {"slug": "berkeley", "name": "UC Berkeley", "blurb": "Berkeley classes on data, AI and computer science.",
     "match": ["berkeley"], "site": "https://engineering.berkeley.edu"},
    {"slug": "yale", "name": "Yale Courses", "blurb": "Open Yale lectures across many subjects.",
     "match": ["yale"], "site": "https://oyc.yale.edu"},
    {"slug": "freecodecamp", "name": "freeCodeCamp", "blurb": "Multi-hour full courses on programming, data and web development.",
     "match": ["freecodecamp"], "site": "https://www.freecodecamp.org"},
    {"slug": "khan", "name": "Khan Academy", "blurb": "Maths, science and computing from the basics.",
     "match": ["khan academy"], "site": "https://www.khanacademy.org"},
    {"slug": "ai", "name": "AI and ML courses", "blurb": "Andrej Karpathy, DeepLearning.AI, StatQuest, 3Blue1Brown and more.",
     "match": ["karpathy", "deeplearning", "statquest", "3blue1brown", "campusx", "krish naik"], "site": ""},
]

# Outbound only: these sites do not allow their videos to be played elsewhere.
LINKS = [
    {"name": "Coursera (audit for free)", "url": "https://www.coursera.org/courses?query=free", "note": "Needs a free account, cannot be played here"},
    {"name": "edX (audit tracks)", "url": "https://www.edx.org/search?tab=course", "note": "Needs a free account, cannot be played here"},
    {"name": "MIT OpenCourseWare", "url": "https://ocw.mit.edu/search/", "note": "Notes, assignments and exams that go with the lectures"},
]

_BY_SLUG = {p["slug"]: p for p in PROVIDERS}


def provider(slug: str) -> dict | None:
    return _BY_SLUG.get(slug)


def _where(p: dict) -> tuple[str, list[str]]:
    return "(" + " OR ".join("lower(channel) LIKE ?" for _ in p["match"]) + ")", [f"%{m}%" for m in p["match"]]


def counts() -> dict[str, int]:
    out = {}
    with catalog.conn() as c:
        for p in PROVIDERS:
            w, args = _where(p)
            out[p["slug"]] = c.execute(f"SELECT COUNT(*) FROM videos WHERE {w} AND duration >= 600", args).fetchone()[0]
    return out


def listing(slug: str, q: str = "", limit: int = 60) -> list[VideoResult]:
    p = _BY_SLUG[slug]
    w, args = _where(p)
    with catalog.conn() as c:
        rows = [dict(r) for r in c.execute(
            f"SELECT * FROM videos WHERE {w} AND duration >= 600 ORDER BY course DESC, duration DESC LIMIT 800", args)]
    toks = relevance.core_tokens(q) if q.strip() else []
    out = []
    for d in rows:
        if toks and not relevance.is_relevant(toks, f"{d['title']} {d['channel']} {d['topics']}"):
            continue
        out.append(VideoResult(
            video_id=d["video_id"], title=d["title"], channel=d["channel"], duration=d["duration"],
            thumbnail=d["thumbnail"], published=d["published"], segment=Segment(start=0, end=0, from_transcript=False),
            level=relevance.classify_level(d["title"], d["channel"], d["duration"]), course=bool(d["course"]), free_course=True,
        ))
        if len(out) >= limit:
            break
    return out

"""Free university courses: lecture videos from the providers' own YouTube channels, playable here without enrolling.

Only material the providers publish openly is listed. Platforms that gate videos behind an account
(Coursera, edX paid tracks) cannot be embedded, so they appear only as outbound links.
"""

from . import catalog, relevance
from .models import Segment, VideoResult

def _p(slug, name, cat, blurb, match, site="", platform=""):
    return {"slug": slug, "name": name, "category": cat, "blurb": blurb, "match": match, "site": site, "platform": platform}


CATEGORIES = ["Universities", "Big Tech", "Tech education", "Cloud and DevOps", "AI and data", "Security", "Math and science", "Business and finance", "Design and creative", "Engineering", "Health and medicine", "Humanities", "Languages", "Careers and skills", "Trades and hands-on", "Media and creators", "More tech", "Open archives"]

PROVIDERS = [
    _p("mit", "MIT OpenCourseWare", "Universities", "Full lecture series from MIT classes, free for everyone.", ["mit opencourseware", "mit ocw", "mit csail", "mit 6."], "https://ocw.mit.edu"),
    _p("harvard", "Harvard CS50", "Universities", "Harvard's intro to computer science and its follow-up courses.", ["cs50", "harvard"], "https://cs50.harvard.edu"),
    _p("stanford", "Stanford", "Universities", "Stanford lectures in AI, systems and algorithms.", ["stanford"], "https://online.stanford.edu"),
    _p("berkeley", "UC Berkeley", "Universities", "Berkeley classes on data, AI and computer science.", ["berkeley"], "https://engineering.berkeley.edu"),
    _p("yale", "Yale Courses", "Universities", "Open Yale lectures across many subjects.", ["yale"], "https://oyc.yale.edu"),
    _p("caltech", "Caltech", "Universities", "Caltech lectures in computing, physics and engineering.", ["caltech"]),
    _p("princeton", "Princeton", "Universities", "Princeton lectures and tutorials.", ["princeton"]),
    _p("oxford", "Oxford and Cambridge", "Universities", "Lectures from the two oldest English universities.", ["oxford", "cambridge"]),
    _p("nptel", "NPTEL (IIT lectures)", "Universities", "Engineering and computer science courses from the IITs.", ["nptel", "iit "], "https://nptel.ac.in"),
    _p("google", "Google Developers", "Big Tech", "Android, web, cloud and machine learning from Google.", ["google for developers", "google developers", "google cloud", "google chrome"]),
    _p("microsoft", "Microsoft Developer", "Big Tech", ".NET, Azure, VS Code and AI from Microsoft.", ["microsoft developer", "microsoft azure", "visual studio code"]),
    _p("aws", "Amazon Web Services", "Big Tech", "AWS services explained by AWS.", ["amazon web services", "aws events", "aws "]),
    _p("nvidia", "NVIDIA Developer", "Big Tech", "GPUs, CUDA and deep learning.", ["nvidia"]),
    _p("ibm", "IBM Technology", "Big Tech", "Short, clear explainers on cloud, AI and security.", ["ibm technology", "ibm"]),
    _p("freecodecamp", "freeCodeCamp", "Tech education", "Multi-hour full courses on programming and web development.", ["freecodecamp"], "https://www.freecodecamp.org"),
    _p("web", "Web development", "Tech education", "Traversy Media, Web Dev Simplified, Academind, Kevin Powell and more.", ["traversy", "web dev simplified", "academind", "kevin powell", "codevolution", "fireship"]),
    _p("coding", "Programming channels", "Tech education", "Corey Schafer, Tech With Tim, Programming with Mosh, Telusko, CodeWithHarry.", ["corey schafer", "tech with tim", "programming with mosh", "telusko", "codewithharry", "apna college", "bro code", "amigoscode", "derek banas", "the cherno"]),
    _p("dsa", "Algorithms and interviews", "Tech education", "NeetCode, take U forward, Abdul Bari, CS Dojo.", ["neetcode", "takeuforward", "take u forward", "abdul bari", "cs dojo"]),
    _p("simplilearn", "Simplilearn and Great Learning", "Tech education", "Long, structured full courses.", ["simplilearn", "great learning", "edureka"]),
    _p("devops", "DevOps and cloud", "Cloud and DevOps", "Docker, Kubernetes, CNCF, HashiCorp, KodeKloud, TechWorld with Nana.", ["techworld with nana", "kodekloud", "cncf", "hashicorp", "docker", "linux foundation", "red hat"]),
    _p("systems", "Systems and architecture", "Cloud and DevOps", "ByteByteGo, Hussein Nasser, Gary Explains, Low Level Learning.", ["bytebytego", "hussein nasser", "garyexplains", "gary explains", "low level"]),
    _p("databases", "Databases", "Cloud and DevOps", "SQL, Postgres and MongoDB courses and talks.", ["mongodb", "postgres", "sql"]),
    _p("ai", "AI and machine learning", "AI and data", "Karpathy, DeepLearning.AI, StatQuest, CampusX, Krish Naik.", ["karpathy", "deeplearning", "statquest", "campusx", "krish naik", "sentdex"]),
    _p("threeblue", "3Blue1Brown and explainers", "AI and data", "Visual intuition for maths, ML and computing.", ["3blue1brown", "computerphile"]),
    _p("security", "Cybersecurity", "Security", "NetworkChuck, John Hammond, IppSec, LiveOverflow, HackerSploit.", ["networkchuck", "john hammond", "ippsec", "liveoverflow", "hackersploit"]),
    _p("conf", "Security conferences", "Security", "DEF CON and Black Hat talks.", ["def con", "black hat"]),
    _p("khan", "Khan Academy", "Math and science", "Maths, science and computing from the basics.", ["khan academy"], "https://www.khanacademy.org"),
    _p("math", "Maths", "Math and science", "Numberphile, Professor Leonard, Eigenchris and more.", ["numberphile", "professor leonard", "eigenchris", "patrickjmt"]),
    _p("science", "Science explainers", "Math and science", "Veritasium, Crash Course, minutephysics.", ["veritasium", "crash course", "crashcourse", "minutephysics", "neso academy"]),
    _p("archive", "Internet Archive lectures", "Open archives", "Public-domain and openly licensed lectures from the Internet Archive.", [], "https://archive.org", platform="archive"),
    _p("peertube", "PeerTube educators", "Open archives", "Independent educators on open video servers.", [], platform="peertube"),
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
    if p["platform"]:
        return "platform = ?", [p["platform"]]
    return "(" + " OR ".join("lower(channel) LIKE ?" for _ in p["match"]) + ")", [f"%{m}%" for m in p["match"]]


import time as _time

_TTL = 900  # seconds; the catalog only changes when a new pack or ingest lands
_cache: dict = {}


def _cached(key, build):
    stamp = (catalog.conn_id(), catalog.count())  # a different database or a changed catalog drops the cache
    hit = _cache.get(key)
    if hit and hit[2] == stamp and _time.time() - hit[0] < _TTL:
        return hit[1]
    val = build()
    _cache[key] = (_time.time(), val, stamp)
    return val


def counts() -> dict[str, int]:
    def build():
        out = {}
        with catalog.conn() as c:
            for p in PROVIDERS:
                w, args = _where(p)
                out[p["slug"]] = c.execute(f"SELECT COUNT(*) FROM videos WHERE {w} AND duration >= 600", args).fetchone()[0]
        return out
    return _cached("counts", build)


def listing(slug: str, q: str = "", limit: int = 60) -> list[VideoResult]:
    if not q.strip():  # the plain shelf never changes between catalog updates, so keep it
        return _cached(("listing", slug, limit), lambda: _listing(slug, q, limit))
    return _listing(slug, q, limit)


def _listing(slug: str, q: str = "", limit: int = 60) -> list[VideoResult]:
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
        if p["platform"] and not relevance.is_english(d["title"]):  # open platforms are mixed-language: keep the shelf readable
            continue
        out.append(VideoResult(
            video_id=d["video_id"], title=d["title"], channel=d["channel"], duration=d["duration"],
            thumbnail=d["thumbnail"], published=d["published"], segment=Segment(start=0, end=0, from_transcript=False),
            level=relevance.classify_level(d["title"], d["channel"], d["duration"]), course=bool(d["course"]), free_course=True,
        ))
        if len(out) >= limit:
            break
    return out


_rows_cache: dict = {"at": 0.0, "data": []}


def rows(per_row: int = 12) -> list[dict]:
    """One shelf per provider that has videos, like a streaming home screen. Cached for ten minutes."""
    import time
    stamp = (catalog.conn_id(), catalog.count())
    if time.time() - _rows_cache["at"] < 600 and _rows_cache["data"] and _rows_cache.get("stamp") == stamp:
        return _rows_cache["data"]
    n = counts()
    out = [{"slug": p["slug"], "name": p["name"], "category": p["category"], "blurb": p["blurb"], "site": p["site"],
            "count": n[p["slug"]], "videos": listing(p["slug"], "", per_row)} for p in PROVIDERS if n[p["slug"]] > 0]
    _rows_cache.update(at=time.time(), data=out, stamp=stamp)
    return out


def search_all(q: str, limit: int = 48) -> list[VideoResult]:
    """Lectures and courses on a topic from anywhere in the catalog (long videos only)."""
    res = []
    for d in catalog.search(q, limit=200):
        if d["duration"] and d["duration"] < 900 and not d["course"]:
            continue
        res.append(d)
    from .pipeline import _from_catalog
    return _from_catalog(res[:limit])

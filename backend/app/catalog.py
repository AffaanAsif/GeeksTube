"""The video catalog: a local, searchable index of educational videos from many platforms.

Why a catalog: asking YouTube live for every search costs API quota and returns whatever its
ranking likes. A catalog is filled once in the background (see ingest.py), then every search
is answered from disk in milliseconds, with our own strict relevance and level checks.

Storage is SQLite with an FTS5 full-text index, which comfortably holds millions of rows.
"""

import re
import sqlite3
import time
from contextlib import contextmanager

from . import platforms, quality, relevance
from .config import get_settings

SCHEMA = """
CREATE TABLE IF NOT EXISTS videos (
  video_id TEXT PRIMARY KEY,
  platform TEXT NOT NULL,
  title TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  topics TEXT NOT NULL DEFAULT '',
  duration INTEGER NOT NULL DEFAULT 0,
  published TEXT,
  thumbnail TEXT NOT NULL DEFAULT '',
  level TEXT,
  course INTEGER NOT NULL DEFAULT 0,
  free_course INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT '',
  views INTEGER NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0,
  score REAL NOT NULL DEFAULT 0,
  added_at REAL NOT NULL,
  checked_at REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS videos_platform ON videos(platform);
CREATE INDEX IF NOT EXISTS videos_checked ON videos(checked_at);
CREATE VIRTUAL TABLE IF NOT EXISTS vfts USING fts5(
  title, channel, topics, description, video_id UNINDEXED,
  tokenize='unicode61 remove_diacritics 2', prefix='2 3'
);
CREATE TABLE IF NOT EXISTS ingest_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at REAL NOT NULL
);
"""

SHORT_MAX = 180  # seconds; YouTube Shorts can be up to 3 minutes
_FIXES = [("c++", "cpp"), ("c#", "csharp"), ("f#", "fsharp"), (".net", "dotnet"), ("node.js", "nodejs")]
_WORD = re.compile(r"[a-z0-9]+")
_ready: set[str] = set()


def fts_text(text: str) -> str:
    """Make 'C++' and 'C#' searchable: the FTS tokenizer would otherwise reduce both to 'c'."""
    t = (text or "").lower()
    for a, b in _FIXES:
        t = t.replace(a, b)
    return t


@contextmanager
def conn():
    path = get_settings().db_path
    c = sqlite3.connect(path)
    c.row_factory = sqlite3.Row
    try:
        if path not in _ready:
            c.executescript(SCHEMA)
            for col, kind in (("views", "INTEGER"), ("likes", "INTEGER"), ("score", "REAL")):  # databases made before these existed
                try:
                    c.execute(f"ALTER TABLE videos ADD COLUMN {col} {kind} NOT NULL DEFAULT 0")
                except sqlite3.OperationalError:
                    pass
            _ready.add(path)
        yield c
        c.commit()
    finally:
        c.close()


def upsert(videos: list[dict], source: str = "") -> int:
    """Insert or refresh videos. Each dict needs video_id and title. Returns how many are new."""
    now = time.time()
    new = 0
    with conn() as c:
        for v in videos:
            vid, title = v.get("video_id"), (v.get("title") or "").strip()
            if not vid or not title:
                continue
            row = c.execute("SELECT 1 FROM videos WHERE video_id=?", (vid,)).fetchone()
            channel = v.get("channel") or ""
            duration = int(v.get("duration") or 0)
            topics = v.get("topics") or ""
            desc = (v.get("description") or "")[:600]
            level = v.get("level") or relevance.classify_level(title, channel, duration)
            course = int(v["course"]) if "course" in v else int(relevance.is_course(title, duration))
            vals = (
                platforms.kind(vid), title, channel, desc, topics, duration, v.get("published"),
                v.get("thumbnail") or "", level, course, int(bool(v.get("free_course"))),
                v.get("source") or source,
            )
            views, likes = int(v.get("views") or 0), int(v.get("likes") or 0)
            sc = quality.score(views, likes, duration, bool(course), bool(v.get("free_course")))
            if row:
                c.execute(
                    "UPDATE videos SET platform=?,title=?,channel=?,description=?,topics=?,duration=?,"
                    "published=?,thumbnail=?,level=?,course=?,free_course=?,source=?,views=?,likes=?,score=?,checked_at=? WHERE video_id=?",
                    (*vals, views, likes, sc, now, vid),
                )
                c.execute("DELETE FROM vfts WHERE video_id=?", (vid,))
            else:
                c.execute(
                    "INSERT INTO videos(platform,title,channel,description,topics,duration,published,"
                    "thumbnail,level,course,free_course,source,views,likes,score,added_at,checked_at,video_id) "
                    "VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    (*vals, views, likes, sc, now, now, vid),
                )
                new += 1
            c.execute(
                "INSERT INTO vfts(title,channel,topics,description,video_id) VALUES(?,?,?,?,?)",
                (fts_text(title), fts_text(channel), fts_text(topics), fts_text(desc), vid),
            )
    return new


def _term(t: str) -> str:
    words = _WORD.findall(fts_text(t))
    if not words:
        return ""
    if len(words) == 1:
        return f'"{words[0]}"*' if len(words[0]) >= 3 else f'"{words[0]}"'
    return '"' + " ".join(words) + '"'


def match_query(toks: list[str]) -> str:
    """Turn topic words into an FTS5 query: each word OR its synonyms, words joined by AND (OR if 3+)."""
    groups = []
    for t in toks:
        terms = [x for x in (_term(u) for u in [t, *relevance.SYNONYMS.get(t, [])]) if x]
        if terms:
            groups.append("(" + " OR ".join(terms) + ")")
    return (" OR " if len(groups) > 2 else " AND ").join(groups)


def search(query: str, limit: int = 60, candidates: int = 1500) -> list[dict]:
    """On-topic videos for a search, beginner first, full courses ahead of single videos.

    FTS finds candidates fast; the same strict gate used everywhere else then removes anything
    that is not really about the topic.
    """
    toks = relevance.core_tokens(query)
    q = match_query(toks)
    if not q:
        return []
    with conn() as c:
        try:
            rows = c.execute(
                "SELECT v.*, bm25(vfts, 6.0, 1.0, 3.0, 0.5) AS rk FROM vfts JOIN videos v ON v.video_id=vfts.video_id "
                "WHERE vfts MATCH ? ORDER BY rk LIMIT ?", (q, candidates),
            ).fetchall()
        except sqlite3.OperationalError:
            return []
    hint = relevance.level_hint(query)
    out = []
    for r in rows:
        if 0 < r["duration"] <= SHORT_MAX + 60:  # shorts live on their own page
            continue
        if not relevance.is_relevant(toks, f"{r['title']} {r['channel']} {r['topics']}"):
            continue
        d = dict(r)
        d["level"] = relevance.classify_level(d["title"], d["channel"], d["duration"])  # current rules, not the ones at insert time
        d["course"] = bool(d["course"])
        d["free_course"] = bool(d["free_course"])
        fit = 0.0
        if hint:
            fit = 1.0 if d["level"] == hint else 0.0
        d["_rank"] = (-d.pop("rk") + fit + (0.8 if d["course"] else 0.0) + (0.7 if d["free_course"] else 0.0)
                      - (0.0 if relevance.prominent(toks, d["title"]) else 1.0))
        out.append(d)
    out.sort(key=lambda d: (relevance.LEVEL_RANK[d["level"]], not d["course"], -d["_rank"]))
    return relevance.diversify(out, lambda d: d["channel"])[:limit]


def shorts(query: str = "", limit: int = 12, offset: int = 0, seed: int = 0) -> tuple[list[dict], int | None]:
    """Short videos. With a query: on-topic ones, best match first. Without: a stable shuffle so people can just scroll."""
    import random
    toks = relevance.core_tokens(query) if query.strip() else []
    with conn() as c:
        if toks:
            m = match_query(toks)
            if not m:
                return [], None
            try:
                rows = c.execute(
                    "SELECT v.* FROM vfts JOIN videos v ON v.video_id=vfts.video_id WHERE vfts MATCH ? "
                    "AND v.duration BETWEEN 1 AND ? AND v.platform='youtube' ORDER BY bm25(vfts, 6.0, 1.0, 3.0, 0.5) LIMIT 400",
                    (m, SHORT_MAX)).fetchall()
            except sqlite3.OperationalError:
                return [], None
            rows = [r for r in rows if relevance.is_relevant(toks, f"{r['title']} {r['channel']} {r['topics']}")]
        else:
            rows = c.execute("SELECT * FROM videos WHERE duration BETWEEN 1 AND ? AND platform='youtube'", (SHORT_MAX,)).fetchall()
            rows = sorted(rows, key=lambda r: r["video_id"])
            random.Random(seed).shuffle(rows)
    page = [dict(r) for r in rows[offset: offset + limit]]
    return page, (offset + limit if offset + limit < len(rows) else None)


def get(video_id: str) -> dict | None:
    with conn() as c:
        r = c.execute("SELECT * FROM videos WHERE video_id=?", (video_id,)).fetchone()
    return dict(r) if r else None


FEED_COLUMNS = "video_id, title, channel, duration, thumbnail, published, level, course, free_course, score, views, likes"


def feed_rows(limit: int = 8000) -> list[dict]:
    """The best catalog videos that are long enough to teach something (not shorts), for the home feed.

    Only the columns the grid shows are read (not descriptions), so even a big catalog stays small in memory.
    """
    with conn() as c:
        rows = c.execute(
            f"SELECT {FEED_COLUMNS} FROM videos WHERE duration >= ? ORDER BY score DESC, added_at DESC LIMIT ?",
            (SHORT_MAX + 60, limit)).fetchall()
    return [dict(r) for r in rows]


def bulk_load(rows: list[dict]) -> int:
    """Insert many ready-made rows (from a seed pack) in one transaction. Existing ids are left alone. Returns how many were added."""
    now = time.time()
    added = 0
    with conn() as c:
        have = {r[0] for r in c.execute("SELECT video_id FROM videos")}
        for v in rows:
            vid = v.get("video_id")
            if not vid or vid in have or not v.get("title"):
                continue
            title, channel = v["title"], v.get("channel") or ""
            topics, desc = v.get("topics") or "", (v.get("description") or "")[:600]
            duration = int(v.get("duration") or 0)
            c.execute(
                "INSERT INTO videos(video_id,platform,title,channel,description,topics,duration,published,thumbnail,"
                "level,course,free_course,source,views,likes,score,added_at,checked_at) "
                "VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                (vid, platforms.kind(vid), title, channel, desc, topics, duration, v.get("published"),
                 v.get("thumbnail") or "", v.get("level") or relevance.classify_level(title, channel, duration),
                 int(bool(v.get("course"))), int(bool(v.get("free_course"))), v.get("source") or "seed",
                 int(v.get("views") or 0), int(v.get("likes") or 0), float(v.get("score") or 0), now, now),
            )
            c.execute(
                "INSERT INTO vfts(title,channel,topics,description,video_id) VALUES(?,?,?,?,?)",
                (fts_text(title), fts_text(channel), fts_text(topics), fts_text(desc), vid),
            )
            have.add(vid)
            added += 1
    return added


def count() -> int:
    with conn() as c:
        return c.execute("SELECT COUNT(*) FROM videos").fetchone()[0]


def stats() -> dict:
    with conn() as c:
        total = c.execute("SELECT COUNT(*) FROM videos").fetchone()[0]
        by = {r[0]: r[1] for r in c.execute("SELECT platform, COUNT(*) FROM videos GROUP BY platform")}
        lv = {(r[0] or "unsorted"): r[1] for r in c.execute("SELECT level, COUNT(*) FROM videos GROUP BY level")}
        courses = c.execute("SELECT COUNT(*) FROM videos WHERE course=1").fetchone()[0]
    return {"total": total, "platforms": by, "levels": lv, "courses": courses}


def prune_stale(max_age_days: float) -> int:
    """Drop videos not re-checked recently (YouTube's terms ask API data to be refreshed or removed)."""
    cutoff = time.time() - max_age_days * 86400
    with conn() as c:
        ids = [r[0] for r in c.execute("SELECT video_id FROM videos WHERE checked_at < ?", (cutoff,))]
        for i in range(0, len(ids), 500):
            chunk = ids[i : i + 500]
            marks = ",".join("?" for _ in chunk)
            c.execute(f"DELETE FROM vfts WHERE video_id IN ({marks})", chunk)
            c.execute(f"DELETE FROM videos WHERE video_id IN ({marks})", chunk)
    return len(ids)


def clear_failed_channels() -> int:
    """Forget channels marked 'failed' by an earlier run (for example while the YouTube key was broken), so they are tried again."""
    with conn() as c:
        return c.execute(
            "DELETE FROM ingest_state WHERE (key LIKE 'yt:%' OR key LIKE 'ys:%') AND value LIKE '%\"failed\": true%'").rowcount


def get_state(key: str) -> str | None:
    with conn() as c:
        r = c.execute("SELECT value FROM ingest_state WHERE key=?", (key,)).fetchone()
    return r[0] if r else None


def set_state(key: str, value: str) -> None:
    with conn() as c:
        c.execute(
            "INSERT INTO ingest_state(key,value,updated_at) VALUES(?,?,?) "
            "ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at",
            (key, value, time.time()),
        )


def conn_id() -> str:
    """Which database file is in use; lets caches notice a switch (tests, a new pack)."""
    return get_settings().db_path

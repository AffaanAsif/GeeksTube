"""Recommended courses: a course is a YouTube playlist that people recommend, with its lectures in order.

Storage, lookup and the shipped pack. The collector that fills it is in course_collect.py.

On a free host the disk is wiped on restart, so the courses are saved in a small gzip file inside the
repository (data/courses.seed.jsonl.gz) and loaded at startup, the same way the video pack works.
"""

import gzip
import json
import math
import os
import time
from pathlib import Path

from . import catalog, relevance

PACK_PATH = os.environ.get("COURSES_PACK_PATH", "data/courses.seed.jsonl.gz")

SCHEMA = """
CREATE TABLE IF NOT EXISTS courses (
  course_id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  topics TEXT NOT NULL DEFAULT '',
  level TEXT,
  thumbnail TEXT NOT NULL DEFAULT '',
  lectures INTEGER NOT NULL DEFAULT 0,
  seconds INTEGER NOT NULL DEFAULT 0,
  threads INTEGER NOT NULL DEFAULT 0,
  upvotes INTEGER NOT NULL DEFAULT 0,
  evidence TEXT NOT NULL DEFAULT '[]',
  score REAL NOT NULL DEFAULT 0,
  updated_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS course_items (
  course_id TEXT NOT NULL,
  pos INTEGER NOT NULL,
  video_id TEXT NOT NULL,
  title TEXT NOT NULL,
  duration INTEGER NOT NULL DEFAULT 0,
  thumbnail TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (course_id, pos)
);
CREATE INDEX IF NOT EXISTS course_items_video ON course_items(video_id);
"""

_ready: set[str] = set()


def _conn():
    """A catalog connection that also has the course tables."""
    from .config import get_settings
    cm = catalog.conn()
    c = cm.__enter__()
    path = get_settings().db_path
    if path not in _ready:
        c.executescript(SCHEMA)
        _ready.add(path)
    return cm, c


class _Db:
    def __enter__(self):
        self.cm, c = _conn()
        return c

    def __exit__(self, *exc):
        return self.cm.__exit__(*exc)


def score(threads: int, upvotes: int, lectures: int) -> float:
    """People first (threads and votes), then a small lift for courses that are really long."""
    return round(2 * math.log1p(threads) + math.log1p(upvotes) + 0.4 * math.log1p(lectures), 3)


def save(course: dict, items: list[dict]) -> None:
    """Insert or replace one course and its lectures. `course` needs course_id and title."""
    cid = course["course_id"]
    with _Db() as c:
        c.execute("DELETE FROM course_items WHERE course_id=?", (cid,))
        c.execute(
            "INSERT OR REPLACE INTO courses(course_id,title,channel,description,topics,level,thumbnail,lectures,seconds,"
            "threads,upvotes,evidence,score,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (cid, course["title"], course.get("channel", ""), (course.get("description") or "")[:600],
             course.get("topics", ""), course.get("level"), course.get("thumbnail", ""), len(items),
             sum(int(i.get("duration") or 0) for i in items), int(course.get("threads", 0)),
             int(course.get("upvotes", 0)), json.dumps(course.get("evidence", [])),
             score(int(course.get("threads", 0)), int(course.get("upvotes", 0)), len(items)), time.time()))
        c.executemany(
            "INSERT INTO course_items(course_id,pos,video_id,title,duration,thumbnail) VALUES(?,?,?,?,?,?)",
            [(cid, n, i["video_id"], i["title"], int(i.get("duration") or 0), i.get("thumbnail", ""))
             for n, i in enumerate(items)])


def count() -> int:
    with _Db() as c:
        return c.execute("SELECT COUNT(*) FROM courses").fetchone()[0]


def _card(r) -> dict:
    d = dict(r)
    d["evidence"] = json.loads(d.get("evidence") or "[]")
    return d


def listing(topic: str = "", level: str = "", limit: int = 24, offset: int = 0) -> list[dict]:
    """The most recommended courses first, optionally for one topic and level."""
    with _Db() as c:
        rows = [_card(r) for r in c.execute("SELECT * FROM courses ORDER BY score DESC, lectures DESC LIMIT 1500")]
    toks = relevance.core_tokens(topic) if topic.strip() else []
    out = []
    for d in rows:
        if level and d.get("level") != level:
            continue
        if toks and not relevance.is_relevant(toks, f"{d['title']} {d['channel']} {d['topics']}"):
            continue
        d.pop("description", None)
        out.append(d)
    return out[offset:offset + limit]


def get(course_id: str) -> dict | None:
    with _Db() as c:
        r = c.execute("SELECT * FROM courses WHERE course_id=?", (course_id,)).fetchone()
        if not r:
            return None
        items = [dict(i) for i in c.execute(
            "SELECT pos, video_id, title, duration, thumbnail FROM course_items WHERE course_id=? ORDER BY pos", (course_id,))]
    d = _card(r)
    d["items"] = items
    return d


# ---------- the pack that ships inside the repository ----------

def export(path: str | None = None) -> dict:
    """Write every course (with its lectures) as gzip JSON lines: line 1 describes the pack."""
    path = path or PACK_PATH
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with _Db() as c:
        ids = [r[0] for r in c.execute("SELECT course_id FROM courses ORDER BY score DESC")]
    n = 0
    with gzip.open(path, "wt", encoding="utf-8") as f:
        f.write(json.dumps({"created": time.strftime("%Y-%m-%d %H:%M:%S"), "courses": len(ids)}) + "\n")
        for cid in ids:
            d = get(cid)
            if d:
                f.write(json.dumps(d, ensure_ascii=False) + "\n")
                n += 1
    return {"path": path, "courses": n, "kb": round(os.path.getsize(path) / 1024)}


def read(path: str | None = None) -> tuple[dict, list[dict]]:
    path = path or PACK_PATH
    if not os.path.exists(path):
        return {}, []
    with gzip.open(path, "rt", encoding="utf-8") as f:
        lines = f.read().splitlines()
    if not lines:
        return {}, []
    return json.loads(lines[0]), [json.loads(x) for x in lines[1:] if x.strip()]


def load_if_needed(path: str | None = None) -> int:
    """Called at startup: put the packed courses into the database unless this exact pack is already loaded."""
    meta, rows = read(path)
    if not rows:
        return 0
    stamp = f"{meta.get('created', '')}:{len(rows)}"
    if catalog.get_state("coursepack") == stamp:
        return 0
    for d in rows:
        items = d.pop("items", [])
        save(d, items)
    catalog.set_state("coursepack", stamp)
    return len(rows)

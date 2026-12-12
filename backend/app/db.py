"""SQLite storage: cached searches, results for the home feed, and user feedback."""

import json
import sqlite3
import time
from contextlib import contextmanager

from .config import get_settings

SCHEMA = """
CREATE TABLE IF NOT EXISTS searches (
  query TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  created_at REAL NOT NULL,
  hits INTEGER NOT NULL DEFAULT 1,
  last_hit REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  video_id TEXT NOT NULL,
  query TEXT NOT NULL,
  solved INTEGER NOT NULL,
  created_at REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS feedback_video ON feedback(video_id);
CREATE TABLE IF NOT EXISTS feed (
  video_id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  updated_at REAL NOT NULL
);
"""


@contextmanager
def conn():
    c = sqlite3.connect(get_settings().db_path)
    c.row_factory = sqlite3.Row
    try:
        c.executescript(SCHEMA)
        yield c
        c.commit()
    finally:
        c.close()


def norm(q: str) -> str:
    return " ".join(q.lower().split())


def get_cached(query: str, ttl: float | None = None) -> dict | None:
    if ttl is None:
        ttl = get_settings().cache_ttl_hours * 3600
    with conn() as c:
        row = c.execute("SELECT * FROM searches WHERE query=?", (norm(query),)).fetchone()
        if not row or time.time() - row["created_at"] > ttl:
            return None
        c.execute(
            "UPDATE searches SET hits=hits+1, last_hit=? WHERE query=?", (time.time(), norm(query))
        )
        return json.loads(row["payload"])


def save_search(query: str, payload: dict) -> None:
    now = time.time()
    with conn() as c:
        c.execute(
            "INSERT INTO searches(query,payload,created_at,hits,last_hit) VALUES(?,?,?,1,?) "
            "ON CONFLICT(query) DO UPDATE SET payload=excluded.payload, created_at=excluded.created_at, "
            "last_hit=excluded.last_hit",
            (norm(query), json.dumps(payload), now, now),
        )


def recent_searches(limit: int = 30) -> list[dict]:
    with conn() as c:
        rows = c.execute(
            "SELECT query, payload, hits, last_hit FROM searches ORDER BY hits DESC, last_hit DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [
        {"query": r["query"], "hits": r["hits"], "payload": json.loads(r["payload"])} for r in rows
    ]


def add_feedback(video_id: str, query: str, solved: bool) -> None:
    with conn() as c:
        c.execute(
            "INSERT INTO feedback(video_id,query,solved,created_at) VALUES(?,?,?,?)",
            (video_id, norm(query), 1 if solved else 0, time.time()),
        )


def feedback_counts(video_ids: list[str]) -> dict[str, tuple[int, int]]:
    """Return {video_id: (solved_yes, solved_no)}."""
    if not video_ids:
        return {}
    marks = ",".join("?" for _ in video_ids)
    with conn() as c:
        rows = c.execute(
            f"SELECT video_id, SUM(solved) AS y, COUNT(*)-SUM(solved) AS n FROM feedback "
            f"WHERE video_id IN ({marks}) GROUP BY video_id",
            video_ids,
        ).fetchall()
    return {r["video_id"]: (int(r["y"] or 0), int(r["n"] or 0)) for r in rows}


def export_snapshot(path: str) -> int:
    """Write every cached search to a JSON file you can commit and ship with the app."""
    import os

    rows = recent_searches(10_000)
    data = [{"query": r["query"], "hits": r["hits"], "payload": r["payload"]} for r in rows]
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    feed, _ = load_feed()
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"version": 2, "searches": data, "feed": feed}, f, ensure_ascii=False, indent=1)
    return len(data)


def import_snapshot(path: str) -> int:
    """Load a snapshot into an empty cache. Does nothing if searches already exist."""
    import gzip
    import os

    gz = path + ".gz"  # a compressed copy (data/snapshot.json.gz) wins when it exists, so big snapshots can ship
    src = gz if os.path.exists(gz) else path
    if not os.path.exists(src):
        return 0
    with (gzip.open(src, "rt", encoding="utf-8") if src.endswith(".gz") else open(src, encoding="utf-8")) as f:
        data = json.load(f)
    if not load_feed()[0] and data.get("feed"):
        save_feed(data["feed"])
    with conn() as c:
        if c.execute("SELECT COUNT(*) FROM searches").fetchone()[0] > 0:
            return 0
    now = time.time()
    n = 0
    with conn() as c:
        for item in data.get("searches", []):
            c.execute(
                "INSERT OR IGNORE INTO searches(query,payload,created_at,hits,last_hit) VALUES(?,?,?,?,?)",
                (norm(item["query"]), json.dumps(item["payload"]), now, int(item.get("hits", 1)), now),
            )
            n += 1
    return n


def save_feed(videos: list[dict], prune_days: float | None = None) -> None:
    """Add or update feed videos (each item is a VideoResult dict plus 'categories').

    Existing videos stay, so a partial refresh never shrinks the feed. With prune_days set,
    videos that no refresh has touched for that long are dropped.
    """
    now = time.time()
    with conn() as c:
        for v in videos:
            c.execute(
                "INSERT INTO feed(video_id,payload,updated_at) VALUES(?,?,?) "
                "ON CONFLICT(video_id) DO UPDATE SET payload=excluded.payload, updated_at=excluded.updated_at",
                (v["video_id"], json.dumps(v), now),
            )
        if prune_days is not None:
            c.execute("DELETE FROM feed WHERE updated_at < ?", (now - prune_days * 86400,))


def feed_item(video_id: str) -> dict | None:
    """One stored feed video (with its evidence), or None."""
    with conn() as c:
        row = c.execute("SELECT payload FROM feed WHERE video_id=?", (video_id,)).fetchone()
    return json.loads(row["payload"]) if row else None


def feed_stamp() -> tuple[int, float]:
    """(how many videos the stored feed has, when it was last updated): a cheap check that reads no payloads."""
    with conn() as c:
        n, t = c.execute("SELECT COUNT(*), MAX(updated_at) FROM feed").fetchone()
    return n, float(t or 0.0)


def load_feed() -> tuple[list[dict], float]:
    """Return (videos, updated_at). updated_at is 0 when the feed is empty."""
    with conn() as c:
        rows = c.execute("SELECT payload, updated_at FROM feed").fetchall()
    if not rows:
        return [], 0.0
    return [json.loads(r["payload"]) for r in rows], max(r["updated_at"] for r in rows)

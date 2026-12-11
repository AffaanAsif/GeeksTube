"""Offline collector: every YouTube video that people recommend in the full Hacker News archive.

This reads the public archive (open-index/hacker-news on Hugging Face, every story and comment since 2007),
keeps the comments and stories that link a YouTube video, counts how many different people recommend each
video, looks the videos up on YouTube, and stores them in the home feed.

Run it on your own computer (the first run downloads a lot of text, so give it a few hours):

    pip install duckdb
    python -m app.hnarchive --export                  # everything with 2+ different people
    python -m app.hnarchive --min-people 3 --export   # stricter
    python -m app.hnarchive --years 2023 2024         # try a couple of years first

Progress is saved per year in data/hn_links/, so if it stops you can run the same command again and it
carries on where it left off.
"""

import argparse
import asyncio
import json
import os
import re
import sys
from collections import defaultdict

from . import db, feed, ranking
from .config import get_settings
from .extract import snippet_around, strip_html, video_from_url, videos_in_text
from .ingest import MIN_SECONDS
from .models import Mention
from .sources import youtube

ARCHIVE = "hf://datasets/open-index/hacker-news/data/{year}/*.parquet"
CACHE_DIR = os.path.join("data", "hn_links")
FIRST_YEAR = 2006
CHUNK = 100
MIN_OWN_TEXT = 60  # a comment needs this much text besides the link, so bare link drops are skipped


def _con():
    try:
        import duckdb
    except ImportError:
        sys.exit("Please run:  pip install duckdb   and then run this again.")
    con = duckdb.connect()
    try:
        con.execute("INSTALL httpfs")
    except Exception:
        pass
    con.execute("LOAD httpfs")
    return con


def _pull_year(con, year: int, log) -> str:
    """Save every row of this year that links YouTube into a small local file (skipped if it already exists)."""
    os.makedirs(CACHE_DIR, exist_ok=True)
    path = os.path.join(CACHE_DIR, f"{year}.jsonl")
    if os.path.exists(path):
        return path
    src = ARCHIVE.format(year=year)
    try:
        cols = {r[0] for r in con.execute(f"DESCRIBE SELECT * FROM read_parquet('{src}')").fetchall()}
    except Exception as e:  # no files for that year yet
        log(f"  {year}: nothing found ({str(e)[:80]})")
        open(path, "w").close()
        return path
    want = [c for c in ("id", "by", "text", "url", "title", "score", "type", "dead", "deleted") if c in cols]
    if "id" not in want or not ("text" in want or "url" in want):
        sys.exit(f"The archive columns look different from what I expected: {sorted(cols)}. Send me this list.")
    conds = []
    if "text" in want:
        conds.append("text ILIKE '%youtu%'")
    if "url" in want:
        conds.append("url ILIKE '%youtu%'")
    where = "(" + " OR ".join(conds) + ")"
    for flag in ("dead", "deleted"):
        if flag in want:
            where += f" AND coalesce({flag}, false) = false"
    sel = ", ".join(f'"{c}"' for c in want)
    rows = con.execute(f"SELECT {sel} FROM read_parquet('{src}') WHERE {where}").fetchall()
    tmp = path + ".part"
    with open(tmp, "w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(dict(zip(want, r)), ensure_ascii=False, default=str) + "\n")
    os.replace(tmp, path)
    log(f"  {year}: {len(rows)} rows link YouTube")
    return path


def _mentions(paths: list[str]) -> tuple[list[Mention], dict[str, set[str]]]:
    """Turn the saved rows into one Mention per (comment, video), and note who recommended each video."""
    mentions: list[Mention] = []
    people: dict[str, set[str]] = defaultdict(set)
    for path in paths:
        with open(path, encoding="utf-8") as f:
            for line in f:
                r = json.loads(line)
                rid, who = r.get("id"), (r.get("by") or "").lower()
                if not rid or not who:
                    continue
                text, url, title = r.get("text") or "", r.get("url") or "", r.get("title") or ""
                found: list[tuple[str, int | None]] = []
                if url:  # a story that is itself a YouTube link
                    v = video_from_url(url)
                    if v:
                        found.append(v)
                    own = title
                else:
                    own = re.sub(r"https?://\S+", " ", strip_html(text))
                    if len(own.strip()) < MIN_OWN_TEXT:
                        continue
                if text:
                    found += videos_in_text(text)
                score = int(r.get("score") or 0) if str(r.get("score") or "0").lstrip("-").isdigit() else 0
                seen = set()
                for vid, start in found:
                    if vid in seen:
                        continue
                    seen.add(vid)
                    people[vid].add(who)
                    mentions.append(Mention(
                        video_id=vid, start=start, source="hackernews", community="Hacker News",
                        thread_id=f"hn:{rid}", thread_url=f"https://news.ycombinator.com/item?id={rid}",
                        votes=max(score, 0), snippet=snippet_around(own or text),
                    ))
    return mentions, people


async def _store(s, mentions, people, min_people: int, limit: int, log) -> dict:
    keep = {v for v, who in people.items() if len(who) >= min_people}
    mentions = [m for m in mentions if m.video_id in keep]
    agg = ranking.aggregate(mentions)
    ranked = sorted(agg, key=lambda v: (len(people[v]), agg[v]["threads"], agg[v]["upvotes"]), reverse=True)[:limit]
    known = {v["video_id"] for v in db.load_feed()[0]}
    stats = {"videos_with_links": len(people), "recommended_by_enough_people": len(keep),
             "candidates": len(ranked), "stored": 0, "already_had": 0, "dropped_short": 0,
             "not_found_on_youtube": 0}
    for i in range(0, len(ranked), CHUNK):
        chunk = ranked[i:i + CHUNK]
        fresh = [v for v in chunk if v not in known]
        stats["already_had"] += len(chunk) - len(fresh)
        info = await youtube.details(fresh, s) if fresh else {}
        batch = []
        for vid in fresh:
            d = info.get(vid)
            if not d:
                stats["not_found_on_youtube"] += 1
                continue
            if d["duration"] and d["duration"] < MIN_SECONDS:
                stats["dropped_short"] += 1
                continue
            batch.append(feed._to_item(vid, agg[vid], d))
        if batch:
            db.save_feed(batch)
            stats["stored"] += len(batch)
        if (i // CHUNK) % 10 == 0 or i + CHUNK >= len(ranked):
            log(f"  looked up {min(i + CHUNK, len(ranked))}/{len(ranked)}, stored {stats['stored']} new videos")
    return stats


def main() -> None:
    p = argparse.ArgumentParser(description="Collect every video recommended in the Hacker News archive.")
    p.add_argument("--min-people", type=int, default=2, help="different people who must recommend a video (default 2)")
    p.add_argument("--limit", type=int, default=30000, help="most videos to keep (default 30000)")
    p.add_argument("--years", type=int, nargs="*", help="only these years (a quick test)")
    p.add_argument("--export", action="store_true", help="write data/snapshot.json when done (this is what ships)")
    a = p.parse_args()
    s = get_settings()
    if not s.has_youtube:
        print("note: no YOUTUBE_API_KEY, so video details come from oEmbed (much slower, no lengths).")
    from datetime import datetime
    years = a.years or list(range(FIRST_YEAR, datetime.now().year + 1))
    con = _con()
    print(f"Reading the Hacker News archive for {len(years)} years (saved per year, safe to stop and re-run)...")
    paths = [_pull_year(con, y, print) for y in years]
    mentions, people = _mentions(paths)
    print(f"{len(mentions)} recommendations of {len(people)} different videos found. Looking them up on YouTube...")
    stats = asyncio.run(_store(s, mentions, people, a.min_people, a.limit, print))
    print(json.dumps(stats, indent=2))
    if a.export:
        db.export_snapshot(s.snapshot_path)
        print(f"wrote {s.snapshot_path}: upload it so the website ships these videos.")


if __name__ == "__main__":
    main()

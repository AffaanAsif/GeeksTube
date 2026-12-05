"""The curated video pack: a few thousand of the best videos saved as one file inside the repository.

Why: on a free host the disk is wiped on every restart, so a database that only lives on that disk
starts empty again and again. A file in the repository is part of every deploy, so the server loads it
at startup and is full from the first second. You build the pack on your own computer, where the
YouTube key and quota are, then commit it:

    python -m app.seedpack build        # one day of crawling, then the pack (the easy way)

or step by step, over several days, for a bigger pack:

    python -m app.ingest --budget 9500                  # crawl channels (repeat on a few days; it resumes)
    python -m app.ingest --only search --search-budget 9500
    python -m app.seedpack export --limit 30000 --shorts 3000
    python -m app.seedpack info

The file is gzip-compressed JSON lines. Line 1 describes the pack, every other line is one video.
"""

import argparse
import gzip
import json
import sqlite3
import time
from collections import defaultdict
from pathlib import Path

from . import catalog
from .config import get_settings

DEFAULT_PATH = "data/catalog.seed.jsonl.gz"
KEEP = (
    "video_id", "title", "channel", "description", "topics", "duration", "published", "thumbnail",
    "level", "course", "free_course", "source", "views", "likes", "score",
)


def _norm(text: str) -> str:
    return " ".join((text or "").lower().split())


def pick(rows: list[dict], limit: int, shorts: int = 0, min_views: int = 2000, per_channel: int | None = None,
         open_share: float = 0.15) -> list[dict]:
    """Choose the best videos: highest score first, at most per_channel from one channel, no duplicates.

    YouTube videos need min_views. Videos from platforms with no view count (PeerTube, Internet Archive)
    may fill at most open_share of the list, so they add variety without pushing out the proven videos.
    """
    per_channel = per_channel or max(40, limit // 50)
    seen: set[tuple[str, str]] = set()
    used: dict[str, int] = defaultdict(int)
    out: list[dict] = []
    longs = sorted((r for r in rows if r["duration"] == 0 or r["duration"] > catalog.SHORT_MAX + 60), key=lambda r: -r["score"])
    open_cap = int(limit * open_share)
    open_n = 0
    for r in longs:
        if len(out) >= limit:
            break
        is_open = r["platform"] != "youtube"
        if not is_open and r["views"] < min_views:
            continue
        if is_open and open_n >= open_cap:
            continue
        key = (_norm(r["title"]), _norm(r["channel"]))
        if key in seen or used[r["channel"]] >= per_channel:
            continue
        seen.add(key)
        used[r["channel"]] += 1
        open_n += is_open
        out.append(r)
    if shorts:
        short_used: dict[str, int] = defaultdict(int)
        n = 0
        for r in sorted((r for r in rows if 0 < r["duration"] <= catalog.SHORT_MAX and r["platform"] == "youtube"),
                        key=lambda r: -r["score"]):
            if n >= shorts:
                break
            key = (_norm(r["title"]), _norm(r["channel"]))
            if key in seen or short_used[r["channel"]] >= 40 or r["views"] < min_views * 5:
                continue
            seen.add(key)
            short_used[r["channel"]] += 1
            n += 1
            out.append(r)
    return out


def _slim(r: dict, desc_chars: int) -> dict:
    d = {k: r[k] for k in KEEP if k in r}
    d["description"] = (d.get("description") or "")[:desc_chars]
    if d.get("thumbnail", "").endswith(f"/vi/{d['video_id']}/mqdefault.jpg"):
        d["thumbnail"] = ""  # the default picture is rebuilt from the id, which keeps the file small
    return {k: v for k, v in d.items() if v not in ("", 0, None, False)} | {"video_id": d["video_id"], "title": d["title"]}


def export(path: str = DEFAULT_PATH, limit: int = 30000, shorts: int = 3000, min_views: int = 2000,
           per_channel: int | None = None, desc_chars: int = 240) -> dict:
    """Pick the best videos from the local catalog and write the pack. Returns a short report."""
    with catalog.conn() as c:
        c.row_factory = sqlite3.Row
        rows = [dict(r) for r in c.execute("SELECT * FROM videos")]
    chosen = pick(rows, limit, shorts, min_views, per_channel)
    out = Path(path)
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp = out.with_suffix(out.suffix + ".tmp")
    meta = {"meta": {"created": time.strftime("%Y-%m-%d %H:%M:%S"), "count": len(chosen)}}
    with gzip.open(tmp, "wt", encoding="utf-8", compresslevel=9) as f:
        f.write(json.dumps(meta) + "\n")
        for r in chosen:
            f.write(json.dumps(_slim(r, desc_chars), ensure_ascii=False, separators=(",", ":")) + "\n")
    tmp.replace(out)
    mb = round(out.stat().st_size / 1e6, 1)
    channels = len({r["channel"] for r in chosen})
    return {"file": str(out), "videos": len(chosen), "channels": channels, "megabytes": mb,
            "warning": "over 25 MB: GitHub's web upload will refuse it; export again with a smaller --limit" if mb > 24 else None}


def read(path: str = DEFAULT_PATH) -> tuple[dict, list[dict]]:
    """(meta, videos) from a pack file. Missing or damaged files give ({}, [])."""
    p = Path(path)
    if not p.is_file():
        return {}, []
    meta, rows = {}, []
    try:
        with gzip.open(p, "rt", encoding="utf-8") as f:
            for line in f:
                d = json.loads(line)
                if "meta" in d:
                    meta = d["meta"]
                    continue
                if not d.get("thumbnail") and d.get("video_id"):
                    d["thumbnail"] = f"https://i.ytimg.com/vi/{d['video_id']}/mqdefault.jpg"
                rows.append(d)
    except (OSError, ValueError, EOFError):
        return {}, []
    return meta, rows


def load_if_needed(path: str | None = None) -> int:
    """Called at startup. Adds the pack's videos to the catalog unless this exact pack is already loaded.

    On a free host the database is empty after every restart, so the pack is loaded each time; on a server
    with a real disk it is loaded once, and again only when you commit a newer pack. Returns videos added.
    """
    path = path or get_settings().seed_path
    meta, rows = read(path)
    if not rows:
        return 0
    stamp = f"{meta.get('created', '')}:{len(rows)}"
    if catalog.get_state("seedpack") == stamp:
        return 0
    added = catalog.bulk_load(rows)
    catalog.set_state("seedpack", stamp)
    return added


async def _build(s, out: str, limit: int, shorts: int) -> dict:
    """Everything in one go: crawl what fits in one day of YouTube quota, then write the pack."""
    from . import ingest
    problem = await ingest.check_key(s)
    if problem:
        if "quota" in problem.lower():
            raise SystemExit(
                "YouTube says today's free quota (10,000 units) is already used up, so nothing was collected:\n  " + problem +
                "\n\nThe quota comes back every day at 1:00 PM Pakistan time (midnight in California). Run the same command "
                "after that. Or make a new project in the Google Cloud console, enable 'YouTube Data API v3' there, create a key "
                "and put it in .env: every project has its own 10,000 units. Also stop other things from using this key "
                "(AUTO_INGEST on Render, the GitHub 'Refresh video catalog' workflow).")
        raise SystemExit(
            "The YouTube key does not work, so nothing was collected:\n  " + problem +
            "\n\nFix it in the Google Cloud console (APIs & Services): enable 'YouTube Data API v3' for the key's project, "
            "and set the key's restrictions to 'None' (or allow this API and no website/IP limit). Then run the command again.")
    print("YouTube key works.", flush=True)
    retry = catalog.clear_failed_channels()
    if retry:
        print(f"{retry} channels marked as failed by an earlier run will be tried again.", flush=True)
    sd = ingest.seeds()
    report: dict = {}
    steps = (
        ("channels", lambda: ingest.ingest_youtube(s, 3200, 10, sd["channels"])),   # newest 500 videos of each channel
        ("shorts", lambda: ingest.ingest_shorts(s, 600, 2, sd["channels"])),
        ("search", lambda: ingest.ingest_search(s, 5800, sd["topics"])),            # most-viewed course per topic
        ("peertube", lambda: ingest.ingest_open("peertube", s, sd["topics"], 2)),   # free, no quota
        ("archive", lambda: ingest.ingest_open("archive", s, sd["topics"], 2)),
    )
    for name, step in steps:
        print(f"[{name}] working...", flush=True)
        try:
            report[name] = await step()
        except Exception as e:  # one failing source must not lose the others
            report[name] = {"error": repr(e)}
        r = report[name]
        print(f"[{name}] done: {r.get('videos', 0)} new videos, {r.get('units', 0)} quota units"
              + (f", problems: {r.get('errors') or r.get('error')}" if r.get("errors") or r.get("error") else ""), flush=True)
    report["pack"] = export(out, limit, shorts)
    return report


def main() -> None:
    p = argparse.ArgumentParser(description="Build or inspect the curated video pack.")
    sub = p.add_subparsers(dest="cmd", required=True)
    e = sub.add_parser("export", help="write the best videos of the local catalog to the pack file")
    e.add_argument("--out", default=DEFAULT_PATH)
    e.add_argument("--limit", type=int, default=30000, help="long videos to keep")
    e.add_argument("--shorts", type=int, default=3000, help="short videos to keep")
    e.add_argument("--min-views", type=int, default=2000, help="a YouTube video needs at least this many views")
    e.add_argument("--per-channel", type=int, help="most videos from one channel (default: limit/50, at least 40)")
    b = sub.add_parser("build", help="crawl (one day of quota) and write the pack, in one command")
    b.add_argument("--out", default=DEFAULT_PATH)
    b.add_argument("--limit", type=int, default=30000)
    b.add_argument("--shorts", type=int, default=3000)
    i = sub.add_parser("info", help="show what is in the local catalog and in the pack file")
    i.add_argument("--file", default=DEFAULT_PATH)
    a = p.parse_args()
    if a.cmd == "build":
        import asyncio
        s = get_settings()
        if not s.has_youtube:
            raise SystemExit("Put YOUTUBE_API_KEY=your_key in backend/.env first.")
        print(json.dumps(asyncio.run(_build(s, a.out, a.limit, a.shorts))["pack"], indent=2))
    elif a.cmd == "export":
        print(json.dumps(export(a.out, a.limit, a.shorts, a.min_views, a.per_channel), indent=2))
    else:
        meta, rows = read(a.file)
        print(json.dumps({"catalog": catalog.stats(), "pack": {**meta, "read": len(rows)}}, indent=2))


if __name__ == "__main__":
    main()

"""Fill the video catalog in the background. Resumable, quota-aware, safe to stop at any time.

    python -m app.ingest --budget 9000          # YouTube channels + PeerTube + Internet Archive
    python -m app.ingest --only peertube        # free sources only, no key needed
    python -m app.ingest --prune-days 30        # remove videos not refreshed in 30 days

Progress is stored in the database, so the next run continues where this one stopped.
YouTube quota: 10,000 units a day by default. One page of 50 videos costs 2 units.
"""

import argparse
import asyncio
import json
import time
from pathlib import Path

from . import catalog, platforms, relevance
from .config import Settings, get_settings
from .sources import archive, peertube, yt_channels

SEEDS = Path(__file__).resolve().parent / "seeds.json"
MIN_SECONDS = 240
PAGE_COST = 2  # playlistItems.list (1) + videos.list (1)
YT_REFRESH = 2 * 86400    # a finished channel is re-checked for new uploads every 2 days (one page, 2 units)
OPEN_REFRESH = 7 * 86400  # a finished PeerTube / Archive topic is crawled again after a week


def seeds() -> dict:
    return json.loads(SEEDS.read_text(encoding="utf-8"))


def _keep(v: dict) -> bool:
    return not v["duration"] or v["duration"] >= MIN_SECONDS


async def ingest_youtube(s: Settings, budget: int, max_pages: int, channels: list[str]) -> dict:
    """Crawl channel uploads. Returns {'videos': new, 'units': used, 'channels': done, 'errors': [...]}."""
    out = {"videos": 0, "units": 0, "channels": 0, "errors": []}
    if not s.has_youtube:
        out["errors"].append("no YOUTUBE_API_KEY: YouTube channels skipped")
        return out
    for handle in channels:
        if out["units"] + PAGE_COST > budget:
            break
        key = f"yt:{handle.lower()}"
        st = json.loads(catalog.get_state(key) or "{}")
        if st.get("done"):
            if st.get("failed") or not st.get("playlist") or time.time() - st.get("at", 0) < YT_REFRESH:
                continue
            try:  # the channel is fully crawled: just look at its newest page for new uploads
                vids, _ = await yt_channels.page(st["playlist"], s, None)
            except Exception as e:
                out["errors"].append(f"{handle}: {e}")
                continue
            out["units"] += PAGE_COST
            out["videos"] += catalog.upsert([v for v in vids if _keep(v)], source=f"yt:{handle}")
            st["at"] = time.time()
            catalog.set_state(key, json.dumps(st))
            continue
        if not st.get("playlist"):
            out["units"] += 1
            pl = await yt_channels.uploads_playlist(handle, s)
            if not pl:
                out["errors"].append(f"could not resolve {handle}")
                catalog.set_state(key, json.dumps({"done": True, "failed": True}))
                continue
            st = {"playlist": pl, "token": None, "done": False}
        pages = 0
        while pages < max_pages and out["units"] + PAGE_COST <= budget:
            try:
                vids, token = await yt_channels.page(st["playlist"], s, st.get("token"))
            except Exception as e:  # quota exhausted or a transient error: stop, keep progress
                out["errors"].append(f"{handle}: {e}")
                catalog.set_state(key, json.dumps(st))
                return out
            out["units"] += PAGE_COST
            pages += 1
            out["videos"] += catalog.upsert([v for v in vids if _keep(v)], source=f"yt:{handle}")
            st["token"] = token
            if not token:
                st["done"], st["at"] = True, time.time()
                out["channels"] += 1
                break
        catalog.set_state(key, json.dumps(st))
    return out


async def ingest_shorts(s: Settings, budget: int, max_pages: int, channels: list[str]) -> dict:
    """Shorts from each channel's Shorts playlist ('UUSH' + channel id). Same cost as normal pages."""
    out = {"videos": 0, "units": 0, "channels": 0, "errors": []}
    if not s.has_youtube:
        out["errors"].append("no YOUTUBE_API_KEY: shorts skipped")
        return out
    for handle in channels:
        if out["units"] + PAGE_COST > budget:
            break
        key = f"ys:{handle.lower()}"
        st = json.loads(catalog.get_state(key) or "{}")
        if st.get("done"):
            if st.get("failed") or not st.get("playlist") or time.time() - st.get("at", 0) < YT_REFRESH:
                continue
            try:
                vids, _ = await yt_channels.page(st["playlist"], s, None)
            except Exception:
                continue
            out["units"] += PAGE_COST
            out["videos"] += catalog.upsert([v for v in vids if 0 < v["duration"] <= catalog.SHORT_MAX], source=f"short:{handle}")
            st["at"] = time.time()
            catalog.set_state(key, json.dumps(st))
            continue
        if not st.get("playlist"):
            out["units"] += 1
            pl = await yt_channels.uploads_playlist(handle, s)
            if not pl or not pl.startswith("UU"):
                catalog.set_state(key, json.dumps({"done": True, "failed": True}))
                continue
            st = {"playlist": "UUSH" + pl[2:], "token": None, "done": False}
        pages = 0
        while pages < max_pages and out["units"] + PAGE_COST <= budget:
            try:
                vids, token = await yt_channels.page(st["playlist"], s, st.get("token"))
            except Exception as e:  # no Shorts playlist for this channel, or quota: remember and move on
                out["errors"].append(f"{handle}: {e}")
                st["done"] = "404" in str(e) or st.get("done", False)
                break
            out["units"] += PAGE_COST
            pages += 1
            keep = [v for v in vids if 0 < v["duration"] <= catalog.SHORT_MAX]
            out["videos"] += catalog.upsert(keep, source=f"short:{handle}")
            st["token"] = token
            if not token:
                st["done"], st["at"] = True, time.time()
                out["channels"] += 1
                break
        catalog.set_state(key, json.dumps(st))
    return out


async def ingest_open(kind: str, s: Settings, topics: list[str], max_pages: int) -> dict:
    """PeerTube or Internet Archive, per topic. Free, so no budget; limited only by max_pages."""
    out = {"videos": 0, "requests": 0, "errors": []}
    for topic in topics:
        toks = relevance.core_tokens(topic)
        jobs = [(c, f"pt:{topic}:{c}") for c in peertube.CATEGORIES] if kind == "peertube" else [(None, f"ia:{topic}")]
        for cat, key in jobs:
            st = json.loads(catalog.get_state(key) or "{}")
            if st.get("done") and time.time() - st.get("at", 0) < OPEN_REFRESH:
                continue
            if st.get("done"):  # a week old: crawl this topic again for new uploads
                st = {}
            pos = int(st.get("pos", 0))
            for _ in range(max_pages):
                if kind == "peertube":
                    vids, total = await peertube.search(topic, start=pos, category=cat)
                    step, done = 50, lambda p: p >= min(total, 1000)
                else:
                    vids, total = await archive.search(topic, page=pos + 1)
                    step, done = 1, lambda p: p * 100 >= min(total, 2000)
                out["requests"] += 1
                good = [dict(v, topics=topic) for v in vids
                        if _keep(v) and relevance.is_relevant(toks, f"{v['title']} {v['channel']}")]
                out["videos"] += catalog.upsert(good, source=f"{kind}:{topic}")
                pos += step
                if not vids or done(pos):
                    st["done"], st["at"] = True, time.time()
                    break
            st["pos"] = pos
            catalog.set_state(key, json.dumps(st))
    return out


async def run(s: Settings, budget: int = 9000, max_pages: int = 10, only: str | None = None,
              topics: list[str] | None = None, channels: list[str] | None = None) -> dict:
    sd = seeds()
    channels = channels if channels is not None else sd["channels"]
    topics = topics if topics is not None else sd["topics"]
    report: dict = {}
    t0 = time.time()
    if only in (None, "youtube"):
        report["youtube"] = await ingest_youtube(s, budget, max_pages, channels)
    if only in (None, "shorts"):
        report["shorts"] = await ingest_shorts(s, max(budget // 4, 200), 2, channels)
    if only in (None, "peertube"):
        report["peertube"] = await ingest_open("peertube", s, topics, max_pages)
    if only in (None, "archive"):
        report["archive"] = await ingest_open("archive", s, topics, max_pages)
    if only in (None, "feed"):  # videos Hacker News recommends, the HackerTube-style feed
        from . import feed
        try:
            report["feed"] = {"stored": await feed.refresh(s)}
        except Exception as e:
            report["feed"] = {"error": repr(e)}
    report["seconds"] = round(time.time() - t0, 1)
    report["catalog"] = catalog.stats()
    return report


def main() -> None:
    p = argparse.ArgumentParser(description="Fill the GeeksTube video catalog.")
    p.add_argument("--budget", type=int, default=9000, help="YouTube quota units to spend this run")
    p.add_argument("--max-pages", type=int, default=10, help="pages per channel/topic per run")
    p.add_argument("--only", choices=["youtube", "shorts", "peertube", "archive", "feed"])
    p.add_argument("--topic", action="append", help="ingest only these topics (repeatable)")
    p.add_argument("--prune-days", type=float, help="delete videos not refreshed for this many days")
    a = p.parse_args()
    s = get_settings()
    if a.prune_days:
        print("pruned", catalog.prune_stale(a.prune_days))
    print(json.dumps(asyncio.run(run(s, a.budget, a.max_pages, a.only, a.topic)), indent=2))


if __name__ == "__main__":
    main()

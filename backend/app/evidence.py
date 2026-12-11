"""Offline collector: which videos do people recommend, topic by topic.

Run it on your own computer (it can take a few hours for every topic), then ship the result:

    python -m app.evidence --export                 # every topic in seeds.json, then write data/snapshot.json
    python -m app.evidence --topics 20              # a quick try with the first 20 topics
    python -m app.evidence --topic "linux hacking"  # your own topic (repeat the flag for more)

For each topic it asks Hacker News (stories and comments), Stack Exchange, Lobsters, Lemmy, Discourse
forums, GitHub awesome lists and (when keys are set) Reddit which YouTube videos people point learners to.
Videos are counted by the number of distinct threads that recommend them, then looked up in bulk
(1 YouTube quota unit per 50 videos, so quota is not the limit) and saved to the home feed.
Only the topic-relevant, long-enough videos are kept.
"""

import argparse
import asyncio
import json

from . import db, feed, ranking, relevance
from .config import Settings, get_settings
from .ingest import MIN_SECONDS, seeds
from .models import Mention
from .sources import communities, hackernews, reddit, stackexchange, youtube

QUERIES = ("{t}", "learn {t}")  # two wordings per topic find different threads
WIDE_QUERIES = QUERIES + ("{t} tutorial", "best {t} course", "{t} for beginners", "{t} crash course",
                          "how to learn {t}", "{t} resources")  # --wide: more wordings find many more threads
CHUNK = 100
_queries = QUERIES
CALL_TIMEOUT = 45  # seconds a single topic query may take before it is skipped


async def _topic_mentions(topic: str, s: Settings, sem: asyncio.Semaphore) -> list[Mention]:
    """Everything the communities say about one topic. Never raises; a slow or blocked source adds nothing."""
    out: list[Mention] = []
    async with sem:
        for template in _queries:
            q = template.format(t=topic)
            try:
                got = await asyncio.wait_for(asyncio.gather(
                    reddit.search(q, s), stackexchange.search(q, s), hackernews.search(q, s),
                    hackernews.search_stories(q, s), communities.all_open(q, s), return_exceptions=True,
                ), CALL_TIMEOUT)
            except asyncio.TimeoutError:
                continue
            out += [m for batch in got if isinstance(batch, list) for m in batch]
    return out


def _fits(topics: set[str], d: dict) -> bool:
    """True when the video is really about at least one of the topics it was recommended for."""
    text = f"{d['title']} {d['channel']}"
    return any(relevance.is_relevant(relevance.core_tokens(t), text) for t in topics)


async def collect(s: Settings, topics: list[str], min_threads: int = 1, limit: int = 8000,
                  concurrency: int = 3, log=print) -> dict:
    """Gather recommendations for every topic and store the recommended videos in the home feed."""
    sem = asyncio.Semaphore(concurrency)
    topic_of: dict[str, set[str]] = {}
    mentions: list[Mention] = []
    done = 0

    async def one(topic: str) -> None:
        nonlocal done
        found = await _topic_mentions(topic, s, sem)
        for m in found:
            topic_of.setdefault(m.video_id, set()).add(topic)
        mentions.extend(found)
        done += 1
        if done % 10 == 0 or done == len(topics):
            log(f"  {done}/{len(topics)} topics, {len(mentions)} mentions so far")

    await asyncio.gather(*(one(t) for t in topics))

    agg = ranking.aggregate(mentions)
    ranked = sorted(agg, key=lambda v: (agg[v]["threads"], agg[v]["upvotes"]), reverse=True)
    ranked = [v for v in ranked if agg[v]["threads"] >= min_threads][:limit]

    known = {v["video_id"]: v for v in db.load_feed()[0]}
    stats = {"topics": len(topics), "mentions": len(mentions), "videos_found": len(agg),
             "candidates": len(ranked), "stored": 0, "dropped_short": 0, "dropped_off_topic": 0,
             "not_found_on_youtube": 0}
    for i in range(0, len(ranked), CHUNK):
        chunk = ranked[i:i + CHUNK]
        fresh = [v for v in chunk if v not in known]
        info = await youtube.details(fresh, s) if fresh else {}
        batch = []
        for vid in chunk:
            if vid in known:  # already stored: only the counts change
                d = {k: known[vid][k] for k in ("title", "channel", "duration", "thumbnail", "published")}
            elif vid in info:
                d = info[vid]
            else:
                stats["not_found_on_youtube"] += 1
                continue
            if d["duration"] and d["duration"] < MIN_SECONDS:
                stats["dropped_short"] += 1
                continue
            if not _fits(topic_of.get(vid, set()), d):
                stats["dropped_off_topic"] += 1
                continue
            batch.append(feed._to_item(vid, agg[vid], d))
        if batch:
            db.save_feed(batch)
            stats["stored"] += len(batch)
        log(f"  saved {stats['stored']} videos ({min(i + CHUNK, len(ranked))}/{len(ranked)} checked)")
    return stats


def main() -> None:
    p = argparse.ArgumentParser(description="Collect the videos people recommend, for the home feed.")
    p.add_argument("--topics", type=int, default=0, help="only the first N topics from seeds.json (0 = all)")
    p.add_argument("--topic", action="append", default=[], help="a topic of your own; repeat for more")
    p.add_argument("--min-threads", type=int, default=1, help="a video needs this many distinct threads (default 1)")
    p.add_argument("--limit", type=int, default=8000, help="most videos to keep (default 8000)")
    p.add_argument("--topics-file", help="a text file with one topic per line, added to the seeds.json topics")
    p.add_argument("--wide", action="store_true", help="eight query wordings per topic instead of two (slower, finds many more)")
    p.add_argument("--export", action="store_true", help="write data/snapshot.json when done (this is what ships)")
    a = p.parse_args()
    s = get_settings()
    topics = a.topic or seeds()["topics"]
    if a.topics:
        topics = topics[:a.topics]
    if a.topics_file:
        extra = [ln.strip() for ln in open(a.topics_file, encoding="utf-8") if ln.strip() and not ln.startswith("#")]
        topics = list(dict.fromkeys([*topics, *extra]))
    if a.wide:
        global _queries
        _queries = WIDE_QUERIES
    if not s.has_youtube:
        print("note: no YOUTUBE_API_KEY, so video details come from oEmbed (slower, no lengths).")
    print(f"Collecting recommendations for {len(topics)} topics...")
    stats = asyncio.run(collect(s, topics, a.min_threads, a.limit))
    print(json.dumps(stats, indent=2))
    if a.export:
        db.export_snapshot(s.snapshot_path)
        print(f"wrote {s.snapshot_path}: commit it so the website ships these videos.")


if __name__ == "__main__":
    main()

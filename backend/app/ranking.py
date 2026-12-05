"""Combine community evidence into one score per video."""

import math
from collections import defaultdict

from .models import Evidence, Mention


def aggregate(mentions: list[Mention]) -> dict[str, dict]:
    """Group mentions by video: distinct threads, votes, worked signals, best evidence."""
    by_video: dict[str, list[Mention]] = defaultdict(list)
    for m in mentions:
        by_video[m.video_id].append(m)

    out: dict[str, dict] = {}
    for vid, ms in by_video.items():
        threads: dict[str, list[Mention]] = defaultdict(list)
        for m in ms:
            threads[m.thread_id].append(m)

        sources: dict[str, int] = defaultdict(int)
        worked = 0
        for tid, tms in threads.items():
            sources[tms[0].source] += 1
            worked += max(m.worked_signals for m in tms)

        upvotes = sum(max(m.votes for m in tms) for tms in threads.values())
        timestamps = [m.start for m in ms if m.start is not None]
        # most common timestamp wins; ties go to the earliest
        near = None
        if timestamps:
            near = max(set(timestamps), key=lambda t: (timestamps.count(t), -t))

        best_per_thread = [max(tms, key=lambda m: (m.accepted, m.votes)) for tms in threads.values()]
        best_per_thread.sort(key=lambda m: (m.accepted, m.votes), reverse=True)
        evidence = [
            Evidence(
                source=m.source, community=m.community, votes=m.votes, snippet=m.snippet, url=m.thread_url
            )
            for m in best_per_thread[:4]
        ]
        out[vid] = {
            "threads": len(threads),
            "upvotes": upvotes,
            "worked": worked,
            "sources": dict(sources),
            "near": near,
            "evidence": evidence,
        }
    return out


def score(
    agg: dict,
    relevance: float = 0.0,
    verdict: str | None = None,
    feedback: tuple[int, int] = (0, 0),
) -> float:
    s = 2.0 * math.log1p(agg.get("threads", 0))
    s += 1.0 * math.log1p(agg.get("upvotes", 0))
    s += 1.5 * math.log1p(agg.get("worked", 0))
    s += 2.0 * relevance
    s += {"solves": 3.0, "partial": 1.0, "basics": -1.0}.get(verdict or "", 0.0)
    yes, no = feedback
    s += 0.8 * math.log1p(yes) - 0.8 * math.log1p(no)
    return round(s, 3)

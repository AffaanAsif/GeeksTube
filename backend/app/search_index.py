"""Small BM25 index over transcript windows, used to find the segment that answers a problem.

Pure Python on purpose: a video has a few hundred windows, so this is fast enough.
If you ever index millions of segments, this is the part to rewrite in C++.
"""

import math
import re
from collections import Counter

STOP = set(
    "a an and are as at be but by for from has have how i if in is it its my of on or so "
    "that the this to was what when where which who why will with you your can not do does "
    "get got just me out up we they them then there these those into about".split()
)
TOKEN_RE = re.compile(r"[a-z0-9_\-\.]+")


def tokenize(text: str) -> list[str]:
    toks = [t.strip("-._") for t in TOKEN_RE.findall(text.lower())]
    return [t for t in toks if t and t not in STOP and len(t) > 1]


class BM25:
    def __init__(self, docs: list[str], k1: float = 1.5, b: float = 0.75):
        self.k1, self.b = k1, b
        self.docs = [Counter(tokenize(d)) for d in docs]
        self.lens = [sum(c.values()) for c in self.docs]
        self.avg = (sum(self.lens) / len(self.lens)) if self.lens else 0.0
        df: Counter = Counter()
        for c in self.docs:
            df.update(c.keys())
        n = len(self.docs)
        self.idf = {t: math.log(1 + (n - f + 0.5) / (f + 0.5)) for t, f in df.items()}

    def scores(self, query: str) -> list[float]:
        q = tokenize(query)
        out = []
        for c, ln in zip(self.docs, self.lens):
            s = 0.0
            for t in q:
                f = c.get(t, 0)
                if not f:
                    continue
                denom = f + self.k1 * (1 - self.b + self.b * (ln / self.avg if self.avg else 1))
                s += self.idf.get(t, 0.0) * f * (self.k1 + 1) / denom
            out.append(s)
        return out


def make_windows(
    lines: list[dict], window: float = 40.0, stride: float = 20.0
) -> list[tuple[int, int, str]]:
    """Group transcript lines ({text,start,duration}) into overlapping windows."""
    if not lines:
        return []
    end_t = max(l["start"] + l.get("duration", 0) for l in lines)
    wins = []
    t = 0.0
    while t < end_t:
        text = " ".join(l["text"] for l in lines if t <= l["start"] < t + window)
        if text.strip():
            wins.append((int(t), int(min(t + window, end_t)), text))
        t += stride
    return wins


def best_segment(
    lines: list[dict],
    query: str,
    min_len: int = 90,
    max_len: int = 300,
    near: int | None = None,
) -> tuple[int, int, float] | None:
    """Pick the span of the transcript that best matches the query.

    If `near` (a timestamp from a forum link) is given, the span starts there.
    Returns (start, end, relevance 0..1) or None when there is no transcript.
    """
    wins = make_windows(lines)
    if not wins:
        return None
    total = wins[-1][1]
    scores = BM25([w[2] for w in wins]).scores(query)
    top = max(scores) if scores else 0.0
    rel = 0.0

    if near is not None:
        start = max(0, near - 3)
        # relevance of the window around the timestamp
        idx = min(range(len(wins)), key=lambda i: abs(wins[i][0] - near))
        rel = (scores[idx] / top) if top else 0.0
    else:
        idx = max(range(len(wins)), key=lambda i: scores[i])
        start = wins[idx][0]
        rel = 1.0 if top else 0.0

    # Grow the span while neighbouring windows stay relevant
    thresh = top * 0.35 if top else 0
    end = wins[idx][1]
    j = idx + 1
    while j < len(wins) and end - start < max_len and (scores[j] >= thresh or end - start < min_len):
        end = wins[j][1]
        j += 1
    end = min(max(end, start + min_len), total, start + max_len)
    return start, max(end, start + 30), round(rel, 3)

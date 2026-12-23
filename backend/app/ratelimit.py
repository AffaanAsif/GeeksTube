"""Per-address request limits, so nobody can drain the YouTube quota or the LLM key, or fill the database."""
import time

# path prefix -> (bucket, requests, seconds). The first match wins.
RULES = [
    ("/api/roadmaps/generate", "llm", 5, 60),
    ("/api/practice", "llm", 8, 60),
    ("/api/quiz", "llm", 8, 60),
    ("/api/explain", "llm", 6, 60),
    ("/api/run", "run", 20, 60),
    ("/api/feedback", "write", 20, 60),
    ("/api/search", "live", 20, 60),
    ("/api/resources", "live", 30, 60),
    ("/api/problems", "live", 20, 60),
    ("/api/shorts", "live", 40, 60),
]
GENERAL = ("api", 300, 60)

_hits: dict[tuple[str, str], list[float]] = {}


def client_ip(headers, peer: str | None) -> str:
    """Behind a proxy the LAST address in X-Forwarded-For is the one the proxy saw; the first can be faked by the caller."""
    xff = headers.get("x-forwarded-for", "")
    parts = [p.strip() for p in xff.split(",") if p.strip()]
    return (parts[-1] if parts else peer) or "?"


def rule_for(path: str) -> tuple[str, int, int]:
    for prefix, bucket, n, secs in RULES:
        if path.startswith(prefix):
            return bucket, n, secs
    return GENERAL


def allowed(ip: str, path: str) -> bool:
    bucket, limit, window = rule_for(path)
    now = time.time()
    key = (ip, bucket)
    h = [t for t in _hits.get(key, []) if now - t < window]
    if len(h) >= limit:
        _hits[key] = h
        return False
    h.append(now)
    _hits[key] = h
    if len(_hits) > 20000:  # keep memory bounded: drop the oldest quarter
        for k in list(_hits)[:5000]:
            _hits.pop(k, None)
    return True

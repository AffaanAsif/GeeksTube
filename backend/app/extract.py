"""Find YouTube links (and timestamps) inside forum text, and spot "this worked" replies."""

import html
import re
from urllib.parse import parse_qs, urlparse

URL_RE = re.compile(r"https?://[^\s<>\"')\]]+", re.IGNORECASE)
HREF_RE = re.compile(r'href="([^"]+)"', re.IGNORECASE)
ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
HMS_RE = re.compile(r"^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$", re.IGNORECASE)

WORKED_RE = re.compile(
    r"\b(this worked|that worked|it worked|worked for me|worked perfectly|fixed it|"
    r"fixed my|solved it|solved my|problem solved|that did it|thank you so much|"
    r"thanks,? (this|that) (helped|worked))\b",
    re.IGNORECASE,
)


def parse_timestamp(value: str | None) -> int | None:
    """Turn '90', '1m30s', '1h2m3s' or '1:02:03' into seconds."""
    if not value:
        return None
    value = value.strip()
    if ":" in value:
        parts = value.split(":")
        if all(p.isdigit() for p in parts) and 2 <= len(parts) <= 3:
            secs = 0
            for p in parts:
                secs = secs * 60 + int(p)
            return secs
        return None
    if value.isdigit():
        return int(value)
    m = HMS_RE.match(value)
    if m and any(m.groups()):
        h, mi, s = (int(g) if g else 0 for g in m.groups())
        return h * 3600 + mi * 60 + s
    return None


def video_from_url(url: str) -> tuple[str, int | None] | None:
    """Return (video_id, start_seconds) for a YouTube URL, or None."""
    try:
        u = urlparse(html.unescape(url).rstrip(".,;"))
    except ValueError:
        return None
    host = (u.hostname or "").lower().removeprefix("www.").removeprefix("m.")
    q = parse_qs(u.query)
    vid = None
    if host == "youtu.be":
        vid = u.path.strip("/").split("/")[0]
    elif host in ("youtube.com", "music.youtube.com", "youtube-nocookie.com"):
        if u.path == "/watch":
            vid = (q.get("v") or [None])[0]
        else:
            parts = [p for p in u.path.split("/") if p]
            if len(parts) >= 2 and parts[0] in ("embed", "shorts", "live", "v"):
                vid = parts[1]
    if not vid or not ID_RE.match(vid):
        return None
    start = parse_timestamp((q.get("t") or q.get("start") or [None])[0])
    if start is None and u.fragment.startswith("t="):
        start = parse_timestamp(u.fragment[2:])
    return vid, start


def videos_in_text(text: str) -> list[tuple[str, int | None]]:
    """All distinct YouTube videos linked in plain text or HTML."""
    if not text:
        return []
    urls = URL_RE.findall(text) + HREF_RE.findall(text)
    seen: dict[str, int | None] = {}
    for url in urls:
        found = video_from_url(url)
        if found and (found[0] not in seen or (seen[found[0]] is None and found[1])):
            seen[found[0]] = found[1]
    return list(seen.items())


def strip_html(text: str) -> str:
    text = re.sub(r"<[^>]+>", " ", text or "")
    return re.sub(r"\s+", " ", html.unescape(text)).strip()


def snippet_around(text: str, limit: int = 160) -> str:
    """Short readable excerpt, without the raw URL."""
    clean = re.sub(r"https?://\S+", "", strip_html(text))
    clean = re.sub(r"\s+", " ", clean).strip()
    if len(clean) <= limit:
        return clean
    cut = clean[:limit].rsplit(" ", 1)[0]
    return cut + "..."


def count_worked(texts: list[str]) -> int:
    return sum(1 for t in texts if WORKED_RE.search(t or ""))

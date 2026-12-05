"""Which website a video lives on, and how to play it.

A video id carries its platform, so one id is enough everywhere (database, URLs, history):
  YouTube      dQw4w9WgXcQ              (11 characters)
  PeerTube     pt:<host>/<uuid>         e.g. pt:framatube.org/0f1e2d3c-...
  Internet Archive  ia:<identifier>     e.g. ia:MIT6.006S20
"""

import re

_HOST = re.compile(r"^(?=.{4,253}$)([a-z0-9-]+\.)+[a-z]{2,}$")
_UUID = re.compile(r"^[A-Za-z0-9_-]{8,40}$")
_IA = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{1,120}$")


def pt_id(host: str, uuid: str) -> str | None:
    host = host.lower().strip()
    return f"pt:{host}/{uuid}" if _HOST.match(host) and _UUID.match(uuid) else None


def ia_id(identifier: str) -> str | None:
    return f"ia:{identifier}" if _IA.match(identifier or "") else None


def kind(video_id: str) -> str:
    if video_id.startswith("pt:"):
        return "peertube"
    if video_id.startswith("ia:"):
        return "archive"
    return "youtube"


def is_youtube(video_id: str) -> bool:
    return kind(video_id) == "youtube"


def _pt_parts(video_id: str) -> tuple[str, str] | None:
    host, _, uuid = video_id[3:].partition("/")
    return (host, uuid) if _HOST.match(host) and _UUID.match(uuid) else None


def embed_url(video_id: str, start: int = 0) -> str | None:
    """The address to put in an iframe, or None if the id is not valid."""
    k = kind(video_id)
    if k == "youtube":
        return f"https://www.youtube-nocookie.com/embed/{video_id}?start={start}"
    if k == "peertube":
        p = _pt_parts(video_id)
        return f"https://{p[0]}/videos/embed/{p[1]}?start={start}s" if p else None
    ident = video_id[3:]
    return f"https://archive.org/embed/{ident}" if _IA.match(ident) else None


def page_url(video_id: str) -> str | None:
    k = kind(video_id)
    if k == "youtube":
        return f"https://www.youtube.com/watch?v={video_id}"
    if k == "peertube":
        p = _pt_parts(video_id)
        return f"https://{p[0]}/w/{p[1]}" if p else None
    return f"https://archive.org/details/{video_id[3:]}"


LABEL = {"youtube": "YouTube", "peertube": "PeerTube", "archive": "Internet Archive"}

"""Curated learning paths. Each step has live searches for videos, papers and articles (so nothing points at
a video that has since been removed) plus hand-picked labs and docs.

To add or change a roadmap, edit roadmaps.json or add a file to roadmaps_extra/. See CONTRIBUTING.md.
"""

import json
from functools import lru_cache
from pathlib import Path

from . import labs

_FILE = Path(__file__).with_name("roadmaps.json")
_EXTRA = Path(__file__).with_name("roadmaps_extra")
_VIDEOS = Path(__file__).with_name("roadmap_videos.json")  # sharper YouTube searches for steps whose own was vague


@lru_cache(maxsize=1)
def _all() -> list[dict]:
    roads = json.loads(_FILE.read_text(encoding="utf-8"))
    for f in sorted(_EXTRA.glob("*.json")):  # one file per extra roadmap, so adding one never touches the others
        roads.append(json.loads(f.read_text(encoding="utf-8")))
    queries = json.loads(_VIDEOS.read_text(encoding="utf-8"))
    for r in roads:
        for st in r["steps"]:
            st["query"] = queries.get(r["slug"], {}).get(st["title"], st["query"])
    for r in roads:  # replace each step's labs with the hand-chosen list from the labs library
        r["steps"] = [labs.pick(st, r["slug"]) for st in r["steps"]]
    return roads


def listing() -> list[dict]:
    return [
        {"slug": r["slug"], "title": r["title"], "description": r["description"],
         "level": r["level"], "steps": len(r["steps"]),
         "hours": sum(st.get("hours", 0) for st in r["steps"]),
         "labs": sum(len(st.get("labs", [])) for st in r["steps"])}
        for r in _all()
    ]


def get(slug: str) -> dict | None:
    return next((r for r in _all() if r["slug"] == slug), None)

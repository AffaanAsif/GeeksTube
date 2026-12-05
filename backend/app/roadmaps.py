"""Curated learning paths. Each step has live searches for videos, papers and articles (so nothing points at
a video that has since been removed) plus hand-picked labs and docs.

To add or change a roadmap, edit roadmaps.json. See CONTRIBUTING.md.
"""

import json
from functools import lru_cache
from pathlib import Path

_FILE = Path(__file__).with_name("roadmaps.json")


@lru_cache(maxsize=1)
def _all() -> list[dict]:
    return json.loads(_FILE.read_text(encoding="utf-8"))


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

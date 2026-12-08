"""Curated GitHub repositories for learning. The list lives in repos.json (edit it, see CONTRIBUTING.md).

Every entry records its license. Only repos with an open license (MIT, CC0, CC-BY, CC-BY-SA, BSD, Apache)
have "inline" set, which lets the site show their README on our page. The others show a card and a link only.
"""

import json
from functools import lru_cache
from pathlib import Path

_FILE = Path(__file__).with_name("repos.json")


@lru_cache(maxsize=1)
def _all() -> list[dict]:
    return json.loads(_FILE.read_text(encoding="utf-8"))


def listing(q: str = "", category: str = "", level: str = "", tag: str = "") -> list[dict]:
    q, category, level, tag = q.strip().lower(), category.strip().lower(), level.strip().lower(), tag.strip().lower()
    out = []
    for r in _all():
        if category and r["category"].lower() != category:
            continue
        if level and r["level"] != level:
            continue
        if tag and tag not in r["tags"]:
            continue
        if q and q not in f'{r["owner"]} {r["name"]} {r["why"]} {r["category"]}'.lower():
            continue
        out.append(r)
    return sorted(out, key=lambda r: -r["stars"])


def get(owner: str, name: str) -> dict | None:
    return next((r for r in _all() if r["owner"].lower() == owner.lower() and r["name"].lower() == name.lower()), None)

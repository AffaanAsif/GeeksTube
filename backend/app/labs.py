"""A library of the best free labs, exercises, wargames and courses (labslib.txt), matched to roadmap steps.

The model never writes links, because models invent them. Every lab here was picked by hand, so a generated
roadmap gets real labs too: each step is matched to the library by the skills it names.
"""

import json
import re
from functools import lru_cache
from pathlib import Path

_FILE = Path(__file__).with_name("labslib.txt")
HANDS_ON = {"wargame", "ctf", "interactive", "exercises", "sandbox", "project", "tool", "course"}
KIND_RANK = {"wargame": 0, "interactive": 1, "sandbox": 2, "ctf": 3, "exercises": 4, "project": 5, "tool": 6,
             "course": 7, "book": 8, "reference": 9}


@lru_cache(maxsize=1)
def library() -> list[dict]:
    out = []
    for line in _FILE.read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        title, url, kind, tags, note = line.split("|", 4)
        out.append({"title": title, "url": url, "kind": kind, "tags": [t.strip() for t in tags.split(",")], "note": note})
    return out


def _key(url: str) -> str:
    return re.sub(r"^https?://(www\.)?", "", url.strip().lower()).rstrip("/")


# words so common that they say little about a step; a lab needs a more specific match as well
GENERIC = {"linux", "security", "web", "python", "beginner", "programming", "devops", "data", "database", "shell",
           "c", "javascript", "html", "css", "algorithms", "testing", "networking", "machine learning"}


def _score(entry: dict, text: str) -> float:
    s = 0.0
    for tag in entry["tags"]:
        if re.search(r"(?<![a-z0-9+])" + re.escape(tag) + r"(?![a-z0-9+])", text):
            s += (0.5 if tag in GENERIC else 1.5) + 0.5 * (len(tag.split()) - 1)
    return s


def enrich(step: dict, context: str = "", labs_max: int = 6, docs_max: int = 4) -> dict:
    """Return a copy of the step with labs and docs filled from the library (hand-written ones stay first)."""
    text = " ".join([step.get("title", ""), step.get("summary", ""), step.get("query", ""),
                     " ".join(step.get("topics", [])), context]).lower()
    by_url = {_key(e["url"]): e for e in library()}
    labs, docs, seen = [], [], set()
    for src, dest in ((step.get("labs", []), labs), (step.get("docs", []), docs)):
        for item in src:
            k = _key(item["url"])
            lib = by_url.get(k)
            seen.add(k)
            dest.append({**item, "kind": lib["kind"] if lib else item.get("kind", ""),
                         "note": item.get("note") or (lib["note"] if lib else "")})
    ranked = sorted(((_score(e, text), e) for e in library() if _key(e["url"]) not in seen),
                    key=lambda p: (-p[0], KIND_RANK.get(p[1]["kind"], 9)))
    for sc, e in ranked:
        if sc < 1.5:
            break
        item = {"title": e["title"], "url": e["url"], "note": e["note"], "kind": e["kind"]}
        if e["kind"] in HANDS_ON:
            if len(labs) < labs_max:
                labs.append(item)
        elif len(docs) < docs_max:
            docs.append(item)
    labs.sort(key=lambda i: KIND_RANK.get(i.get("kind", ""), 9) if i.get("kind") else 3)
    return {**step, "labs": labs, "docs": docs}


_CURATED = Path(__file__).with_name("roadmap_labs.json")


@lru_cache(maxsize=1)
def curated() -> dict:
    return json.loads(_CURATED.read_text(encoding="utf-8"))


def pick(step: dict, slug: str) -> dict:
    """A hand-written roadmap step: use the lab list chosen for it, best first. Books and references go to docs."""
    wanted = curated().get(slug, {}).get(step["title"])
    if not wanted:
        return enrich(step)
    by_title = {e["title"]: e for e in library()}
    labs, docs = [], list(step.get("docs", []))
    have = {_key(d["url"]) for d in docs}
    for t in wanted:
        e = by_title[t]
        item = {"title": e["title"], "url": e["url"], "note": e["note"], "kind": e["kind"]}
        if _key(e["url"]) in have:
            continue
        if e["kind"] == "book":
            if _key(e["url"]) not in have and len(docs) < 5:
                docs.append(item)
        else:
            labs.append(item)
    return {**step, "labs": labs, "docs": docs}

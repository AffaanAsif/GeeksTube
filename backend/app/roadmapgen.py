"""Personalised roadmaps: any LLM writes the plan, GeeksTube fills each step with real material.

The model only writes the plan (step titles, levels, hours and search phrases). It is never asked for
links, because models invent them. Each step is then filled live with videos, papers and articles,
exactly like the hand-written roadmaps.
"""

import logging

from . import labs, llm
from .config import Settings

PROMPT = """Design a learning roadmap for this person.

Goal: {goal}
Current level: {level}
Time available: {hours} hours per week
Background: {background}

Write 5 to 8 steps in learning order, from the first thing they should do to the final skill. Steps
must start at their level (skip what they already know) and the last step must be advanced.
Use only the words beginner, intermediate or advanced for level, and a whole number of hours (a realistic estimate).
Reply with one JSON object only, no comments, no markdown, in exactly this shape:
{{
 "title": "short roadmap title",
 "description": "one sentence",
 "capstone": {{"title": "final project", "description": "one or two sentences"}},
 "steps": [
  {{
   "title": "step name",
   "level": "beginner",
   "hours": 6,
   "summary": "one sentence on what is learned",
   "outcome": "what they can do afterwards, starting with a verb",
   "query": "a YouTube search for a full course on this step, 2 to 5 words, name the subject",
   "topics": ["3 to 5 lowercase keywords for the skills in this step, such as docker, bash, sql, rust"],
   "papers": "a 2 to 4 word topic for research papers",
   "articles": "a 2 to 4 word topic for articles"
  }}
 ]
}}"""

LEVELS = ("beginner", "intermediate", "advanced")


def _text(x, n: int) -> str:
    return " ".join(x.split())[:n] if isinstance(x, str) else ""


def clean(data: dict) -> dict | None:
    """Turn the model's answer into a roadmap in the same shape as roadmaps.json, or None."""
    if not isinstance(data.get("steps"), list):  # some models wrap the plan: {"roadmap": {...}}
        data = next((v for v in data.values() if isinstance(v, dict) and isinstance(v.get("steps"), list)), data)
    steps = []
    for st in (data.get("steps") or [])[:10]:
        if not isinstance(st, dict):
            continue
        title, query = _text(st.get("title"), 80), _text(st.get("query"), 80)
        if not title or not query:
            continue
        level = str(st.get("level", "")).lower()
        try:
            hours = max(1, min(80, int(st.get("hours", 8))))
        except (TypeError, ValueError):
            hours = 8
        topics = [_text(t, 30).lower() for t in st.get("topics", []) if isinstance(t, str)][:6] if isinstance(st.get("topics"), list) else []
        steps.append({
            "topics": topics, "title": title, "level": level if level in LEVELS else "intermediate", "hours": hours,
            "summary": _text(st.get("summary"), 200), "outcome": _text(st.get("outcome"), 200),
            "query": query, "papers": _text(st.get("papers"), 80) or query,
            "articles": _text(st.get("articles"), 80) or query, "labs": [], "docs": [],
        })
        steps[-1] = labs.enrich(steps[-1])  # real labs from the library, never invented
    if len(steps) < 3:
        return None
    cap = data.get("capstone") if isinstance(data.get("capstone"), dict) else {}
    return {
        "slug": "custom", "title": _text(data.get("title"), 80) or "Your roadmap",
        "description": _text(data.get("description"), 200), "level": "Personalised",
        "capstone": {"title": _text(cap.get("title"), 80) or "Final project",
                     "description": _text(cap.get("description"), 240)},
        "steps": steps,
    }


async def generate(goal: str, level: str, hours: int, background: str, s: Settings) -> dict | None:
    prompt = PROMPT.format(
        goal=goal[:200], level=level[:40] or "complete beginner", hours=hours,
        background=background[:400] or "none given",
    )
    data = await llm._complete(prompt, s, max_tokens=3500, timeout=90)
    road = clean(data)
    if road is None:
        logging.getLogger("geekstube.llm").warning("roadmap not usable; model returned: %s", str(data)[:400])
    return road

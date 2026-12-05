"""Quick self-test for a topic: an LLM writes multiple-choice questions, and we validate the shape."""

import logging

from . import llm
from .config import Settings

PROMPT = """Write {n} multiple-choice questions that test real understanding of: {topic}
Audience: {level}. Mix recall and "what would happen if" questions. Each question has exactly 4 options and exactly one correct option.
Reply with one JSON object only, no comments, no markdown:
{{"questions": [{{"q": "question text", "options": ["a", "b", "c", "d"], "answer": 0, "why": "one sentence explaining the answer"}}]}}
"answer" is the index (0 to 3) of the correct option."""

_cache: dict[tuple, list[dict]] = {}


def clean(raw) -> list[dict]:
    out = []
    for it in raw if isinstance(raw, list) else []:
        if not isinstance(it, dict):
            continue
        opts = it.get("options")
        ans = it.get("answer")
        if isinstance(ans, str) and ans.strip().isdigit():
            ans = int(ans)
        if (not isinstance(it.get("q"), str) or not isinstance(opts, list) or len(opts) != 4
                or not all(isinstance(o, str) and o.strip() for o in opts)
                or not isinstance(ans, int) or isinstance(ans, bool) or not 0 <= ans <= 3):
            continue
        out.append({"q": it["q"].strip()[:300], "options": [o.strip()[:200] for o in opts], "answer": ans,
                    "why": str(it.get("why", "")).strip()[:300]})
    return out


async def generate(topic: str, level: str, n: int, s: Settings) -> list[dict]:
    key = (topic.lower().strip(), level, n)
    if key in _cache:
        return _cache[key]
    data = await llm._complete(PROMPT.format(n=n, topic=topic, level=level), s, 2500, 60)
    qs = clean(data.get("questions"))
    if not qs:
        logging.getLogger("geekstube.quiz").warning("quiz not usable for %r", topic)
        return []
    _cache[key] = qs
    if len(_cache) > 200:
        _cache.pop(next(iter(_cache)))
    return qs

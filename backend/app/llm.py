"""Optional LLM step: spot likely knowledge gaps, then describe each video segment.

Works with Anthropic, or any OpenAI-compatible API (OpenAI, Gemini, Groq, OpenRouter) over plain HTTP. With no key, every function returns an
empty result and the app still works (it just shows fewer details).
"""

import json
import logging
import re

import httpx

from .config import Settings

GAP_PROMPT = """A learner is stuck on this problem:

{query}

List the 2 to 4 specific concepts they most likely need to understand to solve it (short noun
phrases, 2 to 6 words each, most important first). Reply with JSON only:
{{"gaps": ["...", "..."]}}"""

SEG_PROMPT = """A learner is stuck on this problem:
{query}

Video: "{title}" by {channel}
Transcript excerpt of the segment ({start}s to {end}s):
\"\"\"{text}\"\"\"

Judge ONLY from the excerpt. Reply with JSON only:
{{
 "verdict": "solves" | "partial" | "basics",   // does this segment actually work through the learner's problem?
 "level": "Beginner" | "Intermediate" | "Advanced",
 "outcomes": ["what the learner will be able to do after this, starting with a verb", "..."],  // 2 items, under 12 words each
 "bridge": "one or two sentences: what a viewer should already know, since this starts mid-video"
}}"""


def _json(text: str) -> dict:
    """Pull a JSON object out of a model reply. Tolerates code fences, // comments and trailing commas."""
    m = re.search(r"\{.*\}", text or "", re.DOTALL)
    if not m:
        return {}
    raw = m.group(0)
    for candidate in (raw, re.sub(r",(\s*[}\]])", r"\1", re.sub(r"(?m)^\s*//.*$|(?<=[,\d\"\]}])\s+//[^\n\"]*$", "", raw))):
        try:
            data = json.loads(candidate)
            return data if isinstance(data, dict) else {}
        except json.JSONDecodeError:
            continue
    return {}


async def _complete(prompt: str, s: Settings, max_tokens: int = 500, timeout: int = 45, system: str | None = None) -> dict:
    if not s.has_llm:
        return {}
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            if s.llm_provider == "openai":
                r = await client.post(
                    f"{s.llm_base_url}/chat/completions",
                    headers={"Authorization": f"Bearer {s.llm_api_key}"},
                    json={
                        "model": s.llm_model,
                        "max_tokens": max_tokens,
                        "messages": ([{"role": "system", "content": system}] if system else []) + [{"role": "user", "content": prompt}],
                        "response_format": {"type": "json_object"},  # Groq, OpenAI and Gemini accept this
                    },
                )
                if r.status_code == 400 and "response_format" in r.text:  # a provider that does not
                    r = await client.post(
                        f"{s.llm_base_url}/chat/completions",
                        headers={"Authorization": f"Bearer {s.llm_api_key}"},
                        json={"model": s.llm_model, "max_tokens": max_tokens,
                              "messages": [{"role": "user", "content": prompt}]},
                    )
                if r.status_code != 200:
                    logging.getLogger("geekstube.llm").warning("LLM answered %s: %s", r.status_code, r.text[:300])
                    return {}
                return _json(r.json()["choices"][0]["message"]["content"])
            r = await client.post(
                "https://api.anthropic.com/v1/messages",
                headers={"x-api-key": s.llm_api_key, "anthropic-version": "2023-06-01"},
                json={
                    "model": s.llm_model,
                    "max_tokens": max_tokens,
                    "messages": [{"role": "user", "content": prompt}],
                },
            )
            if r.status_code != 200:
                return {}
            return _json("".join(b.get("text", "") for b in r.json().get("content", [])))
    except (httpx.HTTPError, KeyError, ValueError, IndexError) as e:
        logging.getLogger("geekstube.llm").warning("LLM call failed: %r", e)
        return {}


async def infer_gaps(query: str, s: Settings) -> list[str]:
    data = await _complete(GAP_PROMPT.format(query=query), s, 200)
    gaps = data.get("gaps", [])
    return [g for g in gaps if isinstance(g, str)][:4]


async def describe_segment(
    query: str, title: str, channel: str, start: int, end: int, text: str, s: Settings
) -> dict:
    prompt = SEG_PROMPT.format(
        query=query, title=title, channel=channel, start=start, end=end, text=text[:3500]
    )
    data = await _complete(prompt, s, 400)
    verdict = data.get("verdict")
    level = data.get("level")
    return {
        "verdict": verdict if verdict in ("solves", "partial", "basics") else None,
        "level": level if level in ("Beginner", "Intermediate", "Advanced") else None,
        "outcomes": [o for o in data.get("outcomes", []) if isinstance(o, str)][:3],
        "bridge": data.get("bridge") if isinstance(data.get("bridge"), str) else None,
    }

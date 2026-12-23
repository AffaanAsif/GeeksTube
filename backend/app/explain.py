"""AI explainer: turns a video's transcript into a short, formatted brief with jump-to timestamps.

Uses gpt-oss-120b through any OpenAI-compatible API (Groq, OpenRouter, Cerebras...). Set EXPLAIN_MODEL to override the model name,
and EXPLAIN_BASE_URL / EXPLAIN_API_KEY if it should use a different account than LLM_*.
"""

import asyncio
import dataclasses
import logging

from . import llm
from .config import Settings
from .sources import youtube

log = logging.getLogger("geekstube.explain")

SYSTEM = (
    "You write clear, accurate study briefs from video transcripts. Use ONLY what the transcript says; never add facts, "
    "commands or numbers that are not in it. Plain words, short sentences. Reply with one JSON object and nothing else."
)

PROMPT = """Video title: "{title}"
Length: {length}

Transcript, each line starts with its time as [m:ss] or [h:mm:ss]:
\"\"\"
{text}
\"\"\"

Write a brief so a learner can get the most out of this video without watching it. Return JSON in exactly this shape:
{{
 "tldr": "2 to 3 sentences: what this video teaches and who it is for",
 "sections": [
   {{"t": 0, "title": "short heading, under 8 words", "points": ["one clear point per item, 1 sentence each, 2 to 4 items"]}}
 ],
 "takeaways": ["the 4 to 6 most important things to remember, 1 sentence each"],
 "terms": [{{"term": "word or command used", "meaning": "one plain sentence"}}]
}}
Rules:
- "t" is the START of that part in whole seconds, taken from the transcript times. Sections go in time order, 5 to 12 sections, covering the whole video.
- Put commands or code in backticks inside the sentences. Keep every command exactly as spoken in the transcript.
- "terms": at most 6, only terms a beginner may not know."""

_cache: dict[str, dict] = {}
_inflight: dict[str, asyncio.Future] = {}
MAX_CHARS = 22000


def _fmt(t: float) -> str:
    t = int(t)
    h, m, s = t // 3600, (t % 3600) // 60, t % 60
    return f"{h}:{m:02d}:{s:02d}" if h else f"{m}:{s:02d}"


def build_text(lines: list[dict]) -> tuple[str, int]:
    """Group caption lines into chunks that each start with a time, and shrink the whole thing to fit the model budget."""
    if not lines:
        return "", 0
    total = int(lines[-1].get("start", 0) + lines[-1].get("duration", 0))
    step = max(20, total // 90)  # at most about 90 chunks, so very long videos stay small
    chunks: list[tuple[int, str]] = []
    cur_t, buf = 0, []
    for ln in lines:
        st = int(ln.get("start", 0))
        txt = " ".join(str(ln.get("text", "")).split())
        if not txt:
            continue
        if not buf:
            cur_t = st
        buf.append(txt)
        if st - cur_t >= step:
            chunks.append((cur_t, " ".join(buf)))
            buf = []
    if buf:
        chunks.append((cur_t, " ".join(buf)))
    raw = sum(len(c[1]) + 10 for c in chunks)
    cap = max(120, int(MAX_CHARS / max(1, len(chunks))) - 10) if raw > MAX_CHARS else 10**6
    return "\n".join(f"[{_fmt(t)}] {x[:cap]}" for t, x in chunks), total


def provider_settings(s: Settings) -> Settings | None:
    """The settings to call the explainer model with, or None if no key is set."""
    key = s.explain_api_key or s.llm_api_key
    if not key:
        return None
    base = s.explain_base_url or s.llm_base_url
    use_openai = bool(s.explain_base_url) or s.llm_provider == "openai"
    if not use_openai:  # Anthropic key: keep its own model
        return dataclasses.replace(s, llm_api_key=key)
    model = s.explain_model
    if not model:
        b = base.lower()
        model = "gpt-oss-120b" if "cerebras" in b else "openai/gpt-oss-120b"
    return dataclasses.replace(s, llm_provider="openai", llm_api_key=key, llm_base_url=base, llm_model=model)


def clean(d: dict, total: int) -> dict | None:
    if not isinstance(d, dict) or not isinstance(d.get("tldr"), str):
        return None
    secs = []
    for it in d.get("sections") if isinstance(d.get("sections"), list) else []:
        if not isinstance(it, dict) or not isinstance(it.get("title"), str):
            continue
        try:
            t = int(float(it.get("t", 0)))
        except (TypeError, ValueError):
            continue
        pts = [str(p).strip()[:400] for p in it.get("points", []) if isinstance(p, str) and p.strip()][:5]
        if not pts or t < 0 or (total and t > total + 5):
            continue
        secs.append({"t": t, "title": it["title"].strip()[:90], "points": pts})
    secs.sort(key=lambda x: x["t"])
    if not secs:
        return None
    terms = [{"term": str(x.get("term", "")).strip()[:60], "meaning": str(x.get("meaning", "")).strip()[:240]}
             for x in d.get("terms", []) if isinstance(x, dict) and x.get("term") and x.get("meaning")][:6]
    return {
        "tldr": d["tldr"].strip()[:600], "sections": secs[:14],
        "takeaways": [str(x).strip()[:300] for x in d.get("takeaways", []) if isinstance(x, str) and x.strip()][:7],
        "terms": terms,
    }


async def explain(video_id: str, title: str, s: Settings) -> dict:
    """Returns {"ok": True, ...brief} or {"ok": False, "reason": "..."}. Never raises."""
    if video_id in _cache:
        return _cache[video_id]
    if video_id in _inflight:  # someone else is already writing this one
        return await asyncio.shield(_inflight[video_id])
    fut: asyncio.Future = asyncio.get_running_loop().create_future()
    _inflight[video_id] = fut
    try:
        out = await _run(video_id, title, s)
        if out.get("ok"):
            _cache[video_id] = out
            if len(_cache) > 600:
                _cache.pop(next(iter(_cache)))
    except Exception as e:  # noqa: BLE001 - the caller wants a clean message, not a 500
        log.warning("explain failed for %s: %r", video_id, e)
        out = {"ok": False, "reason": "Something went wrong while writing the brief. Please try again."}
    finally:
        _inflight.pop(video_id, None)
    if not fut.done():
        fut.set_result(out)
    return out


async def _run(video_id: str, title: str, s: Settings) -> dict:
    ps = provider_settings(s)
    if not ps:
        return {"ok": False, "reason": "The AI explainer is not switched on yet."}
    try:
        lines = await asyncio.wait_for(youtube.transcript(video_id), 25)
    except asyncio.TimeoutError:
        lines = []
    text, total = build_text(lines)
    if len(text) < 400:
        return {"ok": False, "reason": "This video has no captions we can read, so there is nothing to base a brief on."}
    prompt = PROMPT.format(title=title[:200], length=_fmt(total), text=text)
    data = await llm._complete(prompt, ps, 4500, 90, system=SYSTEM)
    brief = clean(data, total)
    if not brief:
        return {"ok": False, "reason": "The AI did not return a usable brief. Please try again."}
    brief.update({"ok": True, "model": ps.llm_model, "video_id": video_id, "length": total})
    return brief

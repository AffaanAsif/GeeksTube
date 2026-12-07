"""Coding practice: an LLM writes small stdin/stdout problems for a video or a topic, each with tests.

Every problem reads from standard input and prints to standard output, so one runner and one checker work
for every language. Python and JavaScript run in the learner's browser; other languages go through /api/run.
"""

import logging
import re
import time

import httpx

from . import llm
from .config import Settings

# language -> Judge0 language id (used for everything that does not run in the browser)
LANGS = {
    "python": 71, "javascript": 63, "typescript": 74, "cpp": 54, "c": 50, "java": 62, "go": 60, "rust": 73,
    "csharp": 51, "php": 68, "ruby": 72, "kotlin": 78, "swift": 83,
}
LABEL = {"python": "Python", "javascript": "JavaScript", "typescript": "TypeScript", "cpp": "C++", "c": "C", "java": "Java",
         "go": "Go", "rust": "Rust", "csharp": "C#", "php": "PHP", "ruby": "Ruby", "kotlin": "Kotlin", "swift": "Swift"}
ALIASES = {"py": "python", "python3": "python", "js": "javascript", "node": "javascript", "ts": "typescript", "c++": "cpp",
           "c#": "csharp", "golang": "go", "rs": "rust"}

PROMPT = """You write short coding exercises for a learner who just watched a video.

Video or topic: {subject}
{extra}
Write {n} exercises that practise exactly what this video or topic teaches, easiest first. {lang_rule}
Every exercise reads from standard input and prints to standard output, so it can be checked by comparing output.
Rules:
- Each exercise takes under 10 minutes. Inputs are small (a few numbers or words, at most 5 lines).
- Give 3 to 5 tests. Each test has "input" (exact stdin text) and "expected" (exact stdout text). Work the expected output out by hand with care: a wrong expected output is the worst mistake.
- "starter" is code with the input reading already done and a comment where the learner writes the solution. It must NOT contain the answer.
- "solution" is a correct, complete program in the same language.
- "hint" is one sentence that nudges without giving the answer away.
Reply with one JSON object only, no comments, no markdown:
{{"problems": [{{"title": "...", "statement": "what to do, with one example input and output", "language": "{lang_example}",
"starter": "...", "tests": [{{"input": "...", "expected": "..."}}], "solution": "...", "hint": "..."}}]}}"""

_cache: dict[tuple, tuple[float, list[dict]]] = {}
_TTL = 6 * 3600


def norm_lang(lang: str) -> str:
    lang = (lang or "").strip().lower()
    lang = ALIASES.get(lang, lang)
    return lang if lang in LANGS else ""


def _s(v, n: int) -> str:
    return v.strip()[:n] if isinstance(v, str) else ""


def clean(raw, want: str = "") -> list[dict]:
    """Keep only well-formed problems: text fields, a known language, and at least two usable tests."""
    out = []
    for i, it in enumerate(raw if isinstance(raw, list) else []):
        if not isinstance(it, dict):
            continue
        lang = norm_lang(it.get("language", "")) or want
        title, statement, starter = _s(it.get("title"), 120), _s(it.get("statement"), 1500), it.get("starter")
        starter = starter[:4000] if isinstance(starter, str) else ""
        if want and lang != want:
            lang = want  # the learner chose a language: trust the choice over the model's label
        tests = []
        for t in it.get("tests") if isinstance(it.get("tests"), list) else []:
            if isinstance(t, dict) and isinstance(t.get("input", ""), str) and isinstance(t.get("expected"), str) and t["expected"].strip():
                tests.append({"input": t.get("input", "")[:1000], "expected": t["expected"][:1000]})
        if not title or not statement or not lang or len(tests) < 2:
            continue
        out.append({"id": f"p{i + 1}", "title": title, "statement": statement, "language": lang, "label": LABEL[lang],
                    "starter": starter, "tests": tests[:5], "solution": _s(it.get("solution"), 4000), "hint": _s(it.get("hint"), 300)})
    return out


async def generate(subject: str, extra: str, lang: str, n: int, key: str, s: Settings) -> list[dict]:
    ck = (key, lang, n)
    hit = _cache.get(ck)
    if hit and time.time() - hit[0] < _TTL:
        return hit[1]
    if lang:
        rule = f"Write every exercise in {LABEL[lang]}."
        example = lang
    else:
        rule = ("Choose the programming language the video teaches (python, javascript, cpp, java, c, go, rust, csharp, php, ruby, "
                "typescript, kotlin or swift). If it is not about one language, use python.")
        example = "python"
    data = await llm._complete(PROMPT.format(subject=subject, extra=extra, n=n, lang_rule=rule, lang_example=example), s, 3500, 70)
    problems = clean(data.get("problems"), lang)
    if not problems:
        logging.getLogger("geekstube.practice").warning("no usable problems for %r", subject)
        return []
    _cache[ck] = (time.time(), problems)
    if len(_cache) > 300:
        _cache.pop(next(iter(_cache)))
    return problems


# ---- running code in languages that cannot run in the browser ----

_hits: dict[str, list[float]] = {}


def allowed(ip: str, limit: int = 20, window: int = 60) -> bool:
    """A small per-address limit so the code runner cannot be used as a free compute service."""
    now = time.time()
    h = [t for t in _hits.get(ip, []) if now - t < window]
    if len(h) >= limit:
        _hits[ip] = h
        return False
    h.append(now)
    _hits[ip] = h
    if len(_hits) > 5000:
        _hits.pop(next(iter(_hits)))
    return True


async def run(lang: str, code: str, stdin: str, s: Settings) -> dict:
    """Run one program through a Judge0 server. Returns stdout, stderr and a short status."""
    headers = {"Content-Type": "application/json"}
    if s.judge0_key:
        headers["X-Auth-Token"] = s.judge0_key
    body = {"language_id": LANGS[lang], "source_code": code, "stdin": stdin, "cpu_time_limit": 5, "wall_time_limit": 10}
    async with httpx.AsyncClient(timeout=30) as c:
        r = await c.post(f"{s.judge0_url}/submissions?base64_encoded=false&wait=true", json=body, headers=headers)
    if r.status_code not in (200, 201):
        raise RuntimeError(f"the code runner answered {r.status_code}")
    d = r.json()
    status = (d.get("status") or {}).get("description", "")
    err = d.get("stderr") or d.get("compile_output") or d.get("message") or ""
    return {"stdout": d.get("stdout") or "", "stderr": err if isinstance(err, str) else str(err), "status": status,
            "ok": status == "Accepted", "time": d.get("time")}


def same(actual: str, expected: str) -> bool:
    """Output matches when every line matches once trailing spaces and blank lines at the end are ignored."""
    f = lambda t: [ln.rstrip() for ln in t.replace("\r\n", "\n").rstrip().split("\n")]
    return f(actual) == f(expected)

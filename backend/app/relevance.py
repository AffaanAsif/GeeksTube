"""Decide what a search is about, and whether a title is really about it.

Used to keep out-of-context videos and papers out of topic searches, and to label every video with a
learning level (beginner, intermediate, advanced) and whether it is a full course.
"""

import re

_TOKEN = re.compile(r"[a-z0-9]+(?:\+\+|#)?")

# Words that describe the kind of material wanted, not the topic itself.
GENERIC = {
    "a", "an", "the", "how", "to", "do", "i", "in", "of", "for", "and", "with", "on", "is", "what",
    "why", "can", "my", "me", "learn", "using", "use", "about", "tutorial", "tutorials",
    "video", "videos", "course", "courses", "full", "complete", "free", "class", "lecture", "lectures",
    "guide", "from", "scratch", "start", "starting", "get", "getting", "started", "best", "good",
    "beginner", "beginners", "intermediate", "advanced", "basics", "basic", "introduction", "intro",
    "crash", "training", "bootcamp", "programming", "language", "roadmap", "step", "steps", "by",
}
ALIAS = {
    "cpp": "c++", "js": "javascript", "py": "python", "ml": "machine learning", "k8s": "kubernetes",
    "golang": "go", "ts": "typescript", "dsa": "data structures algorithms", "ai": "artificial intelligence",
}
SYNONYMS = {
    "hacking": ["hack", "hacker", "security", "exploit", "pentest", "ctf", "vulnerability"],
    "hacker": ["hack", "hacking", "security", "exploit"],
    "artificial intelligence": ["ai", "machine learning", "deep learning"],
    "machine learning": ["ml", "deep learning", "neural"],
    "javascript": ["js"],
    "python": ["py"],
    "c++": ["cpp"],
    "kubernetes": ["k8s"],
    "go": ["golang"],
    "os": ["operating system", "kernel"],
}
# A search with these words describes a concrete problem, not a topic to learn.
PROBLEM = re.compile(
    r"\b(error|errors|exception|fix|fixes|fixed|fails?|failed|failing|crash(?:es|ed)?|bug|not working|"
    r"won'?t|can'?t|cannot|doesn'?t|isn'?t|stuck|why|issue|segfault|exits?|panic|denied|timeout|"
    r"undefined|null|permission|refused)\b",
    re.I,
)

_BEGINNER = re.compile(
    r"\b(beginners?|newbies?|noobs?|intro(?:duction|ductory)?|basics?|fundamentals?|crash course|"
    r"for dummies|getting started|from scratch|zero to hero|101|first (?:program|steps?)|absolute|"
    r"from zero|step by step|for kids|starter|what (?:is|are)|explained|tutorial \d+|part 1|install(?:ing|ation)?)\b|learn [\w+#. ]{1,30} in \d",
    re.I,
)
_INTERMEDIATE = re.compile(
    r"\b(intermediate|in[- ]depth|deep dive|hands[- ]on|beyond the basics|next level|level up|"
    r"best practices|design patterns?|real[- ]world|build(?:ing)? (?:a|an|your)|projects?)\b",
    re.I,
)
_ADVANCED = re.compile(
    r"\b(advanced|expert|internals?|under the hood|masterclass|mastering|optimi[sz]ation|optimi[sz]ing|"
    r"low[- ]level|cppcon|keynote|meeting c\+\+|strange loop|def ?con|black hat|research|"
    r"state of the art|deep internals)\b",
    re.I,
)
_COURSE = re.compile(
    r"\b(full course|complete course|full tutorial|complete tutorial|bootcamp|crash course|"
    r"masterclass|complete guide|full stack course|from scratch|zero to hero|full playlist|"
    r"course for|tutorial for beginners|learn .{1,40} (?:in|for) (?:\d+|one|a) (?:hours?|days?))\b|"
    r"\bcourse\b",
    re.I,
)

LEVEL_RANK = {"beginner": 0, "intermediate": 1, None: 2, "advanced": 3}


def _stem(w: str) -> str:
    for suf in ("ing", "ers", "er", "ed", "es", "s"):
        if len(w) > len(suf) + 3 and w.endswith(suf):
            return w[: -len(suf)]
    return w


def tokens(text: str) -> list[str]:
    return _TOKEN.findall((text or "").lower())


def core_tokens(query: str) -> list[str]:
    """The topic words of a search: level words, filler and 'tutorial' are dropped, aliases resolved."""
    out: list[str] = []
    for t in tokens(query):
        if t in GENERIC:
            continue
        t = ALIAS.get(t, t)
        if t not in out:
            out.append(t)
    return out


def level_hint(query: str) -> str | None:
    q = query.lower()
    if re.search(r"\b(beginners?|basics?|intro|introduction|from scratch|newbies?)\b", q):
        return "beginner"
    if re.search(r"\badvanced|expert|internals\b", q):
        return "advanced"
    if "intermediate" in q:
        return "intermediate"
    return None


def is_topic_query(query: str) -> bool:
    """True for 'c++', 'learn docker', 'machine learning course'. False for a concrete problem."""
    q = query.strip().lower()
    if PROBLEM.search(q) or (re.match(r"(how|why)\b", q) and "learn" not in q):
        return False
    core = core_tokens(query)
    return 1 <= len(core) <= 3 and len(tokens(query)) <= 8


def topic_text(query: str) -> str:
    return " ".join(core_tokens(query))


def _hit_one(term: str, text: str) -> bool:
    if term == "go":  # the word is too common: only count the language
        return re.search(r"golang|\bgo (?:programming|language|lang|tutorial|course|crash)|learn go\b|\bgo in \d", text) is not None
    if " " in term:
        return re.search(r"(?<![a-z0-9])" + re.escape(term), text) is not None
    if len(term) < 4 or term.endswith(("+", "#")):
        return re.search(r"(?<![a-z0-9+#])" + re.escape(term) + r"(?![a-z0-9+#])", text) is not None
    return re.search(r"(?<![a-z0-9])" + re.escape(_stem(term)) + r"[a-z0-9]*", text) is not None


def hit(token: str, text: str) -> bool:
    """Does the text mention this topic word, or one of its known synonyms?"""
    text = (text or "").lower()
    return any(_hit_one(t, text) for t in [token, *SYNONYMS.get(token, [])])


def is_relevant(query_tokens: list[str], text: str) -> bool:
    """Strict gate: every topic word (three or more words: three quarters of them) must appear."""
    if not query_tokens:
        return True
    n = sum(hit(t, text) for t in query_tokens)
    need = len(query_tokens) if len(query_tokens) <= 2 else -(-3 * len(query_tokens) // 4)
    return n >= need


def classify_level(title: str, channel: str = "", duration: int = 0) -> str | None:
    text = f"{title} {channel}"
    adv, mid, beg = _ADVANCED.search(text), _INTERMEDIATE.search(text), _BEGINNER.search(text)
    if beg and adv:  # "beginner to advanced": a whole course, so it starts at the beginning
        return "beginner"
    if adv:
        return "advanced"
    if mid and not beg:
        return "intermediate"
    if beg:
        return "beginner"
    if mid:
        return "intermediate"
    return None


def is_course(title: str, duration: int) -> bool:
    if duration and duration < 2400:
        return False
    if _COURSE.search(title or ""):
        return True
    return duration >= 4 * 3600


_LINKERS = {"with", "using", "in", "and", "for", "on", "&", "vs", "to"}


def prominent(query_tokens: list[str], title: str) -> bool:
    """Is the topic the subject of the title, not a side note? 'Docker Tutorial 4' yes,
    'Grafana installation using Docker' no. Used to rank, never to hide."""
    words = tokens(title)[:5]
    for i, w in enumerate(words):
        if any(hit(t, w) for t in query_tokens) and not (i > 0 and words[i - 1] in _LINKERS):
            return i <= 3
    return False


def diversify(items: list, channel_of, per_channel: int = 6) -> list:
    """Keep the order, but let one channel fill at most per_channel slots; the rest go to the end."""
    seen: dict[str, int] = {}
    front, back = [], []
    for it in items:
        c = channel_of(it)
        seen[c] = seen.get(c, 0) + 1
        (front if seen[c] <= per_channel else back).append(it)
    return front + back


_NON_EN = re.compile(
    r"\b(en espa[nñ]ol|espa[nñ]ol|em portugu[eê]s|portugu[eê]s|curso (completo|de)|aprende|aprenda|"
    r"desde cero|do zero|para principiantes|tutoriel|en fran[cç]ais|auf deutsch|deutsch|"
    r"in hindi|hindi me|hindi mein|in urdu|urdu me|in tamil|in telugu|in bangla|bahasa)\b", re.I)


def is_english(title: str) -> bool:
    """Conservative guess: false for a non-Latin script, or an obvious Spanish, Portuguese, French, German or Hindi marker."""
    letters = [c for c in title if c.isalpha()]
    if letters and sum(1 for c in letters if ord(c) > 0x24F) / len(letters) > 0.3:
        return False
    return not _NON_EN.search(title)

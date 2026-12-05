"""Topic search, paging and variety: the things that make the feed feel like a real video site."""

import asyncio

import httpx
import pytest

from app import db, feed, pipeline
from app.config import Settings
from app.sources import hackernews, reddit, stackexchange, youtube


@pytest.fixture(autouse=True)
def env(tmp_path, monkeypatch):
    monkeypatch.setenv("DB_PATH", str(tmp_path / "t.db"))
    for k in ("YOUTUBE_API_KEY", "REDDIT_CLIENT_ID", "REDDIT_CLIENT_SECRET", "LLM_API_KEY", "DEMO_MODE"):
        monkeypatch.setenv(k, "")
    monkeypatch.setattr(feed, "AUTO_REFRESH", False)


TITLES = [
    ("Modern C++ in 90 minutes", "CppCon"),
    ("C++ move semantics explained", "CppCon"),
    ("Linux kernel hacking for beginners", "Low Level"),
    ("Hackers and the Linux kernel", "DEF CON"),
    ("Buffer overflow exploit walkthrough", "LiveOverflow"),
    ("Let's build GPT from scratch", "Andrej Karpathy"),
    ("The history of the C programming language", "Computerphile"),
    ("Baking sourdough at home", "Food Channel"),
]


def _seed_feed(n_extra: int = 0):
    vids = []
    for i, (title, channel) in enumerate(TITLES):
        vids.append({
            "video_id": f"v{i:010d}", "title": title, "channel": channel, "duration": 600 + i,
            "thumbnail": "", "published": None, "segment": {"start": 0, "end": 0, "from_transcript": False},
            "threads": 3 + i, "upvotes": 100 + i, "worked": 0, "sources": {"hackernews": 3},
            "evidence": [], "score": 2.0 + i / 10, "categories": feed.categorize(title, channel),
        })
    for i in range(n_extra):
        vids.append({**vids[0], "video_id": f"x{i:010d}", "title": f"Extra video {i}", "score": 1.0})
    db.save_feed(vids)


def titles(pairs):
    return [v["title"] for v, _ in pairs]


def test_topic_search_finds_cpp():
    _seed_feed()
    got = titles(feed.search_local("C++"))
    assert "Modern C++ in 90 minutes" in got and "C++ move semantics explained" in got
    assert "Baking sourdough at home" not in got
    assert "Let's build GPT from scratch" not in got


def test_topic_search_linux_hacking_uses_endings_and_synonyms():
    _seed_feed()
    got = titles(feed.search_local("Linux hacking"))
    assert got[0] in ("Linux kernel hacking for beginners", "Hackers and the Linux kernel")
    assert "Hackers and the Linux kernel" in got  # "hacking" finds "hackers"
    assert "Baking sourdough at home" not in got


def test_topic_search_ignores_filler_words():
    _seed_feed()
    assert "Modern C++ in 90 minutes" in titles(feed.search_local("how to learn c++"))


def test_categories_for_cpp_and_security():
    assert "C and C++" in feed.categorize("Modern C++ in 90 minutes")
    assert "Security" in feed.categorize("Linux kernel hacking for beginners")


def test_feed_paging_is_stable_and_complete():
    _seed_feed(n_extra=40)
    s = Settings()
    first = asyncio.run(feed.get_feed(s, None, None, limit=20, offset=0, seed=7))
    second = asyncio.run(feed.get_feed(s, None, None, limit=20, offset=20, seed=7))
    again = asyncio.run(feed.get_feed(s, None, None, limit=20, offset=0, seed=7))
    assert first["total"] == 48 and first["next_offset"] == 20
    assert [v["video_id"] for v in first["videos"]] == [v["video_id"] for v in again["videos"]]
    ids = [v["video_id"] for v in first["videos"]] + [v["video_id"] for v in second["videos"]]
    assert len(ids) == len(set(ids)) == 40  # pages never overlap
    last = asyncio.run(feed.get_feed(s, None, None, limit=20, offset=40, seed=7))
    assert len(last["videos"]) == 8 and last["next_offset"] is None


def test_new_seed_gives_a_different_order():
    _seed_feed(n_extra=60)
    s = Settings()
    a = asyncio.run(feed.get_feed(s, None, None, limit=24, seed=1))
    b = asyncio.run(feed.get_feed(s, None, None, limit=24, seed=2))
    assert [v["video_id"] for v in a["videos"]] != [v["video_id"] for v in b["videos"]]


def test_empty_live_feed_falls_back_to_sample_with_a_note(monkeypatch):
    async def boom(*a, **k):
        raise RuntimeError("offline")

    monkeypatch.setattr(feed, "refresh", boom)
    out = asyncio.run(feed.get_feed(Settings(), None, None))
    assert out["demo"] and out["videos"] and "Hacker News" in out["note"]


def test_save_feed_keeps_existing_videos():
    _seed_feed()
    db.save_feed([{**db.load_feed()[0][0], "video_id": "newnewnew01"}])
    assert len(db.load_feed()[0]) == len(TITLES) + 1


def test_hn_story_search(monkeypatch):
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"hits": [
            {"objectID": "1", "title": "Linux hacking course", "points": 120, "url": "https://youtu.be/aaaaaaaaaaa"},
            {"objectID": "2", "title": "Blog post", "points": 50, "url": "https://example.com"},
        ]})

    real = httpx.AsyncClient
    monkeypatch.setattr(hackernews.httpx, "AsyncClient", lambda **kw: real(transport=httpx.MockTransport(handler)))
    ms = asyncio.run(hackernews.search_stories("linux hacking", Settings()))
    assert [m.video_id for m in ms] == ["aaaaaaaaaaa"] and ms[0].votes == 120


def test_search_merges_feed_titles_with_community_links(monkeypatch):
    """A topic search shows videos from the feed even when no thread matched the words."""
    _seed_feed()
    monkeypatch.setenv("DEMO_MODE", "0")

    async def empty(*a, **k):
        return []

    async def no_details(ids, s):
        return {}

    async def no_transcript(vid):
        return []

    for mod, name in ((reddit, "search"), (stackexchange, "search"), (hackernews, "search"), (hackernews, "search_stories")):
        monkeypatch.setattr(mod, name, empty)
    monkeypatch.setattr(youtube, "details", no_details)
    monkeypatch.setattr(youtube, "transcript", no_transcript)
    resp = asyncio.run(pipeline.search("C++", Settings()))
    got = [r.title for r in resp.results]
    assert "Modern C++ in 90 minutes" in got and "C++ move semantics explained" in got
    assert "Baking sourdough at home" not in got
    assert resp.results[0].thumbnail is not None


def test_demo_search_with_no_match_is_empty(monkeypatch):
    monkeypatch.setenv("DEMO_MODE", "1")
    resp = asyncio.run(pipeline.search("rust borrow checker", Settings()))
    assert resp.results == [] and "Demo mode" in resp.note


def test_dotenv_is_loaded(tmp_path, monkeypatch):
    from app import config

    envfile = tmp_path / ".env"
    envfile.write_text("# comment\nLEARNTUBE_TEST_KEY=hello\nLEARNTUBE_QUOTED=\"x y\"\n")
    monkeypatch.chdir(tmp_path)
    monkeypatch.delenv("LEARNTUBE_TEST_KEY", raising=False)
    monkeypatch.delenv("LEARNTUBE_QUOTED", raising=False)
    config._load_dotenv()
    import os
    assert os.environ["LEARNTUBE_TEST_KEY"] == "hello" and os.environ["LEARNTUBE_QUOTED"] == "x y"


def test_reddit_public_fallback_without_keys(monkeypatch):
    import asyncio

    import httpx

    from app.config import Settings
    from app.sources import reddit as rd

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/search.json":
            return httpx.Response(200, json={"data": {"children": [{"data": {
                "id": "abc", "permalink": "/r/docker/comments/abc/x/", "subreddit": "docker",
                "selftext": "", "score": 5}}]}})
        if request.url.path == "/comments/abc.json":
            return httpx.Response(200, json=[{}, {"data": {"children": [{"kind": "t1", "data": {
                "body": "this fixed it https://youtu.be/dQw4w9WgXcQ?t=90 thanks", "score": 7,
                "permalink": "/r/docker/comments/abc/x/c1/", "replies": ""}}]}}])
        return httpx.Response(404)

    real = httpx.AsyncClient
    monkeypatch.setattr(rd.httpx, "AsyncClient", lambda **kw: real(transport=httpx.MockTransport(handler), **kw))
    s = Settings()
    s.reddit_client_id = s.reddit_client_secret = ""
    out = asyncio.run(rd.search("docker exits", s))
    assert out and out[0].video_id == "dQw4w9WgXcQ" and out[0].start == 90


def test_topic_search_levels_courses_and_relevance(monkeypatch):
    from app import relevance

    monkeypatch.setenv("YOUTUBE_API_KEY", "k")
    s = Settings()
    vids = {
        "a" * 11: ("C++ Full Course for Beginners", "freeCodeCamp.org", 4 * 3600),
        "b" * 11: ("Advanced C++ template metaprogramming", "CppCon", 3600),
        "c" * 11: ("C++ intermediate: smart pointers in depth", "Some Teacher", 1800),
        "d" * 11: ("Vitamin C and your health", "Health TV", 900),
        "e" * 11: ("How to cook rice", "Food", 700),
        "f" * 11: ("C++ in 60 seconds", "Shorts", 60),
    }

    async def none(*a, **k):
        return []

    async def ids(q, s, limit=8):
        return list(vids)

    async def details(ids_, s):
        return {i: {"title": vids[i][0], "channel": vids[i][1], "duration": vids[i][2],
                    "thumbnail": "", "published": None} for i in ids_}

    for mod in (reddit, stackexchange, hackernews):
        monkeypatch.setattr(mod, "search", none)
    monkeypatch.setattr(hackernews, "search_stories", none)
    monkeypatch.setattr(youtube, "search_ids", ids)
    monkeypatch.setattr(youtube, "details", details)
    resp = asyncio.run(pipeline.search("C++", s))
    titles_ = [r.title for r in resp.results]
    assert titles_ == [
        "C++ Full Course for Beginners", "C++ intermediate: smart pointers in depth",
        "Advanced C++ template metaprogramming",
    ]
    assert resp.results[0].course and resp.results[0].level == "beginner" and resp.results[0].free_course
    assert [r.level for r in resp.results] == ["beginner", "intermediate", "advanced"]


def test_topic_detection():
    from app import relevance as r

    assert r.is_topic_query("C++") and r.is_topic_query("learn docker") and r.is_topic_query("machine learning course")
    assert not r.is_topic_query("docker container exits immediately")
    assert not r.is_topic_query("how to center a div")
    assert r.is_relevant(["c++"], "C++ Full Course") and not r.is_relevant(["c++"], "Vitamin C tips")
    assert r.level_hint("c++ for beginners") == "beginner"


def test_prominent_and_diversify_and_unlabeled_levels():
    from app import relevance as r
    toks = ["docker"]
    assert r.prominent(toks, "Docker Tutorial for Beginners")
    assert r.prominent(toks, "Learn Docker in 2026")
    assert not r.prominent(toks, "What is Grafana - Installation using Docker")
    assert not r.prominent(toks, "Python FastAPI Tutorial (Part 19): Deploy with Docker")
    assert r.classify_level("What is Docker? Docker container concept explained || Docker Tutorial 1") == "beginner"
    items = [("a", i) for i in range(8)] + [("b", 1), ("c", 1)]
    out = r.diversify(items, lambda x: x[0], per_channel=3)
    assert [x[0] for x in out[:5]] == ["a", "a", "a", "b", "c"] and len(out) == 10

import asyncio

import httpx
import pytest

from app import db, feed
from app.config import Settings
from app.sources import hackernews, youtube


@pytest.fixture(autouse=True)
def env(tmp_path, monkeypatch):
    monkeypatch.setenv("DB_PATH", str(tmp_path / "t.db"))
    for k in ("YOUTUBE_API_KEY", "REDDIT_CLIENT_ID", "REDDIT_CLIENT_SECRET", "LLM_API_KEY"):
        monkeypatch.setenv(k, "")
    monkeypatch.setenv("DEMO_MODE", "0")
    monkeypatch.setattr(feed, "AUTO_REFRESH", False)


def test_categorize():
    assert "AI and ML" in feed.categorize("Let's build GPT: from scratch", "Andrej Karpathy")
    assert "Linux and systems" in feed.categorize("How the Linux kernel boots")
    assert feed.categorize("Cat compilation") == ["Other"]


def test_duration_buckets():
    assert feed.in_duration(300, "short")
    assert feed.in_duration(1200, "medium")
    assert feed.in_duration(4000, "xlong")
    assert not feed.in_duration(300, "xlong")
    assert not feed.in_duration(0, "xlong")  # unknown length never matches a bucket
    assert feed.in_duration(0, None)


HITS = {
    "story": [
        {"objectID": "100", "story_id": 100, "title": "A great talk", "points": 250,
         "url": "https://www.youtube.com/watch?v=aaaaaaaaaaa"},
        {"objectID": "101", "story_id": 101, "title": "Not a video", "points": 90, "url": "https://example.com/x"},
    ],
    "comment": [
        {"objectID": "200", "story_id": 100, "points": None,
         "comment_text": 'Also see <a href="https://youtu.be/bbbbbbbbbbb?t=90">this</a>'},
    ],
}


def _hn_handler(request: httpx.Request) -> httpx.Response:
    tag = request.url.params.get("tags")
    return httpx.Response(200, json={"hits": HITS[tag] if request.url.params.get("page") == "0" else []})


def _patch_httpx(monkeypatch, module, handler):
    real = httpx.AsyncClient
    monkeypatch.setattr(module.httpx, "AsyncClient", lambda **kw: real(transport=httpx.MockTransport(handler)))


def test_hn_video_feed_parsing(monkeypatch):
    _patch_httpx(monkeypatch, hackernews, _hn_handler)
    ms = asyncio.run(hackernews.video_feed(Settings()))
    by = {m.video_id: m for m in ms}
    assert set(by) == {"aaaaaaaaaaa", "bbbbbbbbbbb"}
    assert by["aaaaaaaaaaa"].votes == 250
    assert by["bbbbbbbbbbb"].start == 90
    assert by["aaaaaaaaaaa"].thread_url == "https://news.ycombinator.com/item?id=100"


def test_refresh_and_get_feed(monkeypatch):
    _patch_httpx(monkeypatch, hackernews, _hn_handler)

    async def fake_details(ids, s):
        return {
            v: {"video_id": v, "title": t, "channel": "Chan", "thumbnail": f"https://i.ytimg.com/vi/{v}/mqdefault.jpg",
                "published": None, "duration": d, "description": ""}
            for v, t, d in [("aaaaaaaaaaa", "Intro to the Linux kernel", 4500), ("bbbbbbbbbbb", "Short rust tip", 240)]
            if v in ids
        }

    monkeypatch.setattr(youtube, "details", fake_details)
    s = Settings()
    n = asyncio.run(feed.refresh(s))
    assert n == 2

    allv = asyncio.run(feed.get_feed(s, None, None))
    assert [v["video_id"] for v in allv["videos"]][0] == "aaaaaaaaaaa"  # 250 votes outranks 0
    assert {c["name"] for c in allv["categories"]} >= {"Linux and systems"}

    longs = asyncio.run(feed.get_feed(s, None, "xlong"))
    assert [v["video_id"] for v in longs["videos"]] == ["aaaaaaaaaaa"]

    cat = asyncio.run(feed.get_feed(s, "Linux and systems", None))
    assert [v["video_id"] for v in cat["videos"]] == ["aaaaaaaaaaa"]

    start_b = next(v for v in allv["videos"] if v["video_id"] == "bbbbbbbbbbb")["segment"]["start"]
    assert start_b == 90  # the timestamp people linked


def test_feed_in_snapshot(tmp_path, monkeypatch):
    db.save_feed([{"video_id": "x", "categories": ["Other"], "score": 1}])
    snap = tmp_path / "s.json"
    db.export_snapshot(str(snap))
    monkeypatch.setenv("DB_PATH", str(tmp_path / "other.db"))
    db.import_snapshot(str(snap))
    assert db.load_feed()[0][0]["video_id"] == "x"


def test_demo_feed(monkeypatch):
    monkeypatch.setenv("DEMO_MODE", "1")
    out = asyncio.run(feed.get_feed(Settings(), None, None))
    assert out["demo"] and out["videos"] and out["categories"]


def test_subcategories_and_tree():
    tops = feed.categorize("Intro to the Linux kernel scheduler")
    subs = feed.subcategorize("Intro to the Linux kernel scheduler", "Chan", tops)
    assert len(subs) == len(tops)
    assert any(s in ("Operating systems", "Linux and open source") for s in subs)
    tree = feed._tree([{"video_id": "a", "title": "Docker and Kubernetes in production", "channel": "", "categories": ["Linux and systems"]}])
    assert tree[0]["name"] == "Linux and systems" and tree[0]["count"] == 1
    assert tree[0]["subs"][0]["name"] == "Cloud and DevOps"


def test_modes_and_catalog_merge():
    from app import catalog
    db.save_feed([
        {"video_id": "g" * 11, "title": "Hidden gem talk", "channel": "C", "duration": 5000, "categories": ["Programming"],
         "threads": 1, "upvotes": 40, "score": 3, "published": "2020-01-01T00:00:00Z"},
        {"video_id": "p" * 11, "title": "Popular talk", "channel": "C", "duration": 900, "categories": ["Programming"],
         "threads": 9, "upvotes": 900, "score": 9, "published": "2024-01-01T00:00:00Z"},
    ])
    catalog.upsert([{"video_id": "c" * 11, "title": "Learn Python in two hours", "channel": "Ch", "duration": 7200,
                     "thumbnail": "", "published": "2025-05-05T00:00:00Z"}], source="test")
    s = Settings()
    allv = asyncio.run(feed.get_feed(s, None, None))
    assert {"g" * 11, "p" * 11, "c" * 11} <= {v["video_id"] for v in allv["videos"]}  # catalog videos join the feed
    gems = asyncio.run(feed.get_feed(s, None, None, mode="gems"))
    assert [v["video_id"] for v in gems["videos"]] == ["g" * 11]
    longs = asyncio.run(feed.get_feed(s, None, None, mode="longs"))
    assert {v["video_id"] for v in longs["videos"]} == {"g" * 11, "c" * 11}
    recent = asyncio.run(feed.get_feed(s, None, None, mode="recent"))
    assert recent["videos"][0]["video_id"] == "c" * 11
    assert recent["tree"] and "subs" in recent["tree"][0]
    sub = asyncio.run(feed.get_feed(s, "Python", None, sub="Python basics"))
    assert [v["video_id"] for v in sub["videos"]] == ["c" * 11]


def test_home_feed_leaves_courses_to_the_courses_section():
    vids = [{"video_id": f"s{i}", "course": False, "free_course": False, "threads": 1} for i in range(40)]
    vids += [{"video_id": f"c{i}", "course": True, "free_course": False, "threads": 0} for i in range(10)]
    vids += [{"video_id": f"f{i}", "course": False, "free_course": True, "threads": 0} for i in range(5)]
    out = feed._mode_filter(vids, None)
    assert len(out) == 40 and not any(feed.course_like(v) for v in out)
    # too few single videos: keep everything rather than show an empty feed
    few = vids[:5] + vids[40:]
    assert len(feed._mode_filter(few, None)) == len(few)

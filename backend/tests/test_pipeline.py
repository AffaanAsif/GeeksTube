import asyncio

import pytest

from app import db, pipeline, ranking
from app.config import Settings
from app.models import Mention
from app.search_index import BM25, best_segment


@pytest.fixture(autouse=True)
def tmp_db(tmp_path, monkeypatch):
    monkeypatch.setenv("DB_PATH", str(tmp_path / "t.db"))
    for k in ("YOUTUBE_API_KEY", "REDDIT_CLIENT_ID", "REDDIT_CLIENT_SECRET", "LLM_API_KEY", "DEMO_MODE"):
        monkeypatch.setenv(k, "")


def _transcript():
    lines = []
    for i in range(30):
        lines.append({"text": "intro chatter about editors and themes", "start": i * 10, "duration": 10})
    lines += [
        {"text": "the parent directory needs execute permission so the other user can enter it", "start": 300, "duration": 10},
        {"text": "use namei to walk the path and see which directory blocks access", "start": 310, "duration": 10},
        {"text": "permission denied happens when a directory is mode 700", "start": 320, "duration": 10},
    ]
    return lines


def test_bm25_prefers_relevant_doc():
    docs = ["cats and dogs", "directory execute permission denied", "cooking pasta"]
    scores = BM25(docs).scores("permission denied directory")
    assert scores.index(max(scores)) == 1


def test_best_segment_finds_topic_window():
    start, end, rel = best_segment(_transcript(), "permission denied directory execute")
    assert 270 <= start <= 330
    assert end > start
    assert rel > 0


def test_best_segment_honours_timestamp():
    start, end, _ = best_segment(_transcript(), "anything", near=100)
    assert start == 97


def test_best_segment_empty():
    assert best_segment([], "x") is None


def test_aggregate_and_score():
    ms = [
        Mention(video_id="aaaaaaaaaaa", source="reddit", community="r/a", thread_id="t1",
                thread_url="u1", votes=10, worked_signals=2, start=200),
        Mention(video_id="aaaaaaaaaaa", source="stackexchange", community="SE", thread_id="t2",
                thread_url="u2", votes=5, accepted=True, worked_signals=1, start=200),
        Mention(video_id="bbbbbbbbbbb", source="reddit", community="r/a", thread_id="t3",
                thread_url="u3", votes=1),
    ]
    agg = ranking.aggregate(ms)
    assert agg["aaaaaaaaaaa"]["threads"] == 2
    assert agg["aaaaaaaaaaa"]["worked"] == 3
    assert agg["aaaaaaaaaaa"]["near"] == 200
    assert ranking.score(agg["aaaaaaaaaaa"]) > ranking.score(agg["bbbbbbbbbbb"])
    assert ranking.score(agg["bbbbbbbbbbb"], feedback=(0, 5)) < ranking.score(agg["bbbbbbbbbbb"])


def test_demo_search_and_home(monkeypatch):
    monkeypatch.setenv("DEMO_MODE", "1")
    s = Settings()
    assert s.demo_mode
    resp = asyncio.run(pipeline.search("permission denied with sudo -u", s))
    assert resp.demo and resp.results
    assert resp.results[0].video_id in ("demo-dir-exec", "demo-real-eff", "demo-namei")
    home = pipeline.home(s)
    assert home.demo and any(sec.kind == "videos" for sec in home.sections)


def test_feedback_roundtrip():
    db.add_feedback("vid", "q", True)
    db.add_feedback("vid", "q", False)
    db.add_feedback("vid", "q", True)
    assert db.feedback_counts(["vid"]) == {"vid": (2, 1)}


def test_oembed_keyless_fallback(monkeypatch):
    import httpx

    from app.sources import youtube

    def handler(request: httpx.Request) -> httpx.Response:
        url = request.url.params["url"]
        if "goodvideo01" in url:
            return httpx.Response(200, json={"title": "A real title", "author_name": "Some Channel"})
        return httpx.Response(401)  # not embeddable or private

    monkeypatch.setattr(
        youtube, "_client", lambda **kw: httpx.AsyncClient(transport=httpx.MockTransport(handler))
    )
    out = asyncio.run(youtube.details(["goodvideo01", "badvideo002"], Settings()))
    assert list(out) == ["goodvideo01"]
    assert out["goodvideo01"]["title"] == "A real title"
    assert out["goodvideo01"]["thumbnail"] == "https://i.ytimg.com/vi/goodvideo01/mqdefault.jpg"
    assert out["goodvideo01"]["duration"] == 0


def test_live_search_without_youtube_key(monkeypatch):
    """DEMO_MODE=0 with no keys: community links -> oEmbed details -> transcript segment."""
    from app.models import Mention
    from app.sources import hackernews, reddit, stackexchange, youtube

    async def fake_se(q, s, **kw):
        return [Mention(video_id="goodvideo01", source="stackexchange", community="Unix and Linux",
                        thread_id="unix:1", thread_url="https://unix.stackexchange.com/a/1",
                        votes=30, accepted=True, worked_signals=1, snippet="watch this")]

    async def empty(q, s, **kw):
        return []

    async def fake_details(ids, s):
        return {"goodvideo01": {"video_id": "goodvideo01", "title": "T", "channel": "C",
                                "thumbnail": "https://i.ytimg.com/vi/goodvideo01/mqdefault.jpg",
                                "published": None, "duration": 0, "description": ""}}

    async def fake_transcript(vid):
        return _transcript()

    monkeypatch.setenv("DEMO_MODE", "0")
    monkeypatch.setattr(stackexchange, "search", fake_se)
    monkeypatch.setattr(hackernews, "search", empty)
    monkeypatch.setattr(reddit, "search", empty)
    monkeypatch.setattr(youtube, "details", fake_details)
    monkeypatch.setattr(youtube, "transcript", fake_transcript)

    s = Settings()
    assert not s.demo_mode
    resp = asyncio.run(pipeline.search("permission denied directory execute", s))
    assert not resp.demo and len(resp.results) == 1
    r = resp.results[0]
    assert r.thumbnail.endswith("mqdefault.jpg")
    assert r.duration > 300  # filled from the transcript
    assert r.segment.from_transcript and 270 <= r.segment.start <= 330
    assert r.threads == 1 and r.evidence[0].community == "Unix and Linux"


def test_snapshot_roundtrip(tmp_path, monkeypatch):
    snap = tmp_path / "snap.json"
    db.save_search("my problem", {"query": "my problem", "gaps": [], "results": [], "demo": False, "note": None})
    assert db.export_snapshot(str(snap)) == 1
    monkeypatch.setenv("DB_PATH", str(tmp_path / "fresh.db"))
    assert db.import_snapshot(str(snap)) == 1
    assert db.get_cached("my problem")["query"] == "my problem"
    assert db.import_snapshot(str(snap)) == 0  # not into a non-empty cache
    assert db.import_snapshot(str(tmp_path / "missing.json")) == 0

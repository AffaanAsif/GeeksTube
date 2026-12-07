import asyncio
import json
import random
import time

import httpx
import pytest

from app import catalog, ingest, pipeline, platforms
from app.config import Settings, get_settings
from app.models import VideoResult
from app.sources import archive, peertube, yt_channels, youtube

REAL_CLIENT = httpx.AsyncClient


@pytest.fixture(autouse=True)
def fresh_db(tmp_path, monkeypatch):
    monkeypatch.setenv("DB_PATH", str(tmp_path / "t.db"))
    monkeypatch.setenv("DEMO_MODE", "")
    catalog._ready.clear()
    get_settings.cache_clear() if hasattr(get_settings, "cache_clear") else None
    yield
    catalog._ready.clear()


def vid(i, title, channel="Chan", duration=3600, **kw):
    return {"video_id": f"v{i:010d}"[:11].ljust(11, "x"), "title": title, "channel": channel,
            "duration": duration, "thumbnail": "", "published": None, **kw}


def test_platform_ids_and_urls():
    assert platforms.kind("dQw4w9WgXcQ") == "youtube"
    p = platforms.pt_id("Framatube.org", "0f1e2d3c-aaaa")
    assert p == "pt:framatube.org/0f1e2d3c-aaaa" and platforms.kind(p) == "peertube"
    assert platforms.embed_url(p) == "https://framatube.org/videos/embed/0f1e2d3c-aaaa?start=0s"
    assert platforms.page_url(p) == "https://framatube.org/w/0f1e2d3c-aaaa"
    assert platforms.embed_url("ia:MIT6.006S20") == "https://archive.org/embed/MIT6.006S20"
    # hostile ids never produce a URL
    assert platforms.pt_id("evil.com/x?y", "abc12345") is None
    assert platforms.pt_id("a.org", "../../etc") is None
    assert platforms.embed_url("pt:bad host/uuid") is None
    assert platforms.ia_id("../x") is None


def test_videoresult_fills_platform_fields():
    r = VideoResult(video_id="ia:abc_1", title="t", channel="c", duration=1, thumbnail="",
                    segment={"start": 0, "end": 0})
    assert r.platform == "archive" and r.embed_url.startswith("https://archive.org/embed/")


def test_upsert_dedupes_and_search_is_strict():
    rows = [vid(1, "C++ Full Course for Beginners", "freeCodeCamp"),
            vid(2, "Advanced C++ templates", "Cherno"),
            vid(3, "C Programming tutorial", "x"),
            vid(4, "Why I hate my cat", "vlog"),
            vid(5, "C++ Intermediate: classes and inheritance", "y", duration=3000)]
    assert catalog.upsert(rows) == 5
    assert catalog.upsert(rows) == 0  # same ids again: nothing new, no duplicates
    assert catalog.count() == 5
    got = catalog.search("c++")
    titles = [g["title"] for g in got]
    assert "C Programming tutorial" not in titles and "Why I hate my cat" not in titles
    assert [g["level"] for g in got] == ["beginner", "intermediate", "advanced"]  # learning order
    assert got[0]["course"] is True


def test_search_handles_synonyms_and_symbols():
    catalog.upsert([vid(1, "JS crash course", "a", 5000), vid(2, "C# basics for beginners", "b", 4000)])
    assert [g["title"] for g in catalog.search("javascript")] == ["JS crash course"]
    assert [g["title"] for g in catalog.search("c#")] == ["C# basics for beginners"]


def test_prune_stale_removes_old_rows_and_index():
    catalog.upsert([vid(1, "Rust full course", "a", 5000)])
    with catalog.conn() as c:
        c.execute("UPDATE videos SET checked_at=?", (time.time() - 40 * 86400,))
    assert catalog.prune_stale(30) == 1
    assert catalog.count() == 0 and catalog.search("rust") == []


def test_sources_parse():
    pt = peertube.parse({"uuid": "abcd1234efgh", "name": "Docker intro", "duration": 900,
                         "channel": {"host": "tube.example.org", "displayName": "Ex"},
                         "thumbnailUrl": "https://tube.example.org/t.jpg", "isLive": False})
    assert pt["video_id"] == "pt:tube.example.org/abcd1234efgh" and pt["channel"] == "Ex"
    assert peertube.parse({"uuid": "abcd1234", "name": "x", "isLive": True}) is None
    assert peertube.parse({"uuid": "abcd1234", "name": "x", "channel": {"host": "bad host"}}) is None
    assert archive.seconds("1:02:03") == 3723 and archive.seconds("42:10") == 2530
    assert archive.seconds("2523.5") == 2523 and archive.seconds(None) == 0
    d = archive.parse({"identifier": "MIT6.006S20", "title": ["Lec 1 <b>x</b>"], "creator": ["MIT"], "runtime": "50:00"})
    assert d["video_id"] == "ia:MIT6.006S20" and d["duration"] == 3000 and "<b>" not in d["title"]


def _route(monkeypatch, handler):
    monkeypatch.setattr(httpx, "AsyncClient", lambda **kw: REAL_CLIENT(transport=httpx.MockTransport(handler), **kw))


def test_ingest_youtube_pages_budget_and_resume(monkeypatch):
    calls = {"playlist": 0}

    def handler(req):
        u = req.url.path
        if u.endswith("/channels"):
            return httpx.Response(200, json={"items": [{"contentDetails": {"relatedPlaylists": {"uploads": "UUabc"}}}]})
        if u.endswith("/playlistItems"):
            calls["playlist"] += 1
            tok = req.url.params.get("pageToken")
            n = {None: 0, "p2": 1, "p3": 2}[tok]
            nxt = {None: "p2", "p2": "p3", "p3": None}[tok]
            items = [{"contentDetails": {"videoId": f"id{n}{k:08d}"[:11]}} for k in range(3)]
            return httpx.Response(200, json={"items": items, **({"nextPageToken": nxt} if nxt else {})})
        if u.endswith("/videos"):
            ids = req.url.params["id"].split(",")
            return httpx.Response(200, json={"items": [{
                "id": i, "status": {"embeddable": True},
                "snippet": {"title": f"Python lesson {i}", "channelTitle": "Edu", "description": ""},
                "contentDetails": {"duration": "PT30M"}} for i in ids]})
        return httpx.Response(404)

    monkeypatch.setattr(youtube, "_client", lambda **kw: httpx.AsyncClient(transport=httpx.MockTransport(handler)))
    s = Settings(youtube_api_key="k")
    # budget: 1 (resolve) + 2 (page) + 2 (page) = 5 units -> stops after two pages
    r1 = asyncio.run(ingest.ingest_youtube(s, budget=5, max_pages=10, channels=["@edu"]))
    assert r1["videos"] == 6 and r1["units"] == 5 and catalog.count() == 6
    # next run resumes at the saved token, finishes the channel, adds only the last page
    r2 = asyncio.run(ingest.ingest_youtube(s, budget=100, max_pages=10, channels=["@edu"]))
    assert r2["videos"] == 3 and r2["channels"] == 1 and catalog.count() == 9
    # finished channels cost nothing
    r3 = asyncio.run(ingest.ingest_youtube(s, budget=100, max_pages=10, channels=["@edu"]))
    assert r3["units"] == 0 and r3["videos"] == 0


def test_ingest_youtube_without_key_is_clear():
    r = asyncio.run(ingest.ingest_youtube(Settings(youtube_api_key=""), 100, 5, ["@x"]))
    assert r["videos"] == 0 and "YOUTUBE_API_KEY" in r["errors"][0]


def test_ingest_open_filters_off_topic_and_resumes(monkeypatch):
    def pt_handler(req):
        start = int(req.url.params["start"])
        data = [] if start >= 50 else [
            {"uuid": "aaaa1111bbbb", "name": "Rust programming for beginners", "duration": 900, "channel": {"host": "t.example.org", "displayName": "T"}},
            {"uuid": "cccc2222dddd", "name": "My holiday vlog", "duration": 900, "channel": {"host": "t.example.org", "displayName": "T"}},
            {"uuid": "eeee3333ffff", "name": "Rust short", "duration": 30, "channel": {"host": "t.example.org", "displayName": "T"}},
        ]
        return httpx.Response(200, json={"total": 3, "data": data})

    def ia_handler(req):
        return httpx.Response(200, json={"response": {"numFound": 1, "docs": [
            {"identifier": "rust-lecture-1", "title": "Rust lecture one", "runtime": "55:00"}]}})

    _route(monkeypatch, lambda req: pt_handler(req) if "sepiasearch" in req.url.host else ia_handler(req))
    s = Settings()
    r = asyncio.run(ingest.ingest_open("peertube", s, ["rust"], max_pages=5))
    assert r["videos"] == 1  # vlog and the 30-second clip are rejected
    r = asyncio.run(ingest.ingest_open("archive", s, ["rust"], max_pages=5))
    assert r["videos"] == 1
    again = asyncio.run(ingest.ingest_open("peertube", s, ["rust"], max_pages=5))
    assert again["requests"] == 0  # finished: nothing re-fetched
    got = catalog.search("rust")
    assert {g["platform"] for g in got} == {"peertube", "archive"}


def test_topic_search_uses_catalog_then_falls_back(monkeypatch):
    s = Settings(youtube_api_key="")
    catalog.upsert([vid(i, f"Docker tutorial part {i}", "A", 3000) for i in range(30)])

    async def boom(*a, **k):
        raise AssertionError("live lookup must not run when the catalog is full")
    monkeypatch.setattr(pipeline, "_topic_live", boom)
    resp = asyncio.run(pipeline.search("docker", s))
    assert len(resp.results) == 30

    # thin catalog: live runs, open platforms are tried, and finds are saved back
    async def live(q, s):
        return pipeline.SearchResponse(query=q, results=[])
    monkeypatch.setattr(pipeline, "_topic_live", live)

    async def open_(topic, limit=20):
        return [{"video_id": "ia:zig-course", "title": "Zig programming course", "channel": "Uni",
                 "thumbnail": "", "published": None, "duration": 7200, "description": ""}]
    monkeypatch.setattr(pipeline, "_open_platforms", open_)
    resp = asyncio.run(pipeline.search("zig", s))
    assert [r.video_id for r in resp.results] == ["ia:zig-course"] and resp.results[0].platform == "archive"
    assert [g["video_id"] for g in catalog.search("zig")] == ["ia:zig-course"]  # remembered


@pytest.mark.skipif(not __import__("os").environ.get("LT_BENCH"), reason="set LT_BENCH=1 for the large synthetic benchmark")
def test_benchmark_synthetic():
    n = int(__import__("os").environ.get("LT_BENCH_N", "300000"))
    rnd = random.Random(7)
    topics = ["python", "docker", "c++", "rust", "kubernetes", "sql", "react", "linux", "calculus", "statistics"]
    kinds = ["full course for beginners", "tutorial", "advanced guide", "crash course", "lecture 4", "explained"]
    words = [f"w{i}" for i in range(3000)]
    t0 = time.time()
    batch = []
    for i in range(n):
        t = rnd.choice(topics)
        title = f"{t} {rnd.choice(kinds)} {rnd.choice(words)} {rnd.choice(words)}"
        batch.append({"video_id": f"b{i:010d}", "title": title, "channel": f"ch{i % 900}", "duration": rnd.choice([300, 3600, 20000]),
                      "thumbnail": "", "published": None})
        if len(batch) == 5000:
            catalog.upsert(batch)
            batch = []
    catalog.upsert(batch)
    build = time.time() - t0
    lat = []
    for q in topics * 5:
        t1 = time.time()
        res = catalog.search(q)
        lat.append(time.time() - t1)
        assert res
    lat.sort()
    print(json.dumps({"rows": catalog.count(), "build_seconds": round(build, 1),
                      "search_median_ms": round(lat[len(lat) // 2] * 1000, 1), "search_p95_ms": round(lat[int(len(lat) * .95)] * 1000, 1)}))


def test_auto_ingest_starts_only_when_enabled(monkeypatch):
    from fastapi.testclient import TestClient
    from app import main

    calls = []

    async def fake_run(s, budget=0, max_pages=0, **kw):
        calls.append(budget)
        return {"catalog": {"total": 0}}

    monkeypatch.setattr(main.ingest, "run", fake_run)
    monkeypatch.setattr(main, "get_settings", lambda: Settings(auto_ingest=False))
    with TestClient(main.app):
        pass
    assert calls == []
    monkeypatch.setattr(main, "get_settings", lambda: Settings(auto_ingest=True, ingest_budget=1000))
    with TestClient(main.app) as c:
        import time as _t
        _t.sleep(0.2)
        assert c.get("/api/catalog/stats").status_code == 200
    assert calls == [500]


def test_catalog_hits_get_community_evidence(monkeypatch):
    from app.models import Mention
    s = Settings(youtube_api_key="")
    rows = [vid(i, f"Python lesson {i}", f"Ch{i}", 3000) for i in range(30)]
    catalog.upsert(rows)
    target = rows[7]["video_id"]

    async def comm(query, s):
        return {target: {"threads": 3, "upvotes": 40, "worked": 1, "sources": {"github": 2, "lemmy": 1},
                         "near": None, "evidence": []}}
    monkeypatch.setattr(pipeline, "_community_for", comm)

    async def boom(*a, **k):
        raise AssertionError("live lookup must not run")
    monkeypatch.setattr(pipeline, "_topic_live", boom)
    resp = asyncio.run(pipeline.search("python", s))
    hit = next(r for r in resp.results if r.video_id == target)
    assert hit.threads == 3 and hit.sources == {"github": 2, "lemmy": 1}


def test_full_course_is_not_automatically_beginner():
    from app import relevance as r
    assert r.classify_level("Dynamic Programming 1D - Full Course - Python") is None
    assert r.classify_level("Python Full Course for Beginners") == "beginner"


def test_english_guess():
    from app import relevance as r
    assert r.is_english("Python Tutorial for Beginners")
    assert not r.is_english("Curso completo de Python desde cero")
    assert not r.is_english("Python tutorial in Hindi")
    assert not r.is_english("পাইথন টিউটোরিয়াল")


def test_quiz_validation_and_endpoint(monkeypatch):
    from fastapi.testclient import TestClient
    from app import main, quizgen
    good = {"q": "What is 1+1?", "options": ["1", "2", "3", "4"], "answer": 1, "why": "Arithmetic."}
    bad = [{"q": "x", "options": ["a", "b"], "answer": 0}, {"q": "y", "options": list("abcd"), "answer": 9}, "junk"]
    assert quizgen.clean([good, *bad]) == [good]

    async def fake(prompt, s, max_tokens=500, timeout=45):
        return {"questions": [good, *bad]}
    monkeypatch.setattr(quizgen.llm, "_complete", fake)
    monkeypatch.setattr(main, "get_settings", lambda: Settings(llm_api_key="k", llm_provider="openai", llm_base_url="http://x", llm_model="m"))
    r = TestClient(main.app).get("/api/quiz?topic=python")
    assert r.status_code == 200 and r.json()["questions"] == [good]


def test_courses_listing_and_video_lookup():
    from fastapi.testclient import TestClient
    from app import courses, main
    catalog.upsert([vid(1, "Introduction to Algorithms Lecture 1", "MIT OpenCourseWare", 3000),
                    vid(2, "Short clip", "MIT OpenCourseWare", 120),
                    vid(3, "Intro to Python", "Someone Else", 3000)])
    ids = [v.video_id for v in courses.listing("mit")]
    assert len(ids) == 1
    assert [v.video_id for v in courses.listing("mit", "algorithms")] == ids
    assert courses.listing("mit", "kubernetes") == []
    c = TestClient(main.app)
    assert next(p for p in c.get("/api/courses").json()["providers"] if p["slug"] == "mit")["videos"] == 1
    assert c.get("/api/courses/nope").status_code == 404
    assert c.get(f"/api/video/{ids[0]}").json()["title"].startswith("Introduction")
    assert c.get("/api/video/doesnotexist").status_code == 404


def test_shorts_are_separate_from_topic_search(monkeypatch):
    from fastapi.testclient import TestClient
    from app import main
    catalog.upsert([vid(1, "Python decorators in 45 seconds", "Ch", 45), vid(2, "Python loops explained", "Ch", 50),
                    vid(3, "Git rebase in 30 seconds", "Ch", 30), vid(4, "Python full lecture on decorators", "Ch", 1800)])
    assert [r["title"] for r in catalog.search("python decorators")] == ["Python full lecture on decorators"]
    rows, nxt = catalog.shorts("python")
    assert {r["title"] for r in rows} == {"Python decorators in 45 seconds", "Python loops explained"} and nxt is None
    allrows, _ = catalog.shorts("", limit=10, seed=1)
    assert len(allrows) == 3
    assert catalog.shorts("", limit=2, seed=1)[0] == catalog.shorts("", limit=2, seed=1)[0]  # stable for a seed
    monkeypatch.setattr(main, "get_settings", lambda: Settings(youtube_api_key=""))
    r = TestClient(main.app).get("/api/shorts?q=git").json()
    assert [v["title"] for v in r["videos"]] == ["Git rebase in 30 seconds"]


def test_shorts_fill_stores_short_results(monkeypatch):
    from app import pipeline
    s = Settings(youtube_api_key="k")

    async def ids(q, s, limit=8, short=False):
        assert short and "#shorts" in q
        return ["aaaaaaaaaaa", "bbbbbbbbbbb"]

    async def det(i, s):
        return {"aaaaaaaaaaa": vid(1, "Rust ownership in a minute", "X", 55) | {"video_id": "aaaaaaaaaaa"},
                "bbbbbbbbbbb": vid(2, "Rust book walkthrough", "X", 900) | {"video_id": "bbbbbbbbbbb"}}
    monkeypatch.setattr(pipeline.youtube, "search_ids", ids)
    monkeypatch.setattr(pipeline.youtube, "details", det)
    asyncio.run(pipeline.shorts_fill("rust", s))
    assert [r["title"] for r in catalog.shorts("rust")[0]] == ["Rust ownership in a minute"]


def test_problems_search_and_excerpt():
    import httpx
    from app import problems
    assert problems.excerpt("<p>Use <code>git stash</code> &amp; pop.</p><pre><code>git stash pop</code></pre>") == "Use git stash & pop.\n\ngit stash pop" or "git stash pop" in problems.excerpt("<pre><code>git stash pop</code></pre>")

    def handler(req: httpx.Request) -> httpx.Response:
        u = str(req.url)
        if "search/advanced" in u:
            return httpx.Response(200, json={"items": [
                {"question_id": 1, "accepted_answer_id": 11, "title": "How do I undo &quot;git add&quot;?", "link": "https://stackoverflow.com/q/1", "score": 50, "answer_count": 3, "tags": ["git"]},
                {"question_id": 2, "title": "unanswered", "link": "x", "score": 1}]})
        if "/answers/" in u:
            return httpx.Response(200, json={"items": [{"answer_id": 11, "score": 70, "body": "<p>Run <code>git restore --staged .</code></p>"}]})
        if "api.github.com" in u:
            return httpx.Response(200, json={"items": [{"title": "git add fails", "html_url": "https://github.com/o/r/issues/1", "repository_url": "https://api.github.com/repos/o/r",
                                                        "reactions": {"total_count": 4}, "comments": 9, "labels": [{"name": "bug"}]}]})
        return httpx.Response(404)
    real = httpx.AsyncClient
    import app.problems as P
    P.httpx.AsyncClient = lambda **kw: real(transport=httpx.MockTransport(handler), **kw)
    try:
        items = asyncio.run(P.search("undo git add", Settings(), sites=("stackoverflow",)))
    finally:
        P.httpx.AsyncClient = real
    qa = [i for i in items if i["kind"] == "qa"]
    assert len(qa) == 1 and qa[0]["title"] == 'How do I undo "git add"?' and "git restore --staged" in qa[0]["answer"]
    assert items[0]["kind"] == "qa" and any(i["kind"] == "issue" for i in items)


def test_course_shelves_and_search():
    from fastapi.testclient import TestClient
    from app import courses, main
    catalog.upsert([vid(1, "Operating Systems Lecture 1", "MIT OpenCourseWare", 3000),
                    vid(2, "Operating Systems full course", "freeCodeCamp.org", 20000),
                    vid(3, "Operating systems in 5 minutes", "Someone", 300)])
    c = TestClient(main.app)
    shelves = {s["slug"]: s for s in c.get("/api/courses/shelves").json()["shelves"]}
    assert set(shelves) == {"mit", "freecodecamp"} and shelves["mit"]["count"] == 1
    titles = [v["title"] for v in c.get("/api/courses/search?q=operating systems").json()["videos"]]
    assert "Operating systems in 5 minutes" not in titles and len(titles) == 2
    assert len({p["slug"] for p in courses.PROVIDERS}) == len(courses.PROVIDERS) >= 25


def test_course_shelves_load_in_slices():
    from fastapi.testclient import TestClient
    from app import main
    catalog.upsert([vid(1, "Operating Systems Lecture 1", "MIT OpenCourseWare", 3000),
                    vid(2, "Operating Systems full course", "freeCodeCamp.org", 20000)])
    c = TestClient(main.app)
    first = c.get("/api/courses/shelves?limit=1").json()
    assert len(first["shelves"]) == 1 and first["total"] == 2
    second = c.get("/api/courses/shelves?offset=1&limit=1").json()
    assert len(second["shelves"]) == 1 and second["shelves"][0]["slug"] != first["shelves"][0]["slug"]
    assert c.get("/api/courses/shelves?category=Math and science&limit=5").json()["total"] <= 2


def test_course_counts_match_the_per_provider_search():
    from app import courses
    catalog.upsert([vid(1, "Operating Systems Lecture 1", "MIT OpenCourseWare", 3000),
                    vid(2, "Operating Systems full course", "freeCodeCamp.org", 20000),
                    vid(3, "Short clip", "MIT OpenCourseWare", 120)])
    courses._cache.clear()
    got = courses.counts()
    with catalog.conn() as c:
        for p in courses.PROVIDERS:
            w, args = courses._where(p)
            assert got[p["slug"]] == c.execute(f"SELECT COUNT(*) FROM videos WHERE {w} AND duration >= 600", args).fetchone()[0], p["slug"]


def test_shorts_page_fills_itself_when_empty(monkeypatch):
    from fastapi.testclient import TestClient
    from app import main, pipeline
    calls = []

    async def ids(q, s, limit=8, short=False):
        calls.append(q)
        n = len(calls)
        return [f"s{n:010d}"[:11]]

    async def det(i, s):
        return {x: vid(1, f"Quick tip {x}", "Ch", 40) | {"video_id": x} for x in i}
    monkeypatch.setattr(pipeline.youtube, "search_ids", ids)
    monkeypatch.setattr(pipeline.youtube, "details", det)
    monkeypatch.setattr(main, "get_settings", lambda: Settings(youtube_api_key="k"))
    r = TestClient(main.app).get("/api/shorts").json()
    assert len(calls) == len(pipeline.SEED_TOPICS) and len(r["videos"]) == len(pipeline.SEED_TOPICS)
    TestClient(main.app).get("/api/shorts")  # the guard is remembered: no second round of searches
    assert len(calls) == len(pipeline.SEED_TOPICS)


def test_admin_ingest_needs_key_and_reports(monkeypatch):
    import asyncio as aio
    from fastapi.testclient import TestClient
    from app import main
    monkeypatch.setattr(main, "get_settings", lambda: Settings(admin_key="secret", youtube_api_key=""))
    called = {}

    async def fake_run(s, budget=0, max_pages=0, only=None, **kw):
        called["only"] = only
        return {"catalog": {"total": 1}}
    monkeypatch.setattr(main.ingest, "run", fake_run)
    c = TestClient(main.app)
    assert c.get("/api/admin/ingest").status_code == 404
    assert c.get("/api/admin/ingest?key=wrong").status_code == 404
    assert c.get("/api/admin/report?key=wrong").status_code == 404
    r = c.get("/api/admin/ingest?key=secret&only=youtube").json()
    assert r["status"] == "started"
    import time
    time.sleep(0.2)
    rep = c.get("/api/admin/report?key=secret").json()
    assert rep["report"] == {"catalog": {"total": 1}} and called["only"] == "youtube"
    monkeypatch.setattr(main, "get_settings", lambda: Settings(admin_key="", youtube_api_key=""))
    assert c.get("/api/admin/ingest?key=").status_code == 404  # switched off when no ADMIN_KEY


def test_finished_channel_is_rechecked_for_new_uploads(monkeypatch):
    import asyncio, json, time
    from app import ingest, catalog
    from app.sources import yt_channels

    key = "yt:@refreshtest"
    catalog.set_state(key, json.dumps({"playlist": "UUx", "done": True, "at": time.time() - 3 * 86400}))
    pages = []

    async def fake_page(pl, s, token=None):
        pages.append(token)
        return [{"video_id": "newvid12345", "platform": "youtube", "title": "Fresh upload", "channel": "c",
                 "description": "", "duration": 600, "published": "2026-12-01", "thumbnail": ""}], None

    monkeypatch.setattr(yt_channels, "page", fake_page)
    out = asyncio.run(ingest.ingest_youtube(Settings(youtube_api_key="k"), 100, 3, ["@refreshtest"]))
    assert pages == [None] and out["videos"] == 1 and out["units"] == 2
    again = asyncio.run(ingest.ingest_youtube(Settings(youtube_api_key="k"), 100, 3, ["@refreshtest"]))
    assert again["units"] == 0  # checked just now, so it is left alone

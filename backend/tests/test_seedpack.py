import asyncio
import gzip
import json

import pytest

from app import catalog, db, feed, quality, seedpack
from app.config import Settings, get_settings


@pytest.fixture(autouse=True)
def fresh_db(tmp_path, monkeypatch):
    monkeypatch.setenv("DB_PATH", str(tmp_path / "t.db"))
    monkeypatch.setenv("DEMO_MODE", "")
    catalog._ready.clear()
    feed._pool.key = None
    yield
    catalog._ready.clear()


def row(i, title, channel="Chan", views=50000, likes=2000, duration=3600, platform="youtube", **kw):
    vid = f"id{i:09d}"[:11] if platform == "youtube" else f"ia:item{i}"
    return {"video_id": vid, "title": title, "channel": channel, "duration": duration, "views": views, "likes": likes,
            "platform": platform, "score": quality.score(views, likes, duration, False, False), "description": "d" * 500,
            "thumbnail": f"https://i.ytimg.com/vi/{vid}/mqdefault.jpg", "published": "2024-01-01T00:00:00Z", **kw}


def test_quality_prefers_popular_liked_courses():
    assert quality.score(1_000_000, 40_000, 7200, True, False) > quality.score(1_000_000, 1_000, 7200, False, False)
    assert quality.score(1_000_000, 30_000, 7200, False, False) > quality.score(20_000, 900, 7200, False, False)
    assert quality.score(10_000, 100, 120, False, False) < quality.score(10_000, 100, 3600, False, False)  # tiny clips rank lower
    assert quality.score(0, 0, 3600, False, False) == quality.NO_VIEWS  # platforms without view counts sit in the middle


def test_pick_caps_channels_dedupes_and_filters():
    rows = [row(i, f"Course {i}", channel="Big", views=900_000 - i) for i in range(30)]
    rows += [row(100 + i, f"Other {i}", channel=f"C{i}", views=100_000) for i in range(5)]
    rows.append(row(200, "Course 1", channel="Big", views=800_000))          # same title + channel: duplicate
    rows.append(row(201, "Obscure", channel="Tiny", views=300))                # too few views
    rows.append(row(202, "Quick tip", channel="Tiny", views=90_000, duration=45))  # a short, not requested
    got = seedpack.pick(rows, limit=100, per_channel=10)
    titles = [r["title"] for r in got]
    assert sum(r["channel"] == "Big" for r in got) == 10 and "Course 0" in titles  # best ones from Big survive
    assert titles.count("Course 1") == 1 and "Obscure" not in titles and "Quick tip" not in titles
    assert len(got) == 15


def test_pick_limits_platforms_without_views_and_keeps_shorts_apart():
    rows = [row(i, f"Yt {i}", channel=f"Y{i}", views=50_000 + i) for i in range(20)]
    rows += [row(i, f"Open {i}", channel=f"O{i}", views=0, likes=0, platform="archive") for i in range(20)]
    rows += [row(500 + i, f"Short {i}", channel=f"S{i}", views=900_000, duration=30) for i in range(5)]
    got = seedpack.pick(rows, limit=30, shorts=3, open_share=0.2)
    assert sum(r["platform"] == "archive" for r in got) == 6          # at most 20 % of 30, even though 20 are available
    assert sum(r["platform"] == "youtube" and r["duration"] > 240 for r in got) == 20  # every proven video comes first
    assert sum(r["duration"] == 30 for r in got) == 3                 # shorts are counted apart from the limit


def test_export_then_load_roundtrip(tmp_path):
    catalog.upsert([
        {"video_id": "a" * 11, "title": "Learn Python full course", "channel": "Code", "duration": 14400, "views": 4_000_000,
         "likes": 120_000, "thumbnail": f"https://i.ytimg.com/vi/{'a' * 11}/mqdefault.jpg", "published": "2023-02-02T00:00:00Z",
         "description": "x" * 900},
        {"video_id": "b" * 11, "title": "Rust ownership explained", "channel": "Rusty", "duration": 1800, "views": 500_000,
         "likes": 20_000, "thumbnail": "https://example.com/custom.jpg"},
        {"video_id": "c" * 11, "title": "Nobody watched this", "channel": "Meh", "duration": 1800, "views": 12},
    ], source="test")
    pack = tmp_path / "pack.jsonl.gz"
    report = seedpack.export(str(pack), limit=100, shorts=0, desc_chars=200)
    assert report["videos"] == 2 and report["megabytes"] < 1 and not report["warning"]
    first = json.loads(gzip.open(pack, "rt").readline())
    assert first["meta"]["count"] == 2
    meta, rows = seedpack.read(str(pack))
    by = {r["video_id"]: r for r in rows}
    assert len(by["a" * 11]["description"]) == 200
    assert by["a" * 11]["thumbnail"].endswith(f"/vi/{'a' * 11}/mqdefault.jpg")  # rebuilt, not stored
    assert by["b" * 11]["thumbnail"] == "https://example.com/custom.jpg"

    # a brand new, empty database (what a free host has after every restart) is filled from the file alone
    import os
    os.environ["DB_PATH"] = str(tmp_path / "second.db")
    catalog._ready.clear()
    assert catalog.count() == 0
    assert seedpack.load_if_needed(str(pack)) == 2
    assert catalog.count() == 2
    assert seedpack.load_if_needed(str(pack)) == 0                           # same pack: nothing to do
    assert [r["video_id"] for r in catalog.search("python course")][:1] == ["a" * 11]  # and it is searchable


def test_missing_or_damaged_pack_is_harmless(tmp_path):
    assert seedpack.load_if_needed(str(tmp_path / "nope.gz")) == 0
    bad = tmp_path / "bad.gz"
    bad.write_bytes(b"not gzip at all")
    assert seedpack.load_if_needed(str(bad)) == 0


def test_feed_works_from_the_pack_alone_and_is_shared():
    catalog.bulk_load([row(i, f"Learn Python lesson {i}", channel=f"Ch{i % 7}", views=10_000 * (i + 1)) for i in range(40)])
    s = Settings()
    first = asyncio.run(feed.get_feed(s, None, None, limit=10, seed=1))
    assert not first["demo"] and first["note"] is None and first["total"] == 40
    assert first["categories"] and first["tree"]
    built = feed._pool.built
    second = asyncio.run(feed.get_feed(s, "Python", None, limit=10, offset=10, seed=1))
    assert feed._pool.built == built            # the prepared list was reused, not rebuilt
    assert second["videos"] and all("evidence" not in v or not v["evidence"] for v in second["videos"])


def test_feed_rows_best_first_and_slim():
    catalog.bulk_load([row(1, "Low", views=2_000), row(2, "High", views=2_000_000, likes=90_000)])
    rows = catalog.feed_rows(10)
    assert [r["title"] for r in rows] == ["High", "Low"]
    assert "description" not in rows[0]


def test_old_database_gets_the_new_columns(tmp_path, monkeypatch):
    import sqlite3
    path = tmp_path / "old.db"
    c = sqlite3.connect(path)
    c.executescript("""CREATE TABLE videos (video_id TEXT PRIMARY KEY, platform TEXT NOT NULL, title TEXT NOT NULL,
      channel TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '', topics TEXT NOT NULL DEFAULT '',
      duration INTEGER NOT NULL DEFAULT 0, published TEXT, thumbnail TEXT NOT NULL DEFAULT '', level TEXT,
      course INTEGER NOT NULL DEFAULT 0, free_course INTEGER NOT NULL DEFAULT 0, source TEXT NOT NULL DEFAULT '',
      added_at REAL NOT NULL, checked_at REAL NOT NULL);""")
    c.execute("INSERT INTO videos(video_id,platform,title,added_at,checked_at) VALUES('x'||'y'*10,'youtube','Old row',1,1)")
    c.commit(); c.close()
    monkeypatch.setenv("DB_PATH", str(path))
    catalog._ready.clear()
    assert catalog.count() == 1
    assert catalog.feed_rows(5) == [] or "score" in catalog.feed_rows(5)[0]
    assert catalog.upsert([{"video_id": "z" * 11, "title": "New row", "views": 5}], source="t") == 1


def test_search_stage_is_resumable_and_stores_views(monkeypatch):
    import httpx
    from app import ingest
    from app.sources import youtube
    searched = []

    def handler(req):
        p = req.url.path
        if p.endswith("/search"):
            assert req.url.params["order"] == "viewCount"
            searched.append(req.url.params["q"])
            return httpx.Response(200, json={"items": [{"id": {"videoId": "a" * 11}}, {"id": {"videoId": "b" * 11}}]})
        ids = req.url.params["id"].split(",")
        titles = {"a" * 11: "Rust full course for beginners", "b" * 11: "Cat videos compilation"}
        return httpx.Response(200, json={"items": [{
            "id": i, "status": {"embeddable": True}, "statistics": {"viewCount": "2500000", "likeCount": "90000"},
            "snippet": {"title": titles[i], "channelTitle": "Edu", "description": ""},
            "contentDetails": {"duration": "PT3H"}} for i in ids]})

    monkeypatch.setattr(youtube, "_client", lambda **kw: httpx.AsyncClient(transport=httpx.MockTransport(handler)))
    s = Settings(youtube_api_key="k")
    r1 = asyncio.run(ingest.ingest_search(s, budget=101, topics=["rust"]))   # money for exactly one query
    assert r1["queries"] == 1 and r1["units"] == 101 and r1["videos"] == 1    # the off-topic cat video is dropped
    got = catalog.get("a" * 11)
    assert got["views"] == 2_500_000 and got["likes"] == 90_000 and got["score"] > 7
    r2 = asyncio.run(ingest.ingest_search(s, budget=1000, topics=["rust"]))   # resumes with the second query only
    assert r2["queries"] == 1 and len(searched) == 2 and searched[0] != searched[1]
    r3 = asyncio.run(ingest.ingest_search(s, budget=1000, topics=["rust"]))   # everything done: free
    assert r3["queries"] == 0 and r3["units"] == 0
    assert asyncio.run(ingest.ingest_search(Settings(youtube_api_key=""), 500, ["rust"]))["errors"]


def test_build_runs_every_stage_then_writes_the_pack(tmp_path, monkeypatch):
    from app import ingest
    calls = []

    def stage(name, rows=()):
        async def f(*a, **k):
            calls.append(name)
            catalog.upsert(list(rows), source=name)
            return {"videos": len(rows), "units": 1, "errors": []}
        return f

    good = [{"video_id": "g" * 11, "title": "Great course", "channel": "C", "duration": 7200, "views": 900_000, "likes": 30_000}]
    monkeypatch.setattr(ingest, "ingest_youtube", stage("channels", good))
    monkeypatch.setattr(ingest, "ingest_shorts", stage("shorts"))
    monkeypatch.setattr(ingest, "ingest_search", stage("search"))

    async def boom(*a, **k):
        calls.append("peertube")
        raise RuntimeError("peertube is down")   # one broken source must not lose the others
    monkeypatch.setattr(ingest, "ingest_open", boom)
    out = tmp_path / "p.gz"
    rep = asyncio.run(seedpack._build(Settings(youtube_api_key="k"), str(out), 100, 0))
    assert calls[:3] == ["channels", "shorts", "search"] and "peertube" in calls
    assert rep["peertube"]["error"] and rep["pack"]["videos"] == 1 and out.exists()
    # the quota split fits in one day: 3200 + 600 + 5800 = 9600 of the free 10,000

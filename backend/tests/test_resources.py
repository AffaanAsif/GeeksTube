import asyncio

import httpx
from fastapi.testclient import TestClient

from app import edu, resources, roadmaps
from app.config import Settings
from app.sources import articles, papers

ARXIV_XML = """<feed xmlns="http://www.w3.org/2005/Atom"><entry>
<id>http://arxiv.org/abs/1706.03762</id><title>Attention Is All You Need</title>
<summary>The dominant sequence models based on transformers...</summary><published>2017-06-12T00:00:00Z</published>
<author><name>A. Vaswani</name></author>
<link title="pdf" href="http://arxiv.org/pdf/1706.03762"/></entry></feed>"""


def _mock(monkeypatch, module, handler):
    real = httpx.AsyncClient
    monkeypatch.setattr(module.httpx, "AsyncClient", lambda **kw: real(transport=httpx.MockTransport(handler), **kw))


def test_papers_merge_and_dedupe(monkeypatch):
    def handler(req: httpx.Request) -> httpx.Response:
        if "arxiv" in req.url.host:
            return httpx.Response(200, text=ARXIV_XML)
        if "semanticscholar" in req.url.host:
            return httpx.Response(200, json={"data": []})
        return httpx.Response(200, json={"results": [
            {"title": "Attention is all you need", "doi": "https://doi.org/10.x", "publication_year": 2017,
             "cited_by_count": 100000, "open_access": {"is_oa": True, "oa_url": "https://x/p.pdf"},
             "authorships": [{"author": {"display_name": "A. Vaswani"}}]},
            {"title": "Another paper on transformers", "doi": "https://doi.org/10.y", "publication_year": 2020,
             "cited_by_count": 5, "open_access": {"is_oa": False}, "authorships": []},
        ]})

    _mock(monkeypatch, papers, handler)
    out = asyncio.run(papers.search("transformers", Settings()))
    titles = [p.title.lower() for p in out]
    assert titles.count("attention is all you need") == 1  # arXiv + OpenAlex copies merged
    assert out[0].pdf_url and out[0].kind == "paper"
    assert len(out) == 2


def test_articles_skip_video_and_social_links(monkeypatch):
    def handler(req: httpx.Request) -> httpx.Response:
        if "wikipedia" in req.url.host:
            return httpx.Response(200, json={"query": {"search": [{"title": "Docker (software)", "snippet": "a <b>tool</b>"}]}})
        if "dev.to" in req.url.host:
            return httpx.Response(200, json=[])
        return httpx.Response(200, json={"hits": [
            {"title": "Good docs for docker", "url": "https://docs.example.com/x", "points": 80, "num_comments": 3},
            {"title": "A docker video", "url": "https://youtube.com/watch?v=abc", "points": 90, "num_comments": 1},
        ]})

    _mock(monkeypatch, articles, handler)
    out = asyncio.run(articles.search("docker", Settings()))
    assert [a.title for a in out] == ["Docker (software)", "Good docs for docker"]
    assert out[0].summary == "a tool"


def test_resources_cache_skips_misses(monkeypatch):
    calls = []

    async def fake_papers(q, s, **kw):
        calls.append(q)
        return []

    async def fake_articles(q, s, **kw):
        return []

    resources._cache.clear()
    monkeypatch.setattr(resources.papers, "search", fake_papers)
    monkeypatch.setattr(resources.articles, "search", fake_articles)
    asyncio.run(resources.find("x y", Settings()))
    asyncio.run(resources.find("x y", Settings()))
    assert len(calls) == 2  # a total miss is not cached


def test_roadmaps_api():
    from app.main import app

    c = TestClient(app)
    lst = c.get("/api/roadmaps").json()
    assert len(lst) >= 7 and all(r["steps"] >= 5 for r in lst)
    one = c.get(f"/api/roadmaps/{lst[0]['slug']}").json()
    assert all(s["query"] and s["labs"] and s["docs"] for s in one["steps"])
    assert c.get("/api/roadmaps/nope").status_code == 404
    assert roadmaps.get("cpp")["title"] == "C++"


def test_git_and_github_roadmap_is_available():
    roadmap = roadmaps.get("git-github")
    assert roadmap is not None
    assert len(roadmap["steps"]) >= 5
    assert [step["level"] for step in roadmap["steps"]] == [
        "beginner", "beginner", "intermediate", "intermediate", "advanced"
    ]


def test_free_course_flag():
    assert edu.is_free_course("freeCodeCamp.org")
    assert edu.is_free_course("MIT OpenCourseWare")
    assert not edu.is_free_course("Random Vlogs")


def test_papers_drop_off_topic_and_page(monkeypatch):
    seen = {}

    def handler(req: httpx.Request) -> httpx.Response:
        seen[req.url.host] = dict(req.url.params)
        if "arxiv" in req.url.host:
            return httpx.Response(200, text=ARXIV_XML.replace("Attention Is All You Need", "Templates in C++ explained").replace("transformers", "generic code"))
        if "semanticscholar" in req.url.host:
            return httpx.Response(200, json={"data": []})
        return httpx.Response(200, json={"results": [
            {"title": "Protein folding with deep nets", "doi": "https://doi.org/1", "publication_year": 2020,
             "cited_by_count": 9, "open_access": {"is_oa": False}, "authorships": []},
            {"title": "A C++ library for graphs", "doi": "https://doi.org/2", "publication_year": 2021,
             "cited_by_count": 3, "open_access": {"is_oa": True, "oa_url": "https://x/g.pdf"}, "authorships": []},
        ]})

    _mock(monkeypatch, papers, handler)
    out = asyncio.run(papers.search("C++", Settings(), page=3, sort="cited"))
    assert [p.title for p in out] == ["A C++ library for graphs", "Templates in C++ explained"] or {
        p.title for p in out} == {"A C++ library for graphs", "Templates in C++ explained"}
    assert "Protein folding with deep nets" not in [p.title for p in out]
    assert seen["api.openalex.org"]["page"] == "3"
    assert seen["export.arxiv.org"]["start"] == "40"
    assert 'ti:"c++"' in seen["export.arxiv.org"]["search_query"]


def test_roadmaps_are_complete_and_well_formed():
    import re

    for r in roadmaps._all():
        assert r["capstone"]["title"] and len(r["steps"]) >= 5
        levels = [s["level"] for s in r["steps"]]
        assert levels[0] == "beginner" and levels[-1] == "advanced", r["slug"]
        assert [x for x in levels] == sorted(levels, key=["beginner", "intermediate", "advanced"].index), r["slug"]
        for st in r["steps"]:
            for key in ("title", "summary", "outcome", "query", "papers", "articles"):
                assert st[key], (r["slug"], key)
            assert st["hours"] > 0 and len(st["labs"]) >= 2 and len(st["docs"]) >= 2
            for link in st["labs"] + st["docs"]:
                assert re.match(r"^https://[\w.-]+\.[a-z]{2,}(/|$)", link["url"]), link


def test_generated_roadmap_is_cleaned_and_needs_a_key(monkeypatch):
    from app import llm, roadmapgen

    good = {"title": "Learn Go", "steps": [
        {"title": "Syntax", "level": "Beginner", "hours": "6", "query": "go tutorial"},
        {"title": "Concurrency", "level": "weird", "hours": 500, "query": "go concurrency", "labs": ["http://fake"]},
        {"title": "", "query": "x"},
        {"title": "Services", "level": "advanced", "query": "go web services"},
    ]}
    road = roadmapgen.clean(good)
    assert [s["level"] for s in road["steps"]] == ["beginner", "intermediate", "advanced"]
    assert road["steps"][1]["hours"] == 80 and all("fake" not in l["url"] for l in road["steps"][1]["labs"])  # no invented links
    assert roadmapgen.clean({"steps": [{"title": "a", "query": "b"}]}) is None

    from app.main import app

    c = TestClient(app)
    monkeypatch.setenv("LLM_API_KEY", "")
    assert c.post("/api/roadmaps/generate", json={"goal": "learn go"}).status_code == 503
    monkeypatch.setenv("LLM_API_KEY", "k")

    async def fake(prompt, s, max_tokens=500, timeout=45):
        assert "learn go" in prompt and "8 hours per week" in prompt
        return good

    monkeypatch.setattr(llm, "_complete", fake)
    out = c.post("/api/roadmaps/generate", json={"goal": "learn go", "hours_per_week": 8})
    assert out.status_code == 200 and out.json()["steps"][0]["title"] == "Syntax"


def test_json_reader_handles_messy_model_replies():
    from app import llm
    assert llm._json('```json\n{"a": 1}\n```') == {"a": 1}
    assert llm._json('Sure! {"a": 1, "steps": [1,2,],}') == {"a": 1, "steps": [1, 2]}
    messy = '{\n "hours": 6, // realistic\n "x": "a // b"\n}'
    assert llm._json(messy)["hours"] == 6
    assert llm._json("no json here") == {}


def test_wrapped_roadmap_is_accepted():
    from app import roadmapgen
    step = {"title": "Basics", "level": "beginner", "hours": 5, "query": "docker basics"}
    data = {"roadmap": {"title": "T", "steps": [step, dict(step, title="B"), dict(step, title="C")]}}
    assert roadmapgen.clean(data)["steps"][0]["title"] == "Basics"

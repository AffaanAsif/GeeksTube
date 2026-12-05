import asyncio

import httpx

from app.config import Settings
from app.sources import communities

REAL = httpx.AsyncClient
S = Settings()


def mock(monkeypatch, handler):
    monkeypatch.setattr(httpx, "AsyncClient", lambda **kw: REAL(transport=httpx.MockTransport(handler), **kw))


YT = "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
YT2 = "https://youtu.be/aaaaaaaaaaa?t=90"


def test_awesome_lists(monkeypatch):
    def h(req):
        if "search/repositories" in str(req.url):
            return httpx.Response(200, json={"items": [{"full_name": "x/awesome-docker", "stargazers_count": 5000,
                                                         "html_url": "https://github.com/x/awesome-docker"}]})
        if "/readme" in str(req.url):
            return httpx.Response(200, text=f"# Awesome Docker\n- [Great course]({YT}) - start here\n- [Other]({YT2})\nno link\n")
        return httpx.Response(404)
    mock(monkeypatch, h)
    got = asyncio.run(communities.awesome("docker", S))
    assert {m.video_id for m in got} == {"dQw4w9WgXcQ", "aaaaaaaaaaa"}
    assert got[0].source == "github" and got[0].votes == 100 and got[0].thread_id == "gh:x/awesome-docker"
    assert [m.start for m in got if m.video_id == "aaaaaaaaaaa"] == [90]


def test_discourse_reads_topic_posts(monkeypatch):
    def h(req):
        u = str(req.url)
        if req.url.host != "forum.freecodecamp.org":
            return httpx.Response(404)
        if "search.json" in u:
            return httpx.Response(200, json={"topics": [{"id": 77}]})
        if "/t/77.json" in u:
            return httpx.Response(200, json={"post_stream": {"posts": [
                {"cooked": f'<p>Try this <a href="{YT}">video</a>, it worked</p>', "score": 20,
                 "actions_summary": [{"id": 2, "count": 4}]}]}})
        return httpx.Response(404)
    mock(monkeypatch, h)
    got = asyncio.run(communities.discourse("javascript", S))
    assert len(got) == 1 and got[0].source == "discourse" and got[0].votes == 8
    assert got[0].thread_url == "https://forum.freecodecamp.org/t/77"


def test_lobsters_and_lemmy(monkeypatch):
    def h(req):
        if req.url.host == "lobste.rs":
            return httpx.Response(200, json=[{"url": YT, "title": "Rust intro", "score": 12, "short_id": "ab1",
                                              "comments_url": "https://lobste.rs/s/ab1"}])
        if req.url.host == "lemmy.world":
            if req.url.params["type_"] == "Posts":
                return httpx.Response(200, json={"posts": [{"post": {"url": YT2, "name": "Best rust course", "id": 5, "ap_id": "https://lemmy.world/post/5"},
                                                              "counts": {"score": 30}, "community": {"name": "programming"}}]})
            return httpx.Response(200, json={"comments": [{"comment": {"content": f"watch {YT}", "ap_id": "https://lemmy.world/comment/9"},
                                                            "counts": {"score": 3}, "post": {"id": 5}, "community": {"name": "rust"}}]})
        return httpx.Response(404)
    mock(monkeypatch, h)
    lb = asyncio.run(communities.lobsters("rust", S))
    assert lb[0].source == "lobsters" and lb[0].votes == 12
    lm = asyncio.run(communities.lemmy("rust", S))
    assert {m.video_id for m in lm} == {"aaaaaaaaaaa", "dQw4w9WgXcQ"} and all(m.source == "lemmy" for m in lm)


def test_failures_never_raise(monkeypatch):
    def boom(req):
        raise httpx.ConnectError("down")
    mock(monkeypatch, boom)
    assert asyncio.run(communities.all_open("python", S)) == []
    mock(monkeypatch, lambda req: httpx.Response(500))
    assert asyncio.run(communities.all_open("python", S)) == []
    mock(monkeypatch, lambda req: httpx.Response(200, text="not json"))
    assert asyncio.run(communities.all_open("python", S)) == []

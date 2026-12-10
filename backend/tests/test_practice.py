import asyncio

from fastapi.testclient import TestClient

from app import catalog, llm, main, practice
from tests.test_catalog import vid  # reuse the catalog test helper


def good(n=2, lang="python"):
    return {"problems": [{"title": f"Sum {i}", "statement": "Add two numbers. Example: 1 2 -> 3", "language": lang,
                          "starter": "a, b = map(int, input().split())\n# write your code", "solution": "print(1)",
                          "hint": "use +", "tests": [{"input": "1 2", "expected": "3"}, {"input": "2 2", "expected": "4"}]}
                         for i in range(n)]}


def test_clean_keeps_good_and_drops_bad():
    raw = good(1)["problems"] + [{"title": "x"}, "junk", {"title": "t", "statement": "s", "language": "python",
                                                         "tests": [{"input": "1", "expected": "1"}]}]  # only one test
    out = practice.clean(raw)
    assert len(out) == 1 and out[0]["label"] == "Python" and out[0]["id"] == "p1"


def test_clean_forces_the_chosen_language():
    out = practice.clean(good(1, "javascript")["problems"], "cpp")
    assert out[0]["language"] == "cpp" and out[0]["label"] == "C++"


def test_same_ignores_trailing_space_and_blank_lines():
    assert practice.same("3 \n\n", "3") and practice.same("a\r\nb\n", "a\nb") and not practice.same("3", "4")


def test_norm_lang():
    assert practice.norm_lang("C++") == "cpp" and practice.norm_lang("JS") == "javascript" and practice.norm_lang("cobol") == ""


def test_practice_endpoint(monkeypatch):
    catalog.upsert([vid(1, "Python loops tutorial", "Some Channel", 1800)])
    vid_id = catalog.search("Python loops", limit=1)[0]["video_id"]
    monkeypatch.setenv("LLM_API_KEY", "x")
    practice._cache.clear()

    async def fake(prompt, s, max_tokens=500, timeout=45):
        assert "Python loops tutorial" in prompt
        return good(3)
    monkeypatch.setattr(llm, "_complete", fake)
    c = TestClient(main.app)
    r = c.get(f"/api/practice?video_id={vid_id}&lang=python&n=3")
    assert r.status_code == 200 and len(r.json()["problems"]) == 3
    assert c.get("/api/practice").status_code == 422
    assert c.get("/api/practice?topic=loops&lang=cobol").status_code == 422
    assert c.get("/api/practice?video_id=zzzzzzzzzzz").status_code == 404


def test_practice_needs_a_key(monkeypatch):
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    assert TestClient(main.app).get("/api/practice?topic=loops").status_code == 503


def test_run_needs_a_runner_and_is_limited(monkeypatch):
    monkeypatch.delenv("JUDGE0_URL", raising=False)
    c = TestClient(main.app)
    body = {"language": "cpp", "code": "int main(){}", "stdin": ""}
    assert c.post("/api/run", json=body).status_code == 503
    assert c.post("/api/run", json={**body, "language": "cobol"}).status_code == 422
    monkeypatch.setenv("JUDGE0_URL", "http://runner.invalid")

    async def fake(lang, code, stdin, s):
        return {"stdout": "hi\n", "stderr": "", "status": "Accepted", "ok": True, "time": "0.01"}
    monkeypatch.setattr(practice, "run", fake)
    practice._hits.clear()
    r = c.post("/api/run", json=body)
    assert r.status_code == 200 and r.json()["stdout"] == "hi\n"
    practice._hits.clear()
    codes = [c.post("/api/run", json=body).status_code for _ in range(22)]
    assert codes.count(429) >= 2


def test_api_is_rate_limited_per_address():
    from fastapi.testclient import TestClient
    from app.main import app
    c = TestClient(app)
    codes = [c.get("/api/search?q=python", headers={"x-forwarded-for": "9.9.9.9"}).status_code for _ in range(40)]
    assert 429 in codes
    # a faked first address must not give a fresh allowance
    assert c.get("/api/search?q=python", headers={"x-forwarded-for": "1.2.3.4, 9.9.9.9"}).status_code == 429


def test_feedback_rejects_junk_video_ids():
    from fastapi.testclient import TestClient
    from app.main import app
    c = TestClient(app)
    assert c.post("/api/feedback", json={"video_id": "a b<script>", "query": "x", "solved": True}).status_code == 400

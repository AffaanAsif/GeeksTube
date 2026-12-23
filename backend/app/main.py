import asyncio
import logging
import re
import secrets
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi import Path as UrlPath
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from pydantic import BaseModel, Field

from . import ratelimit
from . import explain as explainer
from . import catalog, courselib, courses, practice, problems, db, feed, ingest, pipeline, quizgen, repos, resources, roadmapgen, roadmaps, seedpack
from .config import get_settings
from .sources import youtube
from .models import FeedbackIn, HomeResponse, ResourcesResponse, SearchResponse


@asynccontextmanager
async def lifespan(_: FastAPI):
    with db.conn():  # create tables on startup
        pass
    db.import_snapshot(get_settings().snapshot_path)  # ships real results with the app
    try:  # the curated video pack ships inside the repository, so a restart never starts from zero
        added = await asyncio.to_thread(seedpack.load_if_needed)
        logging.getLogger("geekstube").info("video pack: %s videos added", added)
    except Exception:
        logging.getLogger("geekstube").exception("could not load the video pack")
    try:  # the recommended-course pack ships inside the repository too
        logging.getLogger("geekstube").info("course pack: %s courses loaded", await asyncio.to_thread(courselib.load_if_needed))
    except Exception:
        logging.getLogger("geekstube").exception("could not load the course pack")
    async def _warm():  # build the shared feed now, so the first visitor does not wait for it
        try:
            await feed._shared_pool(db.feed_stamp()[1])
            await asyncio.to_thread(courses.rows, 12, "", 0, 8)  # the first page of shelves, cached for the first visitor
            await asyncio.to_thread(courses.counts)
        except Exception:
            logging.getLogger("geekstube").exception("feed warm-up failed")
    warm = asyncio.create_task(_warm())
    task = asyncio.create_task(_auto_ingest()) if get_settings().auto_ingest else None
    yield
    if task:
        task.cancel()


async def _auto_ingest():
    """AUTO_INGEST=1: keep filling the video catalog in the background, twice a day, so a hosted
    copy needs no terminal. Progress is saved, so each round continues where the last stopped."""
    s = get_settings()
    log = logging.getLogger("geekstube.ingest")
    while True:
        try:
            # twice a day, each round with half of the daily quota; finished channels are re-checked for new uploads
            report = await ingest.run(s, budget=max(s.ingest_budget // 2, 500), max_pages=5)
            log.info("catalog now %s", report["catalog"])
        except asyncio.CancelledError:
            raise
        except Exception:
            log.exception("auto ingest failed; will retry later")
        await asyncio.sleep(12 * 3600)


app = FastAPI(title="GeeksTube API", version="0.1.0", lifespan=lifespan)
settings = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_origin_regex=r"https://([a-z0-9-]+\.vercel\.app|([a-z0-9-]+\.)?geekstube\.tech)",  # Vercel addresses and geekstube.tech work with no setup; other domains go in CORS_ORIGINS
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=500)


@app.middleware("http")
async def limit_requests(request: Request, call_next):
    if request.url.path.startswith("/api/") and request.method != "OPTIONS" and request.url.path not in ("/api/health", "/api/admin/ingest"):
        ip = ratelimit.client_ip(request.headers, request.client.host if request.client else None)
        if not ratelimit.allowed(ip, request.url.path):
            from fastapi.responses import JSONResponse
            return JSONResponse({"detail": "Too many requests. Please wait a minute and try again."}, status_code=429, headers={"Retry-After": "60"})
    return await call_next(request)


@app.middleware("http")
async def cache_headers(request, call_next):
    resp = await call_next(request)
    if request.method == "GET" and request.url.path in ("/api/feed", "/api/courses/shelves", "/api/catalog/stats"):
        resp.headers["Cache-Control"] = "public, max-age=300"
    return resp


@app.api_route("/api/health", methods=["GET", "HEAD"])  # uptime monitors often probe with HEAD
def health():
    s = get_settings()
    return {
        "ok": True,
        "demo": s.demo_mode,
        "sources": {
            "youtube": s.has_youtube,
            "reddit": s.has_reddit,
            "stackexchange": True,
            "hackernews": True,
            "github_lists": True,
            "discourse": True,
            "lobsters": True,
            "lemmy": True,
            "arxiv": True,
            "openalex": True,
            "semanticscholar": True,
            "wikipedia": True,
            "llm": s.has_llm,
        },
    }


@app.get("/api/catalog/stats")
def catalog_stats():
    """How many videos the local catalog holds, by platform and level."""
    return catalog.stats()


@app.get("/api/home", response_model=HomeResponse)
def home():
    return pipeline.home(get_settings())


@app.get("/api/feed")
async def get_feed(
    cat: str | None = Query(None, max_length=60),
    dur: str | None = Query(None, pattern="^(short|medium|long|xlong)$"),
    limit: int = Query(24, ge=1, le=100),
    offset: int = Query(0, ge=0, le=100000),
    seed: int | None = Query(None, ge=0, le=2**31),
    mode: str | None = Query(None, pattern="^(recent|longs|gems|all)$"),
    sub: str | None = Query(None, max_length=80),
):
    return await feed.get_feed(get_settings(), cat, dur, limit, offset, seed, mode, sub)


@app.get("/api/search", response_model=SearchResponse)
async def search(q: str = Query(..., min_length=2, max_length=300)):
    return await pipeline.search(q, get_settings())


@app.get("/api/resources", response_model=ResourcesResponse)
async def find_resources(
    q: str = Query(..., min_length=2, max_length=300),
    kind: str = Query("all", pattern="^(all|papers|articles)$"),
    page: int = Query(1, ge=1, le=50),
    sort: str = Query("cited", pattern="^(cited|new|relevance)$"),
    surveys: bool = False,
):
    return await resources.find(q, get_settings(), kind, page, sort, surveys)


@app.get("/api/repos")
def list_repos(q: str = "", category: str = "", level: str = "", tag: str = ""):
    return repos.listing(q, category, level, tag)


@app.get("/api/repos/{owner}/{name}")
def get_repo(owner: str, name: str):
    r = repos.get(owner, name)
    if not r:
        raise HTTPException(404, "unknown repo")
    return r


@app.get("/api/roadmaps")
def list_roadmaps():
    return roadmaps.listing()


@app.get("/api/roadmaps/{slug}")
def get_roadmap(slug: str):
    r = roadmaps.get(slug)
    if not r:
        raise HTTPException(404, "unknown roadmap")
    return r


class RoadmapIn(BaseModel):
    goal: str = Field(..., min_length=3, max_length=200)
    level: str = Field("complete beginner", max_length=40)
    hours_per_week: int = Field(5, ge=1, le=60)
    background: str = Field("", max_length=400)


@app.post("/api/roadmaps/generate")
async def generate_roadmap(body: RoadmapIn):
    s = get_settings()
    if not s.has_llm:
        raise HTTPException(503, "Personalised roadmaps need an LLM key. Set LLM_API_KEY in backend/.env (any OpenAI-compatible provider works).")
    road = await roadmapgen.generate(body.goal, body.level, body.hours_per_week, body.background, s)
    if not road:
        raise HTTPException(502, "The model did not return a usable roadmap. Try again or rephrase your goal.")
    return road


@app.get("/api/recommended-courses")
def recommended_courses(topic: str = Query("", max_length=100), level: str = Query("", pattern="^(beginner|intermediate|advanced)?$"),
                        limit: int = Query(24, ge=1, le=60), offset: int = Query(0, ge=0)):
    return {"courses": courselib.listing(topic, level, limit, offset), "total": courselib.count()}


@app.get("/api/recommended-courses/{course_id}")
def recommended_course(course_id: str = UrlPath(..., pattern="^PL[A-Za-z0-9_-]{10,40}$")):
    d = courselib.get(course_id)
    if not d:
        raise HTTPException(404, "unknown course")
    return d


@app.get("/api/courses")
def course_providers():
    n = courses.counts()
    return {"providers": [{"slug": p["slug"], "name": p["name"], "blurb": p["blurb"], "site": p["site"],
                           "category": p["category"], "videos": n[p["slug"]]} for p in courses.PROVIDERS],
            "categories": courses.CATEGORIES, "links": courses.LINKS}


@app.get("/api/courses/shelves")
def course_shelves(category: str = Query("", max_length=40), offset: int = Query(0, ge=0), limit: int = Query(8, ge=1, le=40)):
    return {"shelves": courses.rows(12, category, offset, limit), "categories": courses.CATEGORIES,
            "total": courses.shelf_total(category)}


@app.get("/api/courses/search")
def course_search(q: str = Query(..., min_length=2, max_length=100)):
    return {"query": q, "videos": courses.search_all(q)}


@app.get("/api/courses/{slug}")
def course_list(slug: str, q: str = Query("", max_length=100)):
    p = courses.provider(slug)
    if not p:
        raise HTTPException(404, "unknown provider")
    return {"provider": p["name"], "site": p["site"], "videos": courses.listing(slug, q)}


@app.get("/api/video/{video_id}")
def one_video(video_id: str):
    d = catalog.get(video_id)
    if not d:
        # Videos people recommended (the home feed) live in the feed table, not the catalog.
        item = db.feed_item(video_id)
        if item:
            return item
        raise HTTPException(404, "not in the catalog")
    d["_rank"] = 0.0
    d["course"], d["free_course"] = bool(d["course"]), bool(d["free_course"])
    return pipeline._from_catalog([d])[0]


@app.get("/api/shorts")
async def shorts_feed(q: str = Query("", max_length=100), offset: int = Query(0, ge=0), limit: int = Query(12, ge=1, le=30),
                      seed: int = Query(0)):
    s = get_settings()
    q = q.strip()
    if q and offset == 0:
        await pipeline.shorts_fill(q, s)
    elif not q and offset == 0:
        await pipeline.shorts_seed(s)
    rows, nxt = catalog.shorts(q, limit, offset, seed)
    for d in rows:
        d["_rank"] = 0.0
        d["course"], d["free_course"] = bool(d["course"]), bool(d["free_course"])
    return {"query": q, "videos": pipeline._from_catalog(rows), "next_offset": nxt}


@app.get("/api/problems")
async def problems_search(q: str = Query(..., min_length=3, max_length=200), sites: str = Query("", max_length=200)):
    chosen = tuple(x for x in sites.split(",") if x) or problems.DEFAULT_SITES
    items = await problems.search(q, get_settings(), chosen)
    return {"query": q, "sites": problems.SITES, "items": items}


_ingest_job: dict = {"task": None, "report": None}


@app.get("/api/admin/ingest")
async def admin_ingest(key: str = Query("", max_length=200), only: str = Query("", pattern="^(youtube|shorts|peertube|archive|feed)?$"),
                       budget: int = Query(3000, ge=100, le=9000)):
    """Fill the catalog from a browser, for hosts with no terminal (Render free). Set ADMIN_KEY to switch it on.
    First call starts a background crawl and answers at once; call again to read the last report."""
    s = get_settings()
    if not s.admin_key or not secrets.compare_digest(key, s.admin_key):
        raise HTTPException(404, "not found")
    job = _ingest_job
    running = job["task"] is not None and not job["task"].done()
    if running:
        return {"status": "running", "last_report": job["report"]}

    async def go():
        try:
            job["report"] = await ingest.run(s, budget=budget, max_pages=5, only=only or None)
        except Exception as e:  # keep the reason so it can be read back
            job["report"] = {"error": repr(e)}
    job["task"] = asyncio.create_task(go())
    return {"status": "started", "only": only or "all", "budget": budget, "note": "Open this same address again in a minute to see the report."}


@app.get("/api/admin/report")
def admin_report(key: str = Query("", max_length=200)):
    s = get_settings()
    if not s.admin_key or not secrets.compare_digest(key, s.admin_key):
        raise HTTPException(404, "not found")
    running = _ingest_job["task"] is not None and not _ingest_job["task"].done()
    return {"running": running, "report": _ingest_job["report"], "catalog": catalog.stats()}


@app.get("/api/practice")
async def practice_problems(video_id: str = Query("", max_length=40), topic: str = Query("", max_length=120),
                            lang: str = Query("", max_length=20), n: int = Query(3, ge=1, le=5)):
    s = get_settings()
    if not s.has_llm:
        raise HTTPException(503, "Practice problems need an LLM key. Set LLM_API_KEY in the backend settings.")
    want = practice.norm_lang(lang)
    if lang and not want:
        raise HTTPException(422, "unknown language")
    if video_id:
        if not re.fullmatch(r"[A-Za-z0-9_-]{6,40}", video_id):
            raise HTTPException(422, "bad video id")
        d = catalog.get(video_id)
        if not d:
            raise HTTPException(404, "not in the catalog")
        subject = f'"{d["title"]}" by {d["channel"]}'
        extra = f'Topics: {d.get("topics") or ""}\n'
        try:  # the transcript makes the exercises match what was actually said; skip it if it is slow
            lines = await asyncio.wait_for(youtube.transcript(video_id), 6)
            text = " ".join(x.get("text", "") for x in lines)[:3500]
            if text:
                extra += f'Start of the transcript:\n"""{text}"""\n'
        except Exception:
            pass
        key = "v:" + video_id
        title = d["title"]
    elif len(topic.strip()) >= 2:
        subject, extra, key, title = topic.strip(), "", "t:" + topic.strip().lower(), topic.strip()
    else:
        raise HTTPException(422, "give a video_id or a topic")
    problems_ = await practice.generate(subject, extra, want, n, key, s)
    if not problems_:
        raise HTTPException(502, "The model did not return usable problems. Try again.")
    return {"title": title, "problems": problems_}


class RunIn(BaseModel):
    language: str = Field(max_length=20)
    code: str = Field(max_length=20000)
    stdin: str = Field("", max_length=5000)


@app.post("/api/run")
async def run_code(body: RunIn, request: Request):
    s = get_settings()
    lang = practice.norm_lang(body.language)
    if not lang:
        raise HTTPException(422, "unknown language")
    if not s.judge0_url:
        raise HTTPException(503, f"Running {practice.LABEL[lang]} needs a code runner. Set JUDGE0_URL in the backend settings.")
    ip = ratelimit.client_ip(request.headers, request.client.host if request.client else None)
    if not practice.allowed(ip):
        raise HTTPException(429, "Too many runs. Wait a minute and try again.")
    try:
        return await practice.run(lang, body.code, body.stdin, s)
    except (httpx.HTTPError, RuntimeError) as e:
        raise HTTPException(502, f"The code runner is not answering ({e}).")


@app.get("/api/quiz")
async def quiz(topic: str = Query(..., min_length=2, max_length=120), level: str = Query("beginner", max_length=30),
               n: int = Query(5, ge=3, le=10)):
    s = get_settings()
    if not s.has_llm:
        raise HTTPException(503, "Quizzes need an LLM key. Set LLM_API_KEY in the backend settings.")
    qs = await quizgen.generate(topic, level, n, s)
    if not qs:
        raise HTTPException(502, "The model did not return a usable quiz. Try again.")
    return {"topic": topic, "questions": qs}


@app.get("/api/explain/{video_id}")
async def explain_video(video_id: str = UrlPath(..., pattern=r"^[A-Za-z0-9_-]{6,20}$")):
    """AI brief of a video with jump-to timestamps, written from its captions."""
    s = get_settings()
    title = ""
    d = catalog.get(video_id) or db.feed_item(video_id)
    if d:
        title = d.get("title", "") or ""
    out = await explainer.explain(video_id, title, s)
    if not out.get("ok"):
        raise HTTPException(503 if "not switched on" in out.get("reason", "") else 422, out.get("reason", "Not available."))
    return out


@app.post("/api/feedback")
def feedback(body: FeedbackIn):
    if not re.fullmatch(r"[A-Za-z0-9_-]{6,40}", body.video_id or ""):
        raise HTTPException(400, "bad video id")
    db.add_feedback(body.video_id, body.query[:300], body.solved)
    return {"ok": True}

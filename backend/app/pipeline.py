"""The search pipeline: problem text in, ranked video segments with community evidence out."""

import asyncio

from . import catalog, db, edu, feed, fixtures, livefetch, llm, platforms, ranking, relevance
from .config import Settings
from .models import HomeResponse, HomeSection, Segment, SearchResponse, VideoResult
from .search_index import best_segment
from .sources import archive, communities, hackernews, peertube, reddit, stackexchange, youtube

MAX_CANDIDATES = 30  # videos shown for one search
MAX_SEGMENTS = 12  # videos we fetch transcripts for (the rest start at the linked time)
MAX_LLM = 5  # videos the LLM describes


def _default_segment(near: int | None, duration: int) -> Segment:
    """Where to play when no transcript could be matched: from the time people linked, for about
    four minutes. With no linked time there is nothing to point at, so the whole video plays."""
    if not near:
        return Segment(start=0, end=0, from_transcript=False)
    start = near
    end = min(start + 240, duration) if duration else start + 240
    if end - start < 30:
        start, end = 0, min(duration or 240, 240)
    return Segment(start=start, end=end, from_transcript=False)


async def _segment_for(video_id: str, query: str, near: int | None, duration: int):
    lines = await youtube.transcript(video_id)
    found = best_segment(lines, query, near=near) if lines else None
    if not found:
        return _default_segment(near, duration), 0.0, "", duration
    start, end, rel = found
    text = " ".join(l["text"] for l in lines if start <= l["start"] <= end)
    total = int(max(l["start"] + l.get("duration", 0) for l in lines))
    return Segment(start=start, end=end, from_transcript=True), rel, text, duration or total


async def search(query: str, s: Settings) -> SearchResponse:
    query = " ".join(query.split())[:300]
    if not query:
        return SearchResponse(query=query, results=[], note="Type a problem to search for.")

    cached = db.get_cached(query)
    if cached:
        return SearchResponse(**cached)

    if s.demo_mode:
        found = fixtures.search_demo(query)
        resp = SearchResponse(
            query=query,
            gaps=fixtures.demo_gaps(query) if found else [],
            results=found,
            demo=True,
            note=(
                "Demo mode: only a few sample videos exist. Remove DEMO_MODE=1 from backend/.env to search real videos."
                if found
                else "Demo mode has only a handful of sample videos and none match. Remove DEMO_MODE=1 from backend/.env to search real videos."
            ),
        )
        return resp  # demo results are not cached

    await livefetch.rescue(query, s)  # the catalog is thin for this search: ask YouTube once and keep the answer

    if relevance.is_topic_query(query):
        resp = await _topic_search(query, s)
        if resp.results:
            db.save_search(query, resp.model_dump())
        return resp

    # 1) community evidence, plus videos already in the feed whose title matches the topic
    batches = await asyncio.gather(
        reddit.search(query, s),
        stackexchange.search(query, s),
        hackernews.search(query, s),
        hackernews.search_stories(query, s),
        llm.infer_gaps(query, s),
        communities.all_open(query, s),
        return_exceptions=True,
    )
    mentions = []
    for b in [*batches[:4], batches[5]]:
        if isinstance(b, list):
            mentions.extend(b)
    gaps = batches[4] if isinstance(batches[4], list) else []

    agg = ranking.aggregate(mentions)
    known: dict[str, dict] = {}  # videos we already have title, thumbnail and length for
    topic_rel: dict[str, float] = {}
    for v, rel in feed.search_local(query):
        vid = v["video_id"]
        topic_rel[vid] = rel
        known[vid] = {k: v[k] for k in ("title", "channel", "duration", "thumbnail", "published")}
        if vid not in agg:
            agg[vid] = {
                "threads": v.get("threads", 0), "upvotes": v.get("upvotes", 0), "worked": 0,
                "sources": v.get("sources", {}), "near": None, "evidence": v.get("evidence", []),
            }

    for v in catalog.search(query, limit=25):  # videos we indexed earlier, from any platform
        vid = v["video_id"]
        if vid in known:
            continue
        topic_rel[vid] = 0.5
        known[vid] = {k: v[k] for k in ("title", "channel", "duration", "thumbnail", "published")}
        agg.setdefault(vid, {"threads": 0, "upvotes": 0, "worked": 0, "sources": {}, "near": None, "evidence": []})

    # 2) pick candidates; top up from a plain YouTube search when there are still few
    ordered = sorted(
        agg, key=lambda v: ranking.score(agg[v], topic_rel.get(v, 0.0)), reverse=True
    )[:MAX_CANDIDATES]
    note = None
    if len(ordered) < 12:
        extra = await youtube.search_ids(query, s, limit=15)
        for vid in extra:
            if vid not in ordered:
                ordered.append(vid)
                agg.setdefault(
                    vid,
                    {"threads": 0, "upvotes": 0, "worked": 0, "sources": {}, "near": None, "evidence": []},
                )
        if extra:
            note = "Few community recommendations found, so some results come from a YouTube search."

    info = dict(known)
    need = [v for v in ordered if v not in info and platforms.is_youtube(v)]
    if need:
        info.update(await youtube.details(need, s))
    ordered = [v for v in ordered if v in info]
    if len(ordered) < 3:  # still almost nothing: look on PeerTube and the Internet Archive too
        for v in await _open_platforms(relevance.topic_text(query) or query, limit=10):
            if v["video_id"] not in info:
                info[v["video_id"]] = v
                ordered.append(v["video_id"])
                agg.setdefault(v["video_id"], {"threads": 0, "upvotes": 0, "worked": 0, "sources": {}, "near": None, "evidence": []})
        if len(ordered) >= 1:
            note = note or "Few matches on YouTube, so some results come from other platforms."
    if not ordered:
        stale = db.get_cached(query, ttl=float("inf"))  # a saved snapshot beats an empty page
        if stale:
            return SearchResponse(**stale)
        return SearchResponse(
            query=query, gaps=gaps, results=[],
            note="No videos found. Try different words, for example the tool or the error message.",
        )

    # 3) segments from transcripts
    seg_ids = [v for v in ordered if platforms.is_youtube(v)][:MAX_SEGMENTS]
    segs = await asyncio.gather(
        *[_segment_for(v, query, agg[v]["near"], info[v]["duration"]) for v in seg_ids]
    )
    seg_map = dict(zip(seg_ids, segs))
    for v in seg_ids:  # oEmbed has no duration: use the transcript's length instead
        if not info[v]["duration"]:
            info[v]["duration"] = seg_map[v][3]
    for v in [x for x in ordered if x not in seg_map]:  # no transcript lookup: start where people linked, or at the top
        seg_map[v] = (_default_segment(agg[v]["near"], info[v]["duration"]), 0.0, "", info[v]["duration"])

    # 4) LLM descriptions for the strongest few (by evidence + relevance)
    pre = sorted(
        seg_ids,
        key=lambda v: ranking.score(agg[v], seg_map[v][1] + topic_rel.get(v, 0.0)),
        reverse=True,
    )[:MAX_LLM]
    desc = await asyncio.gather(
        *[
            llm.describe_segment(
                query, info[v]["title"], info[v]["channel"],
                seg_map[v][0].start, seg_map[v][0].end, seg_map[v][2], s,
            )
            if seg_map[v][2]
            else _empty()
            for v in pre
        ]
    )
    desc_map = dict(zip(pre, desc))

    # 5) final scoring
    fb = db.feedback_counts(ordered)
    results: list[VideoResult] = []
    for v in ordered:
        a, d = agg[v], desc_map.get(v, {})
        seg, rel, _, _ = seg_map[v]
        results.append(
            VideoResult(
                video_id=v,
                title=info[v]["title"],
                channel=info[v]["channel"],
                duration=info[v]["duration"],
                thumbnail=info[v]["thumbnail"],
                published=info[v]["published"],
                segment=seg,
                threads=a["threads"],
                upvotes=a["upvotes"],
                worked=a["worked"],
                sources=a["sources"],
                level=(d.get("level") or relevance.classify_level(info[v]["title"], info[v]["channel"])),
                course=relevance.is_course(info[v]["title"], info[v]["duration"]),
                outcomes=d.get("outcomes", []),
                bridge=d.get("bridge"),
                verdict=d.get("verdict"),
                evidence=a["evidence"],
                score=ranking.score(a, rel + topic_rel.get(v, 0.0), d.get("verdict"), fb.get(v, (0, 0)))
                + (edu.BOOST if edu.is_free_course(info[v]["channel"]) else 0.0),
                free_course=edu.is_free_course(info[v]["channel"]),
            )
        )
    results.sort(key=lambda r: r.score, reverse=True)

    resp = SearchResponse(query=query, gaps=gaps, results=results, note=note)
    db.save_search(query, resp.model_dump())
    _remember(results)
    return resp


def _remember(results: list[VideoResult]) -> None:
    """Every video we show goes into the catalog, so the next search for it needs no live lookup."""
    try:
        catalog.upsert([
            {"video_id": r.video_id, "title": r.title, "channel": r.channel, "duration": r.duration,
             "thumbnail": r.thumbnail, "published": r.published, "level": r.level, "course": r.course,
             "free_course": r.free_course}
            for r in results if r.duration == 0 or r.duration >= MIN_TOPIC_SECONDS
        ], source="search")
    except Exception:
        pass  # the catalog is an optimisation: never fail a search because of it


async def _open_platforms(topic: str, limit: int = 20) -> list[dict]:
    """Live lookup on PeerTube and the Internet Archive (free, no key). Used when little else exists."""
    got = await asyncio.gather(
        peertube.search(topic, count=limit, category=13), archive.search(topic, rows=limit),
        return_exceptions=True,
    )
    toks = relevance.core_tokens(topic)
    out = []
    for b in got:
        if isinstance(b, tuple):
            out += [v for v in b[0] if relevance.is_relevant(toks, f"{v['title']} {v['channel']}")]
    return out


_COURSE_WORDS = ("course", "courses", "playlist", "bootcamp", "full tutorial", "lectures", "lecture series")


def wants_course(query: str) -> bool:
    """A search only leads with full courses when the person asks for them."""
    q = query.lower()
    return any(w in q for w in _COURSE_WORDS)


def _order(results, query: str):
    """Learning order: beginner first, best score within a level. Single videos come before full courses
    unless the query asks for a course; the 'Full courses' filter still lists every course."""
    w = wants_course(query)
    # videos that people recommended come first (the more threads, the earlier), then the learning order
    return sorted(results, key=lambda r: (r.threads == 0, -min(r.threads, 5), relevance.LEVEL_RANK[r.level], bool(r.course) != w, -r.score))


def _is_course(r) -> bool:
    return bool(r.course or r.free_course)


def _singles(results: list, query: str, keep: int = 8) -> list:
    """Search shows single videos, not courses (those live in the Courses section) unless a course was asked
    for. Courses stay only when there are too few single videos to fill a useful page."""
    if wants_course(query):
        return results
    singles = [r for r in results if not _is_course(r)]
    return singles if len(singles) >= keep else results


TOPIC_QUERIES = (  # one YouTube search per level, so every level is represented
    "{t} full course for beginners",
    "{t} tutorial intermediate",
    "{t} advanced",
    "{t} complete course university lecture",
)
MIN_TOPIC_SECONDS = 240  # a topic page is for learning: skip clips and shorts
LEVEL_FIT = {"beginner": 0.5, "intermediate": 0.3, None: 0.0, "advanced": -0.3}


async def _topic_live(query: str, s: Settings) -> SearchResponse:
    """A topic ('C++', 'docker'): find on-topic teaching material at every level, beginner first.

    Unlike a problem search there is no single moment to jump to, so there is no transcript step.
    Every video must mention the topic in its title or channel, or it is dropped.
    """
    toks = relevance.core_tokens(query)
    topic = relevance.topic_text(query)
    hint = relevance.level_hint(query)

    searches = [
        reddit.search(query, s), stackexchange.search(query, s),
        hackernews.search(query, s), hackernews.search_stories(query, s), communities.all_open(query, s),
    ]
    yt = [youtube.search_ids(t.format(t=topic), s, limit=12) for t in TOPIC_QUERIES]
    got = await asyncio.gather(*searches, *yt, return_exceptions=True)
    mentions = [m for b in got[:5] if isinstance(b, list) for m in b]
    yt_ids: list[str] = []
    for b in got[5:]:
        if isinstance(b, list):
            yt_ids.extend(x for x in b if x not in yt_ids)

    agg = ranking.aggregate(mentions)
    known: dict[str, dict] = {}
    for v, _rel in feed.search_local(query):
        vid = v["video_id"]
        known[vid] = {k: v[k] for k in ("title", "channel", "duration", "thumbnail", "published")}
        agg.setdefault(vid, {
            "threads": v.get("threads", 0), "upvotes": v.get("upvotes", 0), "worked": 0,
            "sources": v.get("sources", {}), "near": None, "evidence": v.get("evidence", []),
        })
    for vid in yt_ids:
        agg.setdefault(vid, {"threads": 0, "upvotes": 0, "worked": 0, "sources": {}, "near": None, "evidence": []})

    need = [v for v in agg if v not in known]
    info = dict(known)
    if need:
        info.update(await youtube.details(need[:150], s))

    results: list[VideoResult] = []
    for vid, d in info.items():
        a = agg.get(vid)
        if not a or d["duration"] and d["duration"] < MIN_TOPIC_SECONDS:
            continue
        if not relevance.is_relevant(toks, f"{d['title']} {d['channel']}"):
            continue  # not about the topic: the main cause of out-of-context results
        level = relevance.classify_level(d["title"], d["channel"], d["duration"])
        course = relevance.is_course(d["title"], d["duration"])
        free = edu.is_free_course(d["channel"])
        fit = LEVEL_FIT[level]
        if hint:
            fit = 1.0 if level == hint else (-0.6 if level == "advanced" and hint == "beginner" else 0.0)
        score = (ranking.score(a, 0.6) + fit + (0.8 if course and wants_course(query) else 0.0) + (edu.BOOST if free else 0.0)
                 - (0.0 if relevance.prominent(toks, d['title']) else 1.0))
        results.append(VideoResult(
            video_id=vid, title=d["title"], channel=d["channel"], duration=d["duration"],
            thumbnail=d["thumbnail"], published=d["published"],
            segment=Segment(start=0, end=0, from_transcript=False),
            threads=a["threads"], upvotes=a["upvotes"], sources=a["sources"], evidence=a["evidence"],
            level=level, course=course, free_course=free, score=round(score, 3),
        ))

    # learning order: beginner first; single videos before full courses unless a course was asked for
    results = relevance.diversify(_order(results, query), lambda r: r.channel)[:60]

    note = None
    if not s.has_youtube:
        note = ("Add a YouTube API key in backend/.env to find full courses at every level. "
                "Until then you only see videos that people recommended in threads.")
    elif not results:
        note = "No on-topic videos found. Try the exact name of the subject, for example 'C++' or 'Docker'."
    return SearchResponse(query=query, results=results, note=note)


CATALOG_ENOUGH = 24  # this many on-topic videos in the catalog and we skip the live lookups


def _from_catalog(rows: list[dict], agg: dict | None = None) -> list[VideoResult]:
    out = []
    for d in rows:
        a = (agg or {}).get(d["video_id"])
        out.append(VideoResult(
            video_id=d["video_id"], title=d["title"], channel=d["channel"], duration=d["duration"],
            thumbnail=d["thumbnail"], published=d["published"],
            segment=Segment(start=0, end=0, from_transcript=False),
            level=d["level"], course=d["course"], free_course=d["free_course"] or edu.is_free_course(d["channel"]),
            threads=a["threads"] if a else 0, upvotes=a["upvotes"] if a else 0,
            sources=a["sources"] if a else {}, evidence=a["evidence"] if a else [],
            score=round(d["_rank"] + (ranking.score(a, 0.0) if a else 0.0), 3),
        ))
    return out


async def _community_for(query: str, s: Settings) -> dict:
    """Community recommendations for a topic, aggregated per video. Never raises, gives up after 15 s."""
    try:
        got = await asyncio.wait_for(asyncio.gather(
            reddit.search(query, s), stackexchange.search(query, s), hackernews.search(query, s),
            hackernews.search_stories(query, s), communities.all_open(query, s), return_exceptions=True), 15)
    except asyncio.TimeoutError:
        return {}
    return ranking.aggregate([m for b in got if isinstance(b, list) for m in b])


async def _topic_search(query: str, s: Settings) -> SearchResponse:
    """Topic search order: our catalog -> community threads + YouTube -> PeerTube + Internet Archive.

    The catalog answers instantly. When it holds fewer than CATALOG_ENOUGH on-topic videos, the
    live sources run and whatever they find is saved back, so the catalog grows with use.
    """
    rows = catalog.search(query, limit=60 if wants_course(query) else 150)
    if not wants_course(query):  # keep courses out of the search: the Courses section has them
        rows = [d for d in rows if not (d["course"] or d["free_course"] or edu.is_free_course(d["channel"]))]
    if len(rows) >= CATALOG_ENOUGH:
        # the catalog has the videos; community sources add who recommended them
        agg = await _community_for(query, s)
        have = _from_catalog(rows, agg)
        have = relevance.diversify(_order(have, query), lambda r: r.channel)
        return SearchResponse(query=query, results=have)
    have = _from_catalog(rows)

    live = await _topic_live(query, s)
    merged = {r.video_id: r for r in have}
    for r in live.results:
        merged.setdefault(r.video_id, r)  # live results carry community evidence: they win nothing, they only add

    if len(merged) < CATALOG_ENOUGH:  # still thin: every other open platform
        toks = relevance.core_tokens(query)
        for v in await _open_platforms(relevance.topic_text(query), limit=30):
            if v["video_id"] in merged or v["duration"] and v["duration"] < MIN_TOPIC_SECONDS:
                continue
            lvl = relevance.classify_level(v["title"], v["channel"], v["duration"])
            merged[v["video_id"]] = VideoResult(
                video_id=v["video_id"], title=v["title"], channel=v["channel"], duration=v["duration"],
                thumbnail=v["thumbnail"], published=v["published"],
                segment=Segment(start=0, end=0, from_transcript=False),
                level=lvl, course=relevance.is_course(v["title"], v["duration"]),
            )

    results = relevance.diversify(_order(_singles(list(merged.values()), query), query), lambda r: r.channel)[:60]
    _remember(results)
    note = live.note if not results else (
        "Some results come from other platforms (PeerTube, Internet Archive)." if any(r.platform != "youtube" for r in results) else live.note
    )
    return SearchResponse(query=query, results=results, note=note)


async def _empty() -> dict:
    return {}


def home(s: Settings) -> HomeResponse:
    """Build the home feed from what people have already searched."""
    rows = db.recent_searches(60)
    sections: list[HomeSection] = []

    if rows:
        queries = [
            {"query": r["query"], "hits": r["hits"], "segments": len(r["payload"].get("results", []))}
            for r in rows[:8]
        ]
        sections.append(
            HomeSection(title="Trending problems", subtitle="Most searched recently", kind="queries", queries=queries)
        )
        vids: dict[str, VideoResult] = {}
        for r in rows:
            for item in r["payload"].get("results", []):
                v = VideoResult(**item)
                if v.video_id not in vids or v.worked > vids[v.video_id].worked:
                    vids[v.video_id] = v
        pool = list(vids.values())
        solved = sorted(pool, key=lambda v: v.worked, reverse=True)[:8]
        if solved:
            sections.append(
                HomeSection(title="Most reported as solved", subtitle="From community replies", kind="videos", videos=solved)
            )
        picked = sorted(pool, key=lambda v: v.threads, reverse=True)[:8]
        if picked:
            sections.append(
                HomeSection(title="Most recommended", subtitle="Linked in the most threads", kind="videos", videos=picked)
            )
        return HomeResponse(sections=sections, demo=False)

    # Nothing cached yet
    if s.demo_mode:
        vids = [v for v, _ in fixtures.DEMO_VIDEOS]
        sections.append(
            HomeSection(
                title="Try these problems", kind="queries",
                queries=[{"query": q, "hits": 0, "segments": 0} for q in fixtures.SEED_QUERIES],
            )
        )
        sections.append(
            HomeSection(title="Most reported as solved", subtitle="Demo data", kind="videos",
                        videos=sorted(vids, key=lambda v: v.worked, reverse=True)[:8])
        )
        sections.append(
            HomeSection(title="Most recommended", subtitle="Demo data", kind="videos",
                        videos=sorted(vids, key=lambda v: v.threads, reverse=True)[:8])
        )
        return HomeResponse(sections=sections, demo=True)

    sections.append(
        HomeSection(
            title="Try these problems", kind="queries",
            queries=[{"query": q, "hits": 0, "segments": 0} for q in fixtures.SEED_QUERIES],
        )
    )
    return HomeResponse(sections=sections, demo=False)


SHORTS_ENOUGH = 8
SEED_TOPICS = ["python", "javascript", "git", "docker", "sql", "react", "linux", "machine learning"]


async def shorts_fill(query: str, s: Settings) -> None:
    """A topic with few shorts in the catalog gets one YouTube search for shorts (100 quota units), at most once a day."""
    import time
    key = query.lower().strip()
    if not s.has_youtube:
        return
    state = f"shq:{key}"  # remembered in the database, so a restart does not repeat the search
    if time.time() - float(catalog.get_state(state) or 0) < 86400:
        return
    if len(catalog.shorts(query, SHORTS_ENOUGH)[0]) >= SHORTS_ENOUGH:
        return
    catalog.set_state(state, str(time.time()))
    try:
        ids = await youtube.search_ids(f"{query} #shorts", s, limit=25, short=True)
        info = await youtube.details(ids, s) if ids else {}
    except Exception:  # never break the page for this
        return
    keep = [dict(v, topics=query) for v in info.values() if 0 < v["duration"] <= catalog.SHORT_MAX]
    if keep:
        catalog.upsert(keep, source=f"short:q:{key}")


async def shorts_seed(s: Settings) -> None:
    """First visit to Shorts on an empty catalog: gather a starter set now, so nobody has to run a crawl first."""
    if not s.has_youtube or len(catalog.shorts("", 12)[0]) >= 12:
        return
    await asyncio.gather(*[shorts_fill(t, s) for t in SEED_TOPICS], return_exceptions=True)

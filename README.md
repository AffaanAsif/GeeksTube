# GeeksTube


https://github.com/user-attachments/assets/d0fe2e90-af3a-4127-8632-6b3fa9242f87



**Learn anything from the best free material the internet already recommends: videos at the exact
moment that matters, research papers, articles and step-by-step roadmaps. Source-available, no ads.**

GeeksTube is a YouTube-style learning site. Instead of ranking by views, it ranks by what real
communities (Hacker News, Stack Exchange, Reddit) recommend, and it links the exact moment in the video.


**Live site: [geekstube.tech](https://www.geekstube.tech)**. Free, no ads, no sign-up.

## Contribute in 5 minutes

Pull requests are very welcome. Good places to start:

- **Add or fix a roadmap.** Edit `backend/app/roadmaps.json` (no Python needed). See [CONTRIBUTING.md](CONTRIBUTING.md).
- **Add free channels or topics** to the video catalog in `backend/app/seeds.json`.
- **Improve the UI.** The frontend is plain Next.js and TypeScript in `frontend/`. Accessibility, mobile layout and speed fixes are all useful.
- **Report a bad video or a broken page** with an issue. The templates make it quick.
- **Write or improve tests** in `backend/tests/`. Run them with `cd backend && pytest`.

Look for issues labelled `good first issue`. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) first. Found a security problem? Follow [SECURITY.md](SECURITY.md) and do not open a public issue.

Video content belongs to its creators. GeeksTube only links to it and plays it in YouTube's own player. See the [sources and takedown page](https://www.geekstube.tech/sources).

## What you get

- **Topic search with levels.** Search "C++" or "docker" and you get on-topic teaching videos sorted beginner, then intermediate, then advanced, with full courses first and filter chips (Full courses, Beginner, Intermediate, Advanced). Every video must name the topic in its title or channel, so unrelated videos are dropped. Needs a YouTube API key for full coverage.
- **Problem search with exact moments.** Describe a concrete problem and GeeksTube reads the public threads that solved it and jumps to the moment in the video.
- **Free course channels.** freeCodeCamp, MIT OpenCourseWare, CS50, Stanford, Khan Academy, 3Blue1Brown and more get a boost and a badge.
- **Research papers, all of them.** arXiv, OpenAlex and Semantic Scholar (no keys). Each paper must mention the topic in its title or abstract. Sort by most cited, newest or best match, filter to surveys and tutorials, and press "Load more" to keep paging.
- **Articles.** Wikipedia, dev.to and the best Hacker News stories, relevance-filtered and paged.
- **Complete roadmaps.** Ten paths (Linux and security, C++, machine learning, web development, Docker and DevOps, Rust, algorithms, Python, SQL and databases, Git and GitHub collaboration). Every step has a level, hours, an outcome, live-searched videos, papers and articles, hand-picked labs and practice sites, docs and books, and each roadmap ends with a final project. Progress is saved in your browser.
- **Personalised roadmaps with any LLM.** Describe your goal, level and weekly hours and your own AI model (Anthropic, OpenAI, Gemini, Groq or OpenRouter, set in `backend/.env`) writes the plan. It never writes links; every step is filled with real videos, papers and articles. Needs `LLM_API_KEY`.
- **Home feed of thousands of recommended videos**, categories, long-form filter, history, liked, watch later and playlists.

Add your own roadmap in minutes: see [CONTRIBUTING.md](CONTRIBUTING.md).

- **Frontend:** Next.js 15 + TypeScript (`frontend/`)
- **Backend:** Python + FastAPI (`backend/`)
- **Storage:** SQLite (search cache, user feedback). History and saved segments live in the browser.

## Community sources (no approval needed)

Besides Hacker News, Stack Exchange and Reddit (optional), GeeksTube reads GitHub "awesome" lists, Discourse forums
(freeCodeCamp, Python, Rust and others), Lobsters and Lemmy. Add `GITHUB_TOKEN` (free) to raise the GitHub rate limit.
Each source fails quietly, so one blocked site never breaks a search.

## The video catalog (many platforms, millions of videos)

Searching YouTube live costs API quota and returns whatever its ranking likes. GeeksTube also keeps its
own **catalog**: a local SQLite database with a full-text index (FTS5) that holds videos from several platforms.
Searches read the catalog first (milliseconds), then fall back to live sources only when it has too little:

1. catalog  ->  2. community threads + YouTube search  ->  3. PeerTube and Internet Archive

Everything shown in a live search is saved into the catalog, so it grows with use.

Fill it in the background (resumable, safe to stop):

```bash
cd backend
.venv/bin/python -m app.ingest --budget 9000      # YouTube channels + PeerTube + Internet Archive
.venv/bin/python -m app.ingest --only peertube    # free sources, no key needed
.venv/bin/python -m app.ingest --prune-days 30    # drop videos not refreshed for 30 days
```

| Source | Key | Cost | Notes |
| --- | --- | --- | --- |
| YouTube channels (`app/seeds.json`) | `YOUTUBE_API_KEY` | 2 quota units per 50 videos | ~100x cheaper than search. Default quota is 10,000 units a day |
| PeerTube (via Sepia Search) | none | free | Education, How To and Science categories |
| Internet Archive | none | free | Lectures and courses |

Edit `app/seeds.json` to add channel handles and topics. Check `GET /api/catalog/stats` for the size.

**Honest limits.** Coursera, edX, Udemy and similar sites have no public video API and forbid scraping, so they are
not included. YouTube's terms ask apps to refresh or delete stored API data, so run `--prune-days 30` regularly.
Channel handles in `seeds.json` were written from memory: any that fail to resolve are skipped and reported.
Reaching hundreds of thousands of videos takes several days of quota-limited crawling on your own key.
A synthetic benchmark (`LT_BENCH=1 pytest tests/test_catalog.py -k benchmark -s`) searched 1,000,000 fake rows in about 0.2 s;
that measures the database, not real crawling.

## How a search works

1. Search Reddit, Stack Exchange (Unix, Ask Ubuntu, Stack Overflow) and Hacker News for threads like your problem.
2. Pull every YouTube link out of posts, answers and comments, including `?t=` timestamps.
3. Group by video: how many different threads recommend it, total votes, replies saying "this worked".
4. Look the videos up on the YouTube Data API (embeddable ones only).
5. Download each transcript and find the span that best matches your problem (BM25 over 40-second windows), or start at the timestamp people linked.
6. Optional LLM step: write 2 learning outcomes, a level, a "context bridge", and judge whether the segment really solves the problem.
7. Rank everything, cache it, and show it with the threads as evidence. The "Did this solve your problem?" buttons feed back into ranking.

Videos always play in YouTube's own embedded player, starting and ending at the segment.

## Run it on your computer

The app runs **live by default**: no keys are needed for Hacker News, Stack Exchange and YouTube's public oEmbed endpoint. The first page load crawls Hacker News and fills the feed (a few seconds for the first videos, a few minutes for the full set, in the background).

Requires **Python 3.12 or 3.13** (not 3.14 yet) and **Node 20+**.

```bash
# 1. Backend
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # optional: add your keys (see below)
uvicorn app.main:app --reload --port 8000

# 2. Frontend (new terminal)
cd frontend
npm install
cp .env.example .env.local
npm run dev                   # http://localhost:3000
```

On Windows (Command Prompt) use `.venv\Scripts\activate` instead of `source .venv/bin/activate`,
`copy` instead of `cp`.

Run the tests: `cd backend && pytest`. The backend also ships a `Dockerfile`.

## Get the API keys

| Key | Where | Notes |
| --- | --- | --- |
| `YOUTUBE_API_KEY` | Google Cloud Console, create a project, enable "YouTube Data API v3", create an API key | Free daily quota (10,000 units). A topic search runs 4 YouTube searches (400 units) and is cached for 24 hours, so about 25 new topics a day. Strongly recommended: without it topic pages only show community-recommended videos. A search uses about 2 to 3 units for details plus 100 if it falls back to a YouTube search. |
| `REDDIT_CLIENT_ID` / `REDDIT_CLIENT_SECRET` | reddit.com/prefs/apps, create a "script" app | Set `REDDIT_USER_AGENT` to include your Reddit username. Read Reddit's API terms before any commercial use. |
| `LLM_API_KEY` | Anthropic or OpenAI | Set `LLM_PROVIDER` to `anthropic` or `openai` and `LLM_MODEL` to a model you have access to. Optional. |
| `STACKEXCHANGE_KEY` | stackapps.com | Optional, raises the rate limit. |

Put keys in `backend/.env` (copy `backend/.env.example`). The backend reads that file on startup, so
there is nothing to `export` on any operating system. Without a YouTube key the feed has no video
lengths (the Longs and length filters need them), and searches skip the YouTube-search fallback.

**Demo mode** (`DEMO_MODE=1` in `backend/.env`) serves 8 invented sample videos. Use it only to try the
interface without a network. If Hacker News cannot be reached, the feed falls back to the same samples
and says so in a yellow bar.

### How the feed and search behave
- The home feed is paged (24 at a time) and scrolls endlessly. Every page load mixes a random seed into
  the ranking, so a refresh shows a different selection; paging within one visit stays consistent.
- The Hacker News crawl is split into one query per year (Algolia caps a query at 1,000 hits), which
  gives thousands of candidate videos. They are looked up in batches and saved as they arrive, and the
  feed is rebuilt in the background every 6 hours.
- Searching a topic ("C++", "linux hacking") matches the titles in the feed, Hacker News stories that
  link a video, and community threads, so it returns on-topic videos even when no thread asked that exact
  question. Searching a specific problem still uses threads and transcripts to find the exact moment.

## Prepare a perfect demo (do this once, before presenting)

Live APIs can be slow or fail on the day, so save real results first:

```bash
cd backend && source .venv/bin/activate
python -m app.seed                       # runs the 8 starter problems for real (takes a few minutes)
python -m app.seed "your own problem"    # add your own, for example the pwn.college one
```

This fills the cache and writes `backend/data/snapshot.json`. **Commit that file.** On startup the
app loads it into an empty cache, so the home page is full of real videos and thumbnails, and those
searches open instantly even with no internet. If a live search ever fails, the saved version is
shown instead of an empty page. Set `CACHE_TTL_HOURS=720` to keep fresh searches for a month.

Demo script: open Home, click an example problem, open the top result, point at the segment label,
the evidence threads and the context bridge, then click "Yes" and open History.

## Deploy

Short version for a class demo: see **DEPLOY.md** (step by step, free, no localhost needed).

**Backend on Render**
1. Push this repo to GitHub.
2. In Render choose New, then Blueprint, and select the repo (it reads `render.yaml`). Or create a Web Service by hand with root `backend`, build `pip install -r requirements.txt`, start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
3. Add the environment variables from the table above. Set `CORS_ORIGINS` to your Vercel URL (for example `https://geekstube.vercel.app`).

**Frontend on Vercel**
1. Import the repo, set the root directory to `frontend`.
2. Add `NEXT_PUBLIC_API_URL` set to your Render URL (no trailing slash).
3. Deploy.

## Known limits (read before you demo)

- **Video lengths need a YouTube API key.** Without one, titles and thumbnails still work (oEmbed) but the
  length is unknown, so the Longs and length filters on Browse show nothing. Add `YOUTUBE_API_KEY` to use them.
- **The Hacker News feed refreshes itself** every 6 hours when someone opens the site, and `python -m app.seed`
  fills it too. Categories are assigned by keywords in the title, so a few videos land in "Other".

- **Transcripts from cloud servers.** YouTube often blocks transcript requests from data-center IPs. If that happens the app still works, but segments fall back to the timestamp people linked, or the first 4 minutes. If you see this, run the backend somewhere with a normal IP or add a proxy to `youtube.py`.
- **SQLite on free hosting.** Render's free tier wipes the disk on redeploy, so the cache and feedback reset. Attach a disk or move to Postgres for anything permanent.
- **Home feed starts empty** until people search. In live mode it shows starter problems at first. Run a few searches yourself to fill it.
- **Rare problems** may have no thread mentions. The app then tops up from a YouTube search and says so.
- **The LLM judges only the transcript excerpt**, so verdicts can be wrong. The threads shown as evidence are the real proof.
- Not affiliated with YouTube. The logo and name are original.

## Project layout

```
backend/app/
  sources/      reddit.py, stackexchange.py, hackernews.py, youtube.py, papers.py, articles.py
  edu.py        free course channel list
  roadmaps.json + roadmaps.py   the roadmaps (edit the JSON to add one)
  resources.py  papers + articles lookup (cached)
  extract.py    YouTube link + timestamp parsing, "this worked" detection
  search_index.py  BM25 and segment finder
  ranking.py    scoring
  llm.py        outcomes, level, context bridge, gaps
  pipeline.py   the whole search flow and the home feed
  feed.py       the Hacker News feed: crawl, categories, length filters
  fixtures.py   demo data
  main.py       API: /api/search, /api/resources, /api/roadmaps, /api/home, /api/feedback, /api/health
frontend/app/   home, roadmaps, browse (Longs), categories, results, watch, liked, history, watch-later, playlists, settings
```

## Contributing and support

Stars, issues and pull requests are welcome. If GeeksTube helped you learn something, a star on GitHub
helps other learners find it. See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

## What makes GeeksTube different

- **Test yourself**: AI-written multiple-choice quiz for any topic (`/quiz`, needs an LLM key).
- **Study-time filter**: show only videos that fit the time you have (under 15 min, 45 min, 2 hours).
- **My progress**: daily goal, learning streak, a 7-day chart, and downloadable notes. Stored in your browser only.
- **Notes under every video**, collected in one place.
- **English-only filter** that hides Spanish, Portuguese, French, German and Hindi titles (switchable).
- Every recommendation shows who vouched for it (Hacker News, Stack Exchange, GitHub lists, forums).
- **Courses**: free university lectures (MIT OpenCourseWare, Harvard CS50, Stanford, Berkeley, Yale, freeCodeCamp, Khan Academy, top AI courses) playable here without enrolling.
- **Shorts**: a vertical, swipe-style feed of videos under 3 minutes. Scroll to learn at random, or search a topic to get only its shorts. The page fills itself on first visit (needs YOUTUBE_API_KEY); `python -m app.ingest --only shorts` adds more.
- **Courses**: shelves of free lectures from 30 sources (universities, big tech, DevOps, AI, security, maths), searchable across all of them.
- **Solve a problem**: solved questions from Stack Overflow, Stack Exchange sites and closed GitHub issues, each with a button to find videos on the same problem.


## License

GeeksTube is source-available, not open source. You may read the code and contribute through pull requests, but you may not copy, modify, redistribute or host it, or present it as your own. See [LICENSE](LICENSE) for the full terms.

# The video pack: best videos, saved in the repository

The server loads `backend/data/catalog.seed.jsonl.gz` every time it starts, so a Render restart never
brings back an empty site. You build that file on your own computer (where your YouTube key and quota are),
then upload it to GitHub once. Refresh it every month or two the same way.

## Build it (about 3 days, 20 minutes of your time in total)

Open a terminal in the `backend` folder. First time only:

```
python -m venv .venv
.venv\Scripts\activate          (Windows)   |   source .venv/bin/activate   (Mac/Linux)
pip install -r requirements.txt
```

Put your key in `backend/.env` (copy `.env.example`): `YOUTUBE_API_KEY=your_key`

**Every day for 3 days** (the free YouTube limit is 10,000 units a day, so the crawl is split up and it
remembers where it stopped, nothing is paid for twice):

```
python -m app.ingest --only youtube --budget 9500
python -m app.ingest --only search --search-budget 9500
```

Day 1 run the first line only, day 2 and 3 run the second line (about 98 searches a day, 282 in total, covering
141 topics x 2 queries: "full course" and "tutorial for beginners", sorted by views). If a run says quota
exceeded, stop and continue tomorrow. Any day you can also run the free sources, which cost no quota:

```
python -m app.ingest --only peertube
python -m app.ingest --only archive
python -m app.ingest --only shorts --budget 2500
```

Then check what you collected and write the pack:

```
python -m app.seedpack info
python -m app.seedpack export --limit 30000 --shorts 3000
```

The export keeps the highest-scored videos (views, like ratio, full courses first), at most 600 from one channel,
with no duplicates. It prints the file size. GitHub's web upload accepts up to 25 MB; if it is bigger, export
again with a smaller `--limit`.

## Put it live

1. On GitHub upload `backend/data/catalog.seed.jsonl.gz` (folder `backend/data`), replacing the old one if any.
2. Render -> your service -> Environment: set `AUTO_INGEST` to `0`. (Optional: GitHub -> Actions -> "Refresh video
   catalog" -> Disable workflow, it is not needed any more.)
3. Render redeploys. In the logs you should see: `video pack: NNNNN videos added`.
4. Open `https://YOUR-RENDER-URL/api/catalog/stats` (or `/api/health`) and reload geekstube.tech.

## How it behaves

- Every restart: the pack is loaded again in about a second (Render's disk is empty after a restart, the repository is not).
- On a server with a real disk (Azure) it is loaded once, and again only when you upload a newer pack.
- The Hacker News recommendations still refresh in the background and appear next to the pack videos.
- The home page shows the best 15,000 videos; the whole pack stays searchable.

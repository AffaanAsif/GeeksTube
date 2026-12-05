# The video pack: best videos, saved in the repository

The server loads `backend/data/catalog.seed.jsonl.gz` every time it starts, so a Render restart never
brings back an empty site. You build that file on your own computer (where your YouTube key and quota are),
then upload it to GitHub once. Refresh it every month or two the same way.

## Build it: one command, once, today (about 30-40 minutes, nothing to do while it runs)

Open PowerShell in the `backend` folder. First time only:

```
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

Copy `.env.example` to `.env` and set `YOUTUBE_API_KEY=your_key`. Then:

```
python -m app.seedpack build
```

It prints its progress for each source (channels, shorts, search, PeerTube, Internet Archive) and ends by writing
`backend/data/catalog.seed.jsonl.gz` and printing its size. It uses about 9,600 of YouTube's free 10,000 daily units,
so run it only once per day.

Want a bigger pack later? Run the same command on another day: it remembers what it already collected and adds
new videos, and then writes a larger file.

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

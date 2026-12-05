# Put GeeksTube online (no localhost)

You end up with one web address, for example `https://geekstube.vercel.app`. Open it from any phone or laptop.
Everything runs on the hosts' servers, so nothing has to run on your computer.

Two free services are used:
- **Render** runs the Python backend (the brain, the database, the crawler).
- **Vercel** runs the website you see.

You need free accounts on GitHub, Render and Vercel. Total time: about 20 minutes.

## Step 1. Put the code on GitHub
1. Create a new empty repository on github.com (for example `geekstube`).
2. Unzip `GeeksTube.zip`. In Command Prompt, inside the folder:
   ```
   git init
   git add .
   git commit -m "GeeksTube"
   git branch -M main
   git remote add origin https://github.com/AffaanAsif/geekstube.git
   git push -u origin main
   ```

## Step 2. Deploy the backend on Render
**If Render's Blueprint option asks for a card**, skip it and make the service by hand (the Free instance type should not ask for one):
New, then **Web Service**, then pick your repo. Set Root Directory `backend`, Runtime `Python 3`,
Build Command `pip install -r requirements.txt`, Start Command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`,
Instance Type **Free**. Under Environment add `YOUTUBE_API_KEY`, `CORS_ORIGINS`, `AUTO_INGEST=1`, `INGEST_BUDGET=8000`
and `PYTHON_VERSION=3.12.7`. Render's rules can change, so if it still asks for a card, use another free host
that needs no card, for example a Hugging Face Space (Docker type), and tell me so I can add its settings.

Blueprint way:
1. Go to render.com, then **New**, then **Blueprint**, and choose your repository. It reads `render.yaml`.
2. When asked for secret values, fill in:
   - `YOUTUBE_API_KEY`: your YouTube Data API key (needed for full courses and the crawler).
   - `LLM_API_KEY`: optional, only for personalised roadmaps.
   - `CORS_ORIGINS`: leave empty for now, you fill it in step 4.
3. Wait for the deploy. Copy your backend address, like `https://learntube-api.onrender.com`.
4. Test it: open `https://learntube-api.onrender.com/api/health`. You should see a JSON answer.

## Step 3. Deploy the website on Vercel
1. Go to vercel.com, then **Add New Project**, and choose the same repository.
2. Set **Root Directory** to `frontend`.
3. Under Environment Variables add `NEXT_PUBLIC_API_URL` = your Render address (no slash at the end).
4. Deploy. Copy your website address, like `https://geekstube.vercel.app`.

## Step 4. Connect them
In Render, open your service, then Environment, and set `CORS_ORIGINS` to your Vercel address
(for example `https://geekstube.vercel.app`). Save. Render restarts by itself.

Now open your Vercel address and search for `docker`. That is the address you show in class.

## The video catalog fills itself
`AUTO_INGEST=1` is set in `render.yaml`. After the backend starts, it crawls in the background once a day
(YouTube channels, PeerTube, Internet Archive) with no terminal. Check progress at
`https://YOUR-BACKEND/api/catalog/stats`.

## Things to know before presenting
- **Free Render sleeps** after about 15 minutes without visitors. The first page load then takes up to a minute.
  Open the site once a few minutes before you present, or use a paid plan.
- **Free Render erases its disk on every redeploy**, so the catalog starts empty again and refills over days.
  To keep it, use a paid plan with a 1 GB disk (instructions in `render.yaml`).
- **Right before the class**, search the topics you will demo (for example `c++`, `docker`) once, so they are saved.
- **Keep keys secret.** Never put them in GitHub. Render and Vercel store them for you.
- **A real domain** (for example `learntube.com`) can be added in Vercel under Settings, then Domains. It costs about $10 a year.
- I have not deployed this myself, because I cannot reach Render or Vercel from here. The files are standard, but if a step fails, send me the error message.

## Filling the catalog when your host has no terminal (Render free)

1. On Render, open your backend service, then Environment, and add `ADMIN_KEY` (any long random text) and `AUTO_INGEST=1`. Save, and let it redeploy.
2. Open `https://YOUR-BACKEND.onrender.com/api/admin/ingest?key=YOUR_KEY` in a browser. It starts the crawl in the background and answers at once.
3. After a few minutes, open `https://YOUR-BACKEND.onrender.com/api/admin/report?key=YOUR_KEY` to see the report, any errors and the catalog size.
4. Optional: add `&only=youtube`, `&only=shorts`, `&only=peertube` or `&only=archive` to crawl one source. Needs `YOUTUBE_API_KEY` for YouTube.

Free Render wipes its disk on each redeploy, so run step 2 again after a redeploy. Without `ADMIN_KEY` the endpoint does not exist (404).

## Keeping the catalog growing by itself
Three things work together, and none needs a terminal:
1. **The backend re-checks every crawled channel for new uploads** (every 2 days, 2 quota units per channel) and
   crawls PeerTube and Internet Archive topics again after a week. It runs twice a day while the backend is awake
   (`AUTO_INGEST=1`).
2. **A GitHub schedule wakes the backend every 6 hours** (`.github/workflows/refresh-catalog.yml`), so the crawl keeps
   running even though free Render sleeps. In your GitHub repo open Settings, Secrets and variables, Actions, and add
   two secrets: `BACKEND_URL` (your Render address, no slash at the end) and `ADMIN_KEY` (the same value as on Render).
3. **The home page reloads its videos every 10 minutes** while it is open, and has a Refresh link.

Free Render erases its disk when it redeploys, so after a redeploy the catalog refills over the next rounds.
To make it permanent, use a host with a persistent disk (Render paid, Fly.io volume, or a small VPS).


## What the home feed is made of

The home page works like HackerTube: an endless grid of videos that developers keep recommending on Hacker News, plus every video the crawler has collected from YouTube channels, PeerTube and the Internet Archive. It refreshes by itself:

- The backend rebuilds the Hacker News part every 6 hours in the background and the catalog every 12 hours (`AUTO_INGEST=1`).
- `/api/admin/ingest?key=...&only=feed` rebuilds the Hacker News feed on demand; the GitHub Actions job calls the full crawl every 6 hours, which includes it.
- The page itself reloads its grid every 10 minutes while you sit at the top of it.
- Categories page: `/api/feed` now also returns a `tree` (top category, sub-topics and counts) and accepts `mode=recent|longs|gems|all` and `sub=`.

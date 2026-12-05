# Put LearnTube online (no localhost)

You end up with one web address, for example `https://learntube.vercel.app`. Open it from any phone or laptop.
Everything runs on the hosts' servers, so nothing has to run on your computer.

Two free services are used:
- **Render** runs the Python backend (the brain, the database, the crawler).
- **Vercel** runs the website you see.

You need free accounts on GitHub, Render and Vercel. Total time: about 20 minutes.

## Step 1. Put the code on GitHub
1. Create a new empty repository on github.com (for example `learntube`).
2. Unzip `LearnTube.zip`. In Command Prompt, inside the folder:
   ```
   git init
   git add .
   git commit -m "LearnTube"
   git branch -M main
   git remote add origin https://github.com/AffaanAsif/learntube.git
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
4. Deploy. Copy your website address, like `https://learntube.vercel.app`.

## Step 4. Connect them
In Render, open your service, then Environment, and set `CORS_ORIGINS` to your Vercel address
(for example `https://learntube.vercel.app`). Save. Render restarts by itself.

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

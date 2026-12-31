<p align="center">
  <a href="https://www.geekstube.tech"><img src="docs/banner.svg" alt="GeeksTube: programming videos developers actually recommend" width="100%"></a>
</p>

<h1 align="center">GeeksTube</h1>

<p align="center">
  <b>Programming videos that real developers recommend, found in real discussions.</b><br>
  Not ranked by views. Ranked by who vouched for them.
</p>

<p align="center">
  <a href="#why">Why</a> ·
  <a href="#features">Features</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#run-it-yourself">Run it</a> ·
  <a href="#contribute">Contribute</a> ·
  <a href="#faq">FAQ</a>
</p>

<p align="center">
  <a href="https://www.geekstube.tech"><img alt="Live site" src="https://img.shields.io/badge/live-geekstube.tech-ff4d6d?style=flat-square"></a>
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/badge/license-AGPL--3.0-blue?style=flat-square"></a>
  <img alt="Next.js 15" src="https://img.shields.io/badge/Next.js-15-black?style=flat-square&logo=nextdotjs">
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178c6?style=flat-square&logo=typescript&logoColor=white">
  <a href="https://github.com/AffaanAsif/GeeksTube/stargazers"><img alt="Stars" src="https://img.shields.io/github/stars/AffaanAsif/GeeksTube?style=flat-square"></a>
  <a href="https://github.com/AffaanAsif/GeeksTube/issues"><img alt="Issues" src="https://img.shields.io/github/issues/AffaanAsif/GeeksTube?style=flat-square"></a>
</p>

---

## Why

Search "learn Docker" on YouTube and you get whatever the algorithm likes. Ask on Hacker News or Stack Overflow and people link the videos that actually helped them.

GeeksTube collects those links. Every video on the home page was mentioned by at least two different people in a real discussion, and each one shows who recommended it and where.

**Live site: [geekstube.tech](https://www.geekstube.tech)**. Free, no sign-up.

https://github.com/user-attachments/assets/d0fe2e90-af3a-4127-8632-6b3fa9242f87

## Features

| | |
| --- | --- |
| **Recommended feed** | More than 20,000 videos taken from years of Hacker News comments, Stack Exchange answers and developer forums. Endless scroll, a different mix on every visit. |
| **Topic search** | Search "C++" or "docker" and get on-topic videos sorted beginner, then intermediate, then advanced, full courses first. |
| **Problem search** | Describe a concrete problem. GeeksTube reads threads that solved it and jumps to the moment in the video. |
| **Free courses** | Lectures from MIT OpenCourseWare, CS50, Stanford, freeCodeCamp and more, playable without enrolling. |
| **Roadmaps** | Step-by-step paths with levels, hours, labs and a final project. Progress is saved in your browser. |
| **Shorts** | A swipe-style feed of videos under three minutes. |
| **Papers and articles** | arXiv, OpenAlex, Wikipedia and dev.to, filtered to the topic you search. |
| **Your tools** | Liked, history, watch later, playlists, notes under each video, study-time filter and a quiz for any topic. |

## How it works

<p align="center"><img src="docs/flow.gif" alt="Animated flow: collect, extract, count people, check, feed" width="100%"></p>

1. **Collect.** Read Hacker News (the full public archive), Stack Exchange, GitHub lists, Discourse forums, Lobsters and Lemmy.
2. **Extract.** Pull every YouTube link and timestamp out of posts, answers and comments.
3. **Count people, not mentions.** A video is kept only when at least two different authors recommend it.
4. **Check it.** Look each video up on the YouTube Data API. Skip anything that can't be embedded or is too short.
5. **Show the evidence.** Every video links back to the threads that recommended it.

Videos always play in YouTube's own player. GeeksTube links to them and never hosts them.

## Run it yourself

You need **Python 3.12 or 3.13** and **Node 20+**.

<p align="center"><img src="docs/collector.gif" alt="Terminal: the collector reads the Hacker News archive and writes the snapshot" width="100%"></p>

```bash
# Backend
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000

# Frontend (new terminal)
cd frontend
npm install
cp .env.example .env.local
npm run dev        # http://localhost:3000
```

On Windows use `.venv\Scripts\activate` and `copy`. A YouTube API key is recommended for video lengths and fuller topic pages. Keys, the collector commands, deploy steps and internals are in **[docs/SETUP.md](docs/SETUP.md)**.

## Tech

- **Frontend:** Next.js 15, React 19, TypeScript
- **Backend:** Python, FastAPI, SQLite with full-text search
- **Hosting:** Vercel (frontend), Render (backend)
- **Data:** Hacker News archive read with DuckDB, YouTube Data API, Stack Exchange API

## Contribute

Pull requests are welcome, and a few take five minutes:

- **Add or fix a roadmap.** Edit `backend/app/roadmaps.json`. No Python needed.
- **Add free channels or topics** in `backend/app/seeds.json`.
- **Improve the UI.** Accessibility, mobile layout and speed fixes all help.
- **Report a bad video or a broken page** with an issue.
- **Write tests** in `backend/tests/` and run them with `cd backend && pytest`.

Please read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md) first. Security problems go through [SECURITY.md](SECURITY.md), not a public issue.

## FAQ

**Is it free?**
Yes. There is no sign-up and no paywall.

**Who owns the videos?**
Their creators. GeeksTube only links to them and plays them in YouTube's own player. See the [credits and takedown page](https://www.geekstube.tech/sources).

**Why aren't Coursera, Udemy or edX included?**
They have no public video API and don't allow scraping.

**Why are some videos not about programming?**
Developers recommend talks and documentaries too. The feed is built from what people link, then filtered by topic.

**Is it open source?**
Yes. The code is under the [GNU AGPL-3.0](LICENSE). You can use, change and share it. If you run a changed version online, you must share your changes under the same license.

**How do I report a video or ask for removal?**
Open an [issue](https://github.com/AffaanAsif/GeeksTube/issues/new) or use the [contact page](https://www.geekstube.tech/contact).

## Credits

Created by [Affaan Asif](https://github.com/AffaanAsif). Copyright (C) 2026 Affaan Asif and contributors. Not affiliated with YouTube. If GeeksTube helped you learn something, a star helps other people find it.

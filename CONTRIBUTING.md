# Contributing to GeeksTube

Thanks for helping people learn. GeeksTube is open source under the [AGPL-3.0](LICENSE), and contributions are accepted under the same license. The easiest ways to contribute:

## Add a roadmap
Edit `backend/app/roadmaps.json`. Every step needs: `title`, `level` (beginner, intermediate or advanced, in that order), `hours`, `summary`, `outcome`, `query` (videos), `papers` and `articles` (search phrases), at least two `labs` and two `docs` ({title, url, note}), and each roadmap needs a `capstone`. Only link to free, stable sites. `pytest` checks the shape. A shortened example:

```json
{
  "slug": "go",
  "title": "Go",
  "description": "Build fast backend services.",
  "level": "Beginner to intermediate",
  "steps": [
    {"title": "Syntax and tooling", "summary": "Variables, functions, modules.", "query": "learn go programming tutorial"}
  ]
}
```
Each step's `query` is searched live for videos, papers and articles, so never paste video IDs.
Aim for 5 to 8 steps in learning order. Run `cd backend && pytest`.

## Add a free course channel
Add a lowercase fragment of the channel name to `FREE_EDU` in `backend/app/edu.py`. Only free, non-paywalled sources.

## Add a source
Create a module in `backend/app/sources/`, return the models in `models.py`, add a test that uses
`httpx.MockTransport` (see `tests/test_resources.py`). Respect each site's terms and rate limits.

## Checks before a pull request
```
cd backend && pytest
cd frontend && npx tsc --noEmit && npm run build
```

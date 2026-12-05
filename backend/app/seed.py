"""Run real searches once and save the results, so a demo never depends on live APIs.

    cd backend && python -m app.seed            # uses the built-in starter problems
    python -m app.seed "my own problem" "another one"

It fills the local cache, then writes data/snapshot.json. Commit that file: the app loads it on
startup (when the cache is empty), so a fresh deploy already has real videos on the home page.
Needs an internet connection and DEMO_MODE unset (or 0).
"""

import asyncio
import os
import sys
import time

from . import db, feed, fixtures, pipeline
from .config import get_settings


async def main(queries: list[str]) -> None:
    s = get_settings()
    if s.demo_mode:
        print("Demo mode is on, so seeding would save fake data. Remove DEMO_MODE=1 from backend/.env first.")
        sys.exit(1)
    os.environ["CACHE_TTL_HOURS"] = "0"  # force fresh searches
    ok = 0
    for i, q in enumerate(queries, 1):
        t0 = time.time()
        try:
            resp = await pipeline.search(q, s)
        except Exception as e:  # keep going, one bad query should not stop the run
            print(f"[{i}/{len(queries)}] FAILED {q!r}: {e}")
            continue
        print(f"[{i}/{len(queries)}] {len(resp.results):>2} videos  {time.time() - t0:4.1f}s  {q}")
        ok += len(resp.results) > 0
        await asyncio.sleep(1)  # be polite to the APIs
    try:
        count = await feed.refresh(s)
        print(f"Hacker News feed: {count} videos")
    except Exception as e:
        print(f"Feed refresh failed: {e}")
    n = db.export_snapshot(s.snapshot_path)
    print(f"\nSaved {n} searches ({ok} with results) to {s.snapshot_path}. Commit that file.")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1:] or fixtures.SEED_QUERIES))

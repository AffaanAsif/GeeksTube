import pytest

from app import pipeline
from app.sources import communities


@pytest.fixture(autouse=True)
def _no_live_open_platforms(monkeypatch):
    """Tests never reach PeerTube or the Internet Archive unless they mock them on purpose."""
    async def none(topic, limit=20):
        return []
    monkeypatch.setattr(pipeline, "_open_platforms", none)


@pytest.fixture(autouse=True)
def _no_live_communities(monkeypatch):
    async def none(query, s):
        return []
    monkeypatch.setattr(communities, "all_open", none)


@pytest.fixture(autouse=True)
def _fresh_rate_limits():
    from app import ratelimit
    ratelimit._hits.clear()
    yield

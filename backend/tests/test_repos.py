from app import repos


def test_every_repo_has_license_and_known_tags():
    from app import roadmaps
    slugs = {r["slug"] for r in roadmaps.listing()}
    for r in repos.listing():
        assert r["license"] and r["why"] and r["category"]
        assert set(r["tags"]) <= slugs, r["name"]
        if r["inline"]:
            assert r["license"] in {"MIT", "CC0-1.0", "CC-BY-4.0", "CC-BY-SA-4.0", "BSD-3-Clause", "Apache-2.0"}


def test_filters():
    assert repos.get("TheAlgorithms", "python")["stars"] > 0
    assert all("rust" in r["tags"] for r in repos.listing(tag="rust"))
    assert repos.listing(q="gitignore")[0]["name"] == "gitignore"
    assert repos.get("nobody", "nothing") is None

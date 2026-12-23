import os
from dataclasses import dataclass, field
from pathlib import Path


def _load_dotenv() -> None:
    """Read backend/.env (KEY=value lines) into the environment. Real environment variables win."""
    for path in (Path(__file__).resolve().parent.parent / ".env", Path(".env")):
        if not path.is_file():
            continue
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, value = line.partition("=")
            key, value = key.strip(), value.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = value


_load_dotenv()


def _env(name: str, default: str = "") -> str:
    return os.environ.get(name, default).strip()


@dataclass
class Settings:
    youtube_api_key: str = field(default_factory=lambda: _env("YOUTUBE_API_KEY"))
    reddit_client_id: str = field(default_factory=lambda: _env("REDDIT_CLIENT_ID"))
    reddit_client_secret: str = field(default_factory=lambda: _env("REDDIT_CLIENT_SECRET"))
    reddit_user_agent: str = field(
        default_factory=lambda: _env("REDDIT_USER_AGENT", "geekstube/0.1 (portfolio project)")
    )
    stackexchange_key: str = field(default_factory=lambda: _env("STACKEXCHANGE_KEY"))
    github_token: str = field(default_factory=lambda: _env("GITHUB_TOKEN"))
    admin_key: str = field(default_factory=lambda: _env("ADMIN_KEY"))  # empty = the admin endpoint is switched off
    contact_email: str = field(default_factory=lambda: _env("CONTACT_EMAIL"))
    llm_provider: str = field(default_factory=lambda: _env("LLM_PROVIDER", "anthropic").lower())
    llm_api_key: str = field(default_factory=lambda: _env("LLM_API_KEY"))
    llm_model: str = field(default_factory=lambda: _env("LLM_MODEL", "claude-sonnet-4-5"))
    llm_base_url: str = field(
        default_factory=lambda: (_env("LLM_BASE_URL") or "https://api.openai.com/v1").rstrip("/")
    )
    explain_model: str = field(default_factory=lambda: _env("EXPLAIN_MODEL"))  # empty = pick a gpt-oss-120b name that fits the provider
    explain_base_url: str = field(default_factory=lambda: _env("EXPLAIN_BASE_URL").rstrip("/"))
    explain_api_key: str = field(default_factory=lambda: _env("EXPLAIN_API_KEY"))
    judge0_url: str = field(default_factory=lambda: _env("JUDGE0_URL").rstrip("/"))  # code runner for C++, Java and others
    judge0_key: str = field(default_factory=lambda: _env("JUDGE0_KEY"))
    cors_origins: list[str] = field(
        default_factory=lambda: [
            o.strip() for o in _env("CORS_ORIGINS", "http://localhost:3000").split(",") if o.strip()
        ]
    )
    db_path: str = field(default_factory=lambda: _env("DB_PATH", "geekstube.db"))
    demo_flag: str = field(default_factory=lambda: _env("DEMO_MODE"))
    cache_ttl_hours: float = field(default_factory=lambda: float(_env("CACHE_TTL_HOURS", "24") or 24))
    snapshot_path: str = field(default_factory=lambda: _env("SNAPSHOT_PATH", "data/snapshot.json"))

    seed_path: str = field(default_factory=lambda: _env("CATALOG_SEED", "data/catalog.seed.jsonl.gz"))
    auto_ingest: bool = field(default_factory=lambda: _env("AUTO_INGEST") in ("1", "true", "yes"))
    ingest_budget: int = field(default_factory=lambda: int(_env("INGEST_BUDGET", "8000") or 8000))

    @property
    def has_youtube(self) -> bool:
        return bool(self.youtube_api_key)

    @property
    def has_reddit(self) -> bool:
        return bool(self.reddit_client_id and self.reddit_client_secret)

    @property
    def has_llm(self) -> bool:
        return bool(self.llm_api_key)

    @property
    def demo_mode(self) -> bool:
        """Sample data is used only when DEMO_MODE=1. Otherwise the app runs live; Hacker News,
        Stack Exchange and YouTube oEmbed need no keys."""
        return self.demo_flag.lower() in ("1", "true", "yes")


def get_settings() -> Settings:
    return Settings()

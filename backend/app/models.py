from pydantic import BaseModel, Field, model_validator

from . import platforms, relevance


class Mention(BaseModel):
    """One place where a community member pointed at a video."""

    video_id: str
    start: int | None = None  # seconds, if the link carried a timestamp
    source: str  # reddit | stackexchange | hackernews
    community: str  # e.g. r/linuxquestions, Unix and Linux
    thread_id: str
    thread_url: str
    votes: int = 0
    snippet: str = ""
    accepted: bool = False
    worked_signals: int = 0  # replies in the same thread that say it helped


class Evidence(BaseModel):
    source: str
    community: str
    votes: int
    snippet: str
    url: str


class Segment(BaseModel):
    start: int
    end: int
    from_transcript: bool = False


class VideoResult(BaseModel):
    video_id: str
    title: str
    channel: str
    duration: int  # seconds, whole video
    thumbnail: str
    published: str | None = None
    segment: Segment
    threads: int = 0
    upvotes: int = 0
    worked: int = 0
    sources: dict[str, int] = Field(default_factory=dict)
    level: str | None = None
    outcomes: list[str] = Field(default_factory=list)
    bridge: str | None = None
    verdict: str | None = None  # solves | partial | basics
    evidence: list[Evidence] = Field(default_factory=list)
    score: float = 0.0
    free_course: bool = False  # from a known free-education channel
    course: bool = False  # a full course (long, structured), not a single explainer
    platform: str = "youtube"  # youtube | peertube | archive
    embed_url: str | None = None  # what the watch page puts in its player
    url: str | None = None  # the video's own page, for "open on original site"
    english: bool = True  # a title that looks English; the site lets people filter on it

    @model_validator(mode="after")
    def _where(self):
        self.platform = platforms.kind(self.video_id)
        self.embed_url = platforms.embed_url(self.video_id)
        self.url = platforms.page_url(self.video_id)
        self.english = relevance.is_english(self.title)
        return self


class Resource(BaseModel):
    """A paper or article that is not a video."""

    kind: str  # paper | article
    source: str  # arXiv, OpenAlex, Wikipedia, Hacker News
    title: str
    url: str
    pdf_url: str | None = None
    authors: list[str] = Field(default_factory=list)
    year: int | None = None
    summary: str = ""
    citations: int = 0
    open_access: bool = False


class ResourcesResponse(BaseModel):
    query: str
    page: int = 1
    papers: list[Resource] = Field(default_factory=list)
    articles: list[Resource] = Field(default_factory=list)
    more_papers: bool = False  # another page is probably available
    more_articles: bool = False


class SearchResponse(BaseModel):
    query: str
    gaps: list[str] = Field(default_factory=list)
    results: list[VideoResult]
    demo: bool = False
    note: str | None = None


class HomeSection(BaseModel):
    title: str
    subtitle: str | None = None
    kind: str  # videos | queries
    videos: list[VideoResult] = Field(default_factory=list)
    queries: list[dict] = Field(default_factory=list)


class HomeResponse(BaseModel):
    sections: list[HomeSection]
    demo: bool = False


class FeedbackIn(BaseModel):
    video_id: str
    query: str
    solved: bool

export type Evidence = {
  source: string;
  community: string;
  votes: number;
  snippet: string;
  url: string;
};

export type Segment = { start: number; end: number; from_transcript: boolean };

export type VideoResult = {
  video_id: string;
  title: string;
  channel: string;
  duration: number;
  thumbnail: string;
  published: string | null;
  segment: Segment;
  threads: number;
  upvotes: number;
  worked: number;
  sources: Record<string, number>;
  level: string | null;
  outcomes: string[];
  bridge: string | null;
  verdict: "solves" | "partial" | "basics" | null;
  evidence: Evidence[];
  score: number;
  views?: number;
  likes?: number;
  free_course?: boolean;
  course?: boolean;
  platform?: "youtube" | "peertube" | "archive";
  embed_url?: string | null;
  url?: string | null;
  english?: boolean;
};

export type SearchResponse = {
  query: string;
  gaps: string[];
  results: VideoResult[];
  demo: boolean;
  note: string | null;
};

export type HomeSection = {
  title: string;
  subtitle: string | null;
  kind: "videos" | "queries";
  videos: VideoResult[];
  queries: { query: string; hits: number; segments: number }[];
};

export type HomeResponse = { sections: HomeSection[]; demo: boolean };

export type FeedVideo = VideoResult & { categories: string[] };

export type FeedResponse = {
  videos: FeedVideo[];
  categories: { name: string; count: number }[];
  tree: { name: string; count: number; subs: { name: string; count: number }[] }[];
  updated_at: number;
  demo: boolean;
  note: string | null;
  total: number;
  next_offset: number | null;
  seed: number;
};

export type Resource = {
  kind: "paper" | "article";
  source: string;
  title: string;
  url: string;
  pdf_url: string | null;
  authors: string[];
  year: number | null;
  summary: string;
  citations: number;
  open_access: boolean;
};

export type ResourcesResponse = {
  query: string;
  page?: number;
  papers: Resource[];
  articles: Resource[];
  more_papers?: boolean;
  more_articles?: boolean;
};

export type Link = { title: string; url: string; note: string; kind?: string };
export type Level = "beginner" | "intermediate" | "advanced";
export type RoadmapStep = {
  title: string;
  summary: string;
  outcome: string;
  level: Level;
  hours: number;
  query: string;
  papers: string;
  articles: string;
  labs: Link[];
  docs: Link[];
};
export type RoadmapSummary = {
  slug: string; title: string; description: string; level: string; steps: number; hours: number; labs: number;
};
export type Roadmap = {
  slug: string; title: string; description: string; level: string;
  capstone: { title: string; description: string };
  steps: RoadmapStep[];
};

export type QuizQuestion = { q: string; options: string[]; answer: number; why: string };
export type QuizResponse = { topic: string; questions: QuizQuestion[] };

export type PracticeProblem = {
  id: string; title: string; statement: string; language: string; label: string; starter: string;
  tests: { input: string; expected: string }[]; solution: string; hint: string;
};

export type Repo = {
  owner: string; name: string; stars: number; license: string; branch: string; pushed: string;
  category: string; level: string; tags: string[]; why: string; inline: boolean;
};

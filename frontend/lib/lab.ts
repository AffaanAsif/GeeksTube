// Visual Lab: the list of lessons and the languages they can show.
export type Lang = "python" | "javascript" | "cpp" | "rust";

export const LANGS: { id: Lang; label: string; dot: string }[] = [
  { id: "python", label: "Python", dot: "#facc15" },
  { id: "cpp", label: "C++", dot: "#60a5fa" },
  { id: "rust", label: "Rust", dot: "#fb923c" },
  { id: "javascript", label: "JavaScript", dot: "#fde047" },
];

export type Category = "Data structures" | "Algorithms" | "Machine learning" | "Unit tests";
export const CATEGORIES: Category[] = ["Data structures", "Algorithms", "Machine learning", "Unit tests"];

export type Lesson = {
  slug: string;
  title: string;
  short: string;
  category: Category;
  level: "Beginner" | "Intermediate";
  hint: string;
  blurb: string;
  steps: string;
  thumb: "list" | "bars" | "fit" | "tests";
};

export const LESSONS: Lesson[] = [
  {
    slug: "linked-list",
    title: "Linked list: add, insert and delete nodes",
    short: "Linked list",
    category: "Data structures",
    level: "Beginner",
    hint: "Interactive · add your own operations",
    blurb: "Add, insert and remove nodes and watch the pointers move, one line at a time.",
    steps: "12+ steps",
    thumb: "list",
  },
  {
    slug: "sorting",
    title: "Sorting: bubble, selection and insertion",
    short: "Sorting",
    category: "Algorithms",
    level: "Beginner",
    hint: "Interactive · type your own numbers",
    blurb: "Every comparison and swap as moving bars, for three different algorithms.",
    steps: "20+ steps",
    thumb: "bars",
  },
  {
    slug: "gradient-descent",
    title: "Gradient descent: fit a line step by step",
    short: "Gradient descent",
    category: "Machine learning",
    level: "Beginner",
    hint: "Interactive · change the learning rate",
    blurb: "A real training loop. See the line settle onto the points and the loss fall.",
    steps: "20+ steps",
    thumb: "fit",
  },
  {
    slug: "unit-tests",
    title: "Unit tests: why does this one fail?",
    short: "Unit tests",
    category: "Unit tests",
    level: "Beginner",
    hint: "Interactive · fix the code, add tests",
    blurb: "Run the tests, read the failure, fix the function and run them again.",
    steps: "6+ steps",
    thumb: "tests",
  },
];

export const SOON = [
  { title: "Neural network: watch a forward pass", category: "Machine learning" },
  { title: "Pointers and memory: stack vs heap", category: "Systems" },
  { title: "Binary tree: insert and walk with BFS and DFS", category: "Data structures" },
  { title: "Recursion: watch the call stack grow", category: "Fundamentals" },
];

export function lessonBySlug(slug: string): Lesson | undefined {
  return LESSONS.find((l) => l.slug === slug);
}

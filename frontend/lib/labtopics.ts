// The 17 Lab topics: address, search title, an introduction, and the pages elsewhere on the site that fit them.
import { CONCEPT_CATS } from "./labconcepts";

type Info = { slug: string; name: string; h1: string; intro: string; more: [string, string][] };
const PY: [string, string] = ["/topics/python", "Learn Python for free"], CODE: [string, string] = ["/topics/programming", "Free programming courses"];

export const LAB_TOPICS: Record<string, Info> = {
  "Arrays and strings": { slug: "arrays-and-strings", name: "array and string problems", h1: "Array and string problems, step by step", more: [PY, CODE],
    intro: "Most coding interviews begin with an array or a string. These lessons cover the patterns that keep coming back: two pointers, sliding windows, prefix sums and remembering what you have already seen. If you are new, start with Two sum, then Move zeroes, then Best time to buy and sell stock." },
  "Sorting and searching": { slug: "sorting-and-searching", name: "sorting and searching", h1: "Sorting and searching algorithms, step by step", more: [PY, CODE],
    intro: "Watch how each sorting method moves the numbers, and see why some need far fewer steps than others. Begin with Bubble sort and Insertion sort, then compare them with Merge sort and Quick sort. Binary search is the one to learn next, because many harder problems are binary search in disguise." },
  "Linked lists, stacks and queues": { slug: "linked-lists-stacks-queues", name: "linked lists, stacks and queues", h1: "Linked lists, stacks and queues, step by step", more: [["/topics/c-and-cpp", "Learn C and C++ for free"], PY],
    intro: "Here every change is a change of arrows, or of which end you take from. The pictures show each pointer as it moves, which is the part that is hard to follow in code alone. Start with Linked list: add, insert and delete, then Reverse a linked list, then Valid parentheses for stacks." },
  "Trees": { slug: "trees", name: "tree algorithms", h1: "Tree algorithms, step by step", more: [PY, CODE],
    intro: "A tree is drawn beside the code, and the node being visited is marked at every step. Learn the four ways to walk a tree first (inorder, preorder, postorder and level order). Search trees, tries, heaps and self-balancing trees all build on those walks." },
  "Graphs": { slug: "graphs", name: "graph algorithms", h1: "Graph algorithms, step by step", more: [PY, CODE],
    intro: "Graphs describe maps, networks and anything with connections. Learn Breadth-first search and Depth-first search first, because most of the other lessons reuse one of them. After that, try Dijkstra's shortest path, Topological sort and Union find." },
  "Hashing and heaps": { slug: "hashing-and-heaps", name: "hash tables and heaps", h1: "Hash tables and heaps, step by step", more: [PY, CODE],
    intro: "A hash table finds things without looking through everything, and a heap always knows its smallest item. These lessons open both up: how keys pick a place, what happens when two keys collide, and how a heap repairs itself after each push and pop." },
  "Dynamic programming": { slug: "dynamic-programming", name: "dynamic programming", h1: "Dynamic programming, step by step", more: [PY, CODE],
    intro: "Dynamic programming means solving small versions of a problem once and reusing the answers. Watching the table fill in, one cell at a time, makes the idea much easier to see. Go in this order: Climbing stairs, House robber, Coin change, then Longest common subsequence." },
  "Recursion and backtracking": { slug: "recursion-and-backtracking", name: "recursion and backtracking", h1: "Recursion and backtracking, step by step", more: [PY, ["/topics/pre-programming", "Start before you write code"]],
    intro: "The open calls are shown as a stack, so you can see a function wait for the ones it started. Begin with Recursion: the call stack and Factorial. Then see backtracking try a choice, fail, and undo it in Subsets, Permutations and N-queens." },
  "Math and bits": { slug: "math-and-bits", name: "math and bit manipulation", h1: "Math and bit manipulation, step by step", more: [PY, CODE],
    intro: "Number tricks that show up in interviews and in real programs: common divisors, primes, fast powers, and working with single bits. If you have ever wondered why 0.1 + 0.2 is not 0.3, there is a lesson for exactly that." },
  "Memory and systems": { slug: "memory-and-systems", name: "memory and operating systems", h1: "Memory and operating systems, step by step", more: [["/topics/linux", "Learn Linux for free"], ["/topics/c-and-cpp", "Learn C and C++ for free"]],
    intro: "What the computer does underneath your code: the stack and the heap, pointers, virtual memory, caches, processes and files. Each idea is shown as a small program you can step through. Start with Stack vs heap, then Pointers and memory, then Virtual memory." },
  "Concurrency": { slug: "concurrency", name: "concurrency", h1: "Concurrency, step by step", more: [["/topics/rust-and-go", "Learn Rust and Go for free"], ["/topics/linux", "Learn Linux for free"]],
    intro: "Bugs between threads are hard to catch because they depend on timing. Here the timing is fixed, so you can see exactly where two threads go wrong. Watch Race condition first, then the Mutex that fixes it, then Deadlock. Async code, the event loop and distributed agreement follow." },
  "Networking and the web": { slug: "networking-and-web", name: "networking and the web", h1: "Networking and the web, step by step", more: [["/topics/web-development", "Free web development courses"], ["/topics/cybersecurity", "Learn cybersecurity for free"]],
    intro: "Follow a request from the address bar to the server and back. These lessons cover DNS, TCP, TLS, HTTP, cookies, caching and how the browser draws the page. What happens when you type a URL is the best place to begin, because it touches most of the others." },
  "Databases": { slug: "databases", name: "databases and SQL", h1: "Databases and SQL, step by step", more: [["/topics/programming", "Free programming courses"], PY],
    intro: "See the rows a query looks at, which ones it keeps, and how an index lets it skip the rest. Start with SQL select and where, then SQL joins, then Indexes. Later lessons explain transactions, isolation levels, sharding and replication." },
  "Machine learning": { slug: "machine-learning", name: "machine learning", h1: "Machine learning, step by step", more: [["/topics/machine-learning", "Learn machine learning and AI for free"], PY],
    intro: "Small programs, small numbers, and every calculation visible. Gradient descent and Linear regression come first, then the Perceptron and Backpropagation. The Attention and Transformer lessons show the same kind of arithmetic that large language models use, at a size you can follow." },
  "Language features": { slug: "language-features", name: "Python, JavaScript, C++ and Rust features", h1: "Python, JavaScript, C++ and Rust features, step by step", more: [PY, ["/topics/javascript", "Learn JavaScript for free"], ["/topics/rust-and-go", "Learn Rust and Go for free"]],
    intro: "The parts of each language that confuse people most: decorators and generators in Python, closures and promises in JavaScript, move semantics in C++, ownership and borrowing in Rust. Pick the language you use and step through one feature at a time." },
  "Testing and tooling": { slug: "testing-and-tooling", name: "testing, Git and developer tools", h1: "Testing, Git and developer tools, step by step", more: [["/topics/linux", "Learn Linux for free"], ["/topics/web-development", "Free web development courses"]],
    intro: "The everyday skills around the code: tests, debugging, Git, Docker and continuous integration. Start with Unit tests: why does this one fail and Git: commits and branches, then see what really differs between a merge and a rebase." },
  "Compilers and parsing": { slug: "compilers-and-parsing", name: "compilers and parsing", h1: "Compilers and parsing, step by step", more: [["/topics/c-and-cpp", "Learn C and C++ for free"], CODE],
    intro: "How text becomes a running program. Read them in order: Lexer, Parser, Abstract syntax tree, then Interpreter. The last lessons put it together and build a JSON parser, a Markdown parser and a calculator." },
};
export const LAB_TOPIC_SLUGS = CONCEPT_CATS.map((c) => LAB_TOPICS[c].slug);
export const labTopicBySlug = (slug: string) => CONCEPT_CATS.find((c) => LAB_TOPICS[c].slug === slug);

const ALGO = new Set(["Arrays and strings", "Sorting and searching", "Linked lists, stacks and queues", "Trees", "Graphs", "Hashing and heaps", "Dynamic programming", "Recursion and backtracking", "Math and bits"]);
const LANG: Record<string, string> = { python: "Python", js: "JavaScript", ts: "TypeScript", cpp: "C++", rust: "Rust" };
const START_TITLE: Record<string, string> = {
  "linked-list": "How a linked list works: full Python code, step by step", "sorting": "How sorting works for beginners, step by step",
  "fit-a-line": "Fit a line to points with gradient descent in Python", "unit-tests": "Fix a failing unit test in Python, step by step",
};
// The page title people see in search results. It starts with the thing they searched for.
export function lessonTitle(l: { slug: string; title: string; cat: string; lang: string; n: number }) {
  if (START_TITLE[l.slug] && l.n === 0) return START_TITLE[l.slug];
  const m = l.title.match(/^(Python|JavaScript|TypeScript|C\+\+|Rust|Git|Docker|Kubernetes): (.+)$/);
  if (m) return `${m[1]} ${m[2]}, explained step by step`;
  return ALGO.has(l.cat) && !/python/i.test(l.title) ? `${l.title} in ${LANG[l.lang] ?? "Python"}, step by step` : `${l.title}, explained step by step`;
}

// Chooses what the terminal under a video should be, from the video's title.
// Topics we can run in the browser get a terminal; the rest get a card that points to a free real lab.

export type Mode = "bash" | "git" | "python" | "javascript" | "sql";
export type LabLink = { title: string; url: string; note: string };
export type Topic =
  | { kind: "terminal"; mode: Mode; label: string }
  | { kind: "lab"; label: string; message: string; links: LabLink[] };

const L = (title: string, url: string, note: string): LabLink => ({ title, url, note });

const LABS: { re: RegExp; label: string; message: string; links: LabLink[] }[] = [
  { re: /docker|kubernetes|k8s|devops|terraform|ansible|helm|container/, label: "Docker and DevOps",
    message: "Docker and Kubernetes need a real server. Practise them in a free lab.",
    links: [L("Play with Docker", "https://labs.play-with-docker.com/", "A free Docker host in your browser"), L("KillerCoda", "https://killercoda.com/", "Free Kubernetes and Linux scenarios")] },
  { re: /\baws\b|amazon web|azure|google cloud|\bgcp\b|cloud computing/, label: "Cloud",
    message: "Cloud videos need a real account. These labs give you a safe, free one.",
    links: [L("AWS Cloud Quest", "https://aws.amazon.com/training/digital/aws-cloud-quest/", "Learn AWS by playing"), L("Google Cloud Skills Boost", "https://www.cloudskillsboost.google/", "Hands-on labs in a temporary account")] },
  { re: /hacking|hacker|pentest|penetration|cyber|ctf|security|exploit|malware/, label: "Security",
    message: "Security practice needs real vulnerable machines. Use these free labs.",
    links: [L("OverTheWire", "https://overthewire.org/wargames/", "Wargames you play over SSH"), L("TryHackMe", "https://tryhackme.com/", "Guided rooms with a browser machine"), L("PortSwigger Academy", "https://portswigger.net/web-security", "The best free web security labs")] },
  { re: /arduino|esp32|raspberry|embedded|microcontroller|\biot\b/, label: "Embedded",
    message: "Hardware code runs on a board. Simulate one for free.",
    links: [L("Wokwi", "https://wokwi.com/", "Simulate Arduino and ESP32 in your browser")] },
  { re: /unity|unreal|godot|game dev|game development/, label: "Game development",
    message: "Game engines are too big to run here. Follow the official free tutorials.",
    links: [L("Godot getting started", "https://docs.godotengine.org/en/stable/getting_started/introduction/index.html", "Build your first 2D game"), L("Unity Learn", "https://learn.unity.com/", "Free pathways")] },
  { re: /flutter|dart|android|kotlin|swift|\bios\b|react native|mobile app/, label: "Mobile",
    message: "Mobile apps need an emulator. Start with the official free courses.",
    links: [L("DartPad", "https://dartpad.dev/", "Run Dart and Flutter in your browser"), L("Android Basics with Compose", "https://developer.android.com/courses/android-basics-compose/course", "Google's free course"), L("100 Days of SwiftUI", "https://www.hackingwithswift.com/100/swiftui", "A free daily iOS course")] },
  { re: /mongodb|redis|nosql/, label: "NoSQL",
    message: "These databases run as servers. Learn them in the official free sandboxes.",
    links: [L("MongoDB University", "https://learn.mongodb.com/", "Free courses with labs"), L("Redis University", "https://university.redis.io/", "Free courses with a sandbox")] },
  { re: /c\+\+|\bcpp\b|\brust\b|golang|\bgo\b (?:programming|tutorial|course|language)|\bjava\b(?!script)|\bc#|\.net|kotlin|\bphp\b|\bruby\b|\bc programming\b/, label: "Compiled languages",
    message: "This language needs a compiler. Try your code in a free online one.",
    links: [L("Compiler Explorer", "https://godbolt.org/", "C, C++, Rust, Go and more, with assembly"), L("Rust Playground", "https://play.rust-lang.org/", "Run Rust in your browser"), L("Go Playground", "https://go.dev/play/", "Run Go in your browser"), L("OneCompiler", "https://onecompiler.com/", "Java, C#, PHP, Ruby and more")] },
  { re: /machine learning|deep learning|pytorch|tensorflow|neural network|\bllm\b|data science|pandas|numpy|scikit/, label: "Machine learning",
    message: "Machine learning is best on a free GPU notebook.",
    links: [L("Google Colab", "https://colab.research.google.com/", "A free notebook with a GPU"), L("Kaggle Learn", "https://www.kaggle.com/learn", "Short courses with notebooks")] },
];

export function topicOf(title: string): Topic | null {
  const t = ` ${title.toLowerCase()} `;
  if (/\bgit\b|github|gitlab/.test(t)) return { kind: "terminal", mode: "git", label: "Git" };
  for (const l of LABS) if (l.re.test(t) && !/\bpython\b/.test(t)) return { kind: "lab", label: l.label, message: l.message, links: l.links };
  if (/\bpython\b|\bpy\b|django|flask|fastapi/.test(t)) return { kind: "terminal", mode: "python", label: "Python" };
  if (/\bsql\b|sqlite|postgres|mysql|database|queries/.test(t)) return { kind: "terminal", mode: "sql", label: "SQL" };
  if (/javascript|typescript|node\.?js|\bjs\b|\bes6\b|react|vue|angular|next\.?js/.test(t)) return { kind: "terminal", mode: "javascript", label: "JavaScript" };
  if (/linux|bash|shell|terminal|command line|ubuntu|unix|cli\b|powershell|sysadmin/.test(t)) return { kind: "terminal", mode: "bash", label: "Linux" };
  return null;
}

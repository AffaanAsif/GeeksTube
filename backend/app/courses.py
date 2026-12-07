"""Free university courses: lecture videos from the providers' own YouTube channels, playable here without enrolling.

Only material the providers publish openly is listed. Platforms that gate videos behind an account
(Coursera, edX paid tracks) cannot be embedded, so they appear only as outbound links.
"""

from . import catalog, relevance
from .models import Segment, VideoResult

def _p(slug, name, cat, blurb, match, site="", platform=""):
    return {"slug": slug, "name": name, "category": cat, "blurb": blurb, "match": match, "site": site, "platform": platform}


CATEGORIES = ["Universities", "Big Tech", "Tech education", "Cloud and DevOps", "AI and data", "Security", "Math and science", "Business and finance", "Design and creative", "Engineering", "Health and medicine", "Humanities", "Languages", "Careers and skills", "Trades and hands-on", "Media and creators", "More tech", "Open archives"]

PROVIDERS = [
    _p("mit", "MIT OpenCourseWare", "Universities", "Full lecture series from MIT classes, free for everyone.", ["mit opencourseware", "mit ocw", "mit csail", "mit 6."], "https://ocw.mit.edu"),
    _p("harvard", "Harvard CS50", "Universities", "Harvard's intro to computer science and its follow-up courses.", ["cs50", "harvard"], "https://cs50.harvard.edu"),
    _p("stanford", "Stanford", "Universities", "Stanford lectures in AI, systems and algorithms.", ["stanford"], "https://online.stanford.edu"),
    _p("berkeley", "UC Berkeley", "Universities", "Berkeley classes on data, AI and computer science.", ["berkeley"], "https://engineering.berkeley.edu"),
    _p("yale", "Yale Courses", "Universities", "Open Yale lectures across many subjects.", ["yale"], "https://oyc.yale.edu"),
    _p("caltech", "Caltech", "Universities", "Caltech lectures in computing, physics and engineering.", ["caltech"]),
    _p("princeton", "Princeton", "Universities", "Princeton lectures and tutorials.", ["princeton"]),
    _p("oxford", "Oxford and Cambridge", "Universities", "Lectures from the two oldest English universities.", ["oxford", "cambridge"]),
    _p("nptel", "NPTEL (IIT lectures)", "Universities", "Engineering and computer science courses from the IITs.", ["nptel", "iit "], "https://nptel.ac.in"),
    _p("google", "Google Developers", "Big Tech", "Android, web, cloud and machine learning from Google.", ["google for developers", "google developers", "google cloud", "google chrome"]),
    _p("microsoft", "Microsoft Developer", "Big Tech", ".NET, Azure, VS Code and AI from Microsoft.", ["microsoft developer", "microsoft azure", "visual studio code"]),
    _p("aws", "Amazon Web Services", "Big Tech", "AWS services explained by AWS.", ["amazon web services", "aws events", "aws "]),
    _p("nvidia", "NVIDIA Developer", "Big Tech", "GPUs, CUDA and deep learning.", ["nvidia"]),
    _p("ibm", "IBM Technology", "Big Tech", "Short, clear explainers on cloud, AI and security.", ["ibm technology", "ibm"]),
    _p("freecodecamp", "freeCodeCamp", "Tech education", "Multi-hour full courses on programming and web development.", ["freecodecamp"], "https://www.freecodecamp.org"),
    _p("web", "Web development", "Tech education", "Traversy Media, Web Dev Simplified, Academind, Kevin Powell and more.", ["traversy", "web dev simplified", "academind", "kevin powell", "codevolution", "fireship"]),
    _p("coding", "Programming channels", "Tech education", "Corey Schafer, Tech With Tim, Programming with Mosh, Telusko, CodeWithHarry.", ["corey schafer", "tech with tim", "programming with mosh", "telusko", "codewithharry", "apna college", "bro code", "amigoscode", "derek banas", "the cherno"]),
    _p("dsa", "Algorithms and interviews", "Tech education", "NeetCode, take U forward, Abdul Bari, CS Dojo.", ["neetcode", "takeuforward", "take u forward", "abdul bari", "cs dojo"]),
    _p("simplilearn", "Simplilearn and Great Learning", "Tech education", "Long, structured full courses.", ["simplilearn", "great learning", "edureka"]),
    _p("devops", "DevOps and cloud", "Cloud and DevOps", "Docker, Kubernetes, CNCF, HashiCorp, KodeKloud, TechWorld with Nana.", ["techworld with nana", "kodekloud", "cncf", "hashicorp", "docker", "linux foundation", "red hat"]),
    _p("systems", "Systems and architecture", "Cloud and DevOps", "ByteByteGo, Hussein Nasser, Gary Explains, Low Level Learning.", ["bytebytego", "hussein nasser", "garyexplains", "gary explains", "low level"]),
    _p("databases", "Databases", "Cloud and DevOps", "SQL, Postgres and MongoDB courses and talks.", ["mongodb", "postgres", "sql"]),
    _p("ai", "AI and machine learning", "AI and data", "Karpathy, DeepLearning.AI, StatQuest, CampusX, Krish Naik.", ["karpathy", "deeplearning", "statquest", "campusx", "krish naik", "sentdex"]),
    _p("threeblue", "3Blue1Brown and explainers", "AI and data", "Visual intuition for maths, ML and computing.", ["3blue1brown", "computerphile"]),
    _p("security", "Cybersecurity", "Security", "NetworkChuck, John Hammond, IppSec, LiveOverflow, HackerSploit.", ["networkchuck", "john hammond", "ippsec", "liveoverflow", "hackersploit"]),
    _p("conf", "Security conferences", "Security", "DEF CON and Black Hat talks.", ["def con", "black hat"]),
    _p("khan", "Khan Academy", "Math and science", "Maths, science and computing from the basics.", ["khan academy"], "https://www.khanacademy.org"),
    _p("math", "Maths", "Math and science", "Numberphile, Professor Leonard, Eigenchris and more.", ["numberphile", "professor leonard", "eigenchris", "patrickjmt"]),
        _p("accounting", "Accounting", "Business and finance", "Bookkeeping, financial and managerial accounting, step by step.", ["accounting stuff", "farhat lectures"]),
    _p("investing", "Investing and markets", "Business and finance", "Valuation, markets and how to read a company.", ["aswath damodaran", "patrick boyle"]),
    _p("economics", "Economics", "Business and finance", "Micro, macro and how economies really work.", ["marginal revolution", "economics explained"]),
    _p("marketing", "Digital marketing", "Business and finance", "Content, email and growth marketing.", ["hubspot", "neil patel"]),
    _p("seo", "SEO", "Business and finance", "Search ranking, keywords and link building.", ["ahrefs"]),
    _p("startups", "Startups", "Business and finance", "How to build, launch and fund a company.", ["y combinator", "starter story"]),
    _p("leadership", "Leadership and management", "Business and finance", "Managing teams and thinking like a leader.", ["simon sinek", "harvard business"]),
    _p("excel", "Excel and spreadsheets", "Business and finance", "Formulas, pivot tables and dashboards.", ["leila gharani", "excelisfun"]),
    _p("analytics", "Business analytics", "Business and finance", "SQL, dashboards and analyst careers.", ["alex the analyst", "guy in a cube"]),
    _p("personalfinance", "Personal finance", "Business and finance", "Budgeting, saving and investing basics.", ["graham stephan", "andrei jikh"]),
    _p("crypto", "Blockchain and crypto", "Business and finance", "How blockchains and smart contracts work.", ["dapp university", "finematics"]),
    _p("productmgmt", "Product management", "Business and finance", "Roadmaps, discovery and shipping products.", ["lenny"]),
    _p("sales", "Sales and offers", "Business and finance", "Selling, pricing and building offers.", ["alex hormozi"]),
    _p("ecommerce", "E-commerce", "Business and finance", "Online stores and running a shop.", ["shopify"]),
    _p("uiux", "UI and UX design", "Design and creative", "Interface design, prototyping and usability.", ["figma", "designcourse"]),
    _p("graphicdesign", "Graphic design", "Design and creative", "Layout, branding and Photoshop skills.", ["futur", "piximperfect"]),
    _p("videoediting", "Video editing", "Design and creative", "Premiere Pro, After Effects and cutting well.", ["justin odisho", "adobe"]),
    _p("blender", "3D and Blender", "Design and creative", "Modeling, texturing and animation in Blender.", ["blender guru", "cg cookie"]),
    _p("gamedev", "Game development", "Design and creative", "Unity, Godot and game design.", ["brackeys", "gdquest", "sebastian lague", "unity"]),
    _p("photography", "Photography", "Design and creative", "Camera basics, light and editing.", ["peter mckinnon", "mango street"]),
    _p("musicproduction", "Music production", "Design and creative", "Making and mixing music on a computer.", ["andrew huang", "point blank"]),
    _p("musictheory", "Music theory", "Design and creative", "Harmony, rhythm and how music works.", ["adam neely", "rick beato"]),
    _p("guitar", "Guitar", "Design and creative", "Free lessons from beginner to advanced.", ["justinguitar"]),
    _p("piano", "Piano", "Design and creative", "Piano lessons and playing by ear.", ["pianote"]),
    _p("drawing", "Drawing and art", "Design and creative", "Drawing fundamentals and digital painting.", ["proko", "drawabox"]),
    _p("filmmaking", "Filmmaking", "Design and creative", "Directing, shooting and storytelling.", ["film riot", "every frame a painting", "studiobinder"]),
    _p("architecture", "Architecture and building", "Design and creative", "Buildings, design and how big projects get built.", ["the b1m"]),
    _p("mechanical", "Mechanical engineering", "Engineering", "Machines, materials and how things work.", ["learn engineering", "real engineering", "engineering explained"]),
    _p("electronics", "Electronics", "Engineering", "Circuits, components and building projects.", ["great scott", "electroboom", "all about electronics", "eevblog"]),
    _p("embedded", "Arduino and embedded", "Engineering", "Microcontrollers and hardware projects.", ["dronebot", "ben eater"]),
    _p("robotics", "Robotics", "Engineering", "Building and programming robots.", ["articulated robotics"]),
    _p("civil", "Civil and structural", "Engineering", "Bridges, dams and big infrastructure.", ["practical engineering"]),
    _p("aerospace", "Aerospace and space", "Engineering", "Rockets, flight and space missions.", ["everyday astronaut", "scott manley", "nasa"]),
    _p("automotive", "Automotive", "Engineering", "Car repair and how engines work.", ["chrisfix", "scotty kilmer", "ericthecarguy"]),
    _p("printing3d", "3D printing", "Engineering", "Printers, materials and printing well.", ["teaching tech", "cnc kitchen"]),
    _p("cad", "CAD and design software", "Engineering", "SolidWorks, Fusion and drafting.", ["solidworks", "autodesk"]),
    _p("hvac", "HVAC and building systems", "Engineering", "Heating, cooling and air systems.", ["engineering mindset", "hvac school"]),
    _p("energy", "Energy and renewables", "Engineering", "Solar, batteries and the energy transition.", ["undecided"]),
    _p("automation", "Industrial automation", "Engineering", "PLCs, drives and factory control.", ["realpars"]),
    _p("semiconductors", "Chips and semiconductors", "Engineering", "How chips are designed and made.", ["asianometry"]),
    _p("networking", "Networking", "Engineering", "Cisco, routing and switching for beginners.", ["cbt nuggets", "jeremy's it lab"]),
    _p("sysadmin", "Linux and sysadmin", "Engineering", "Linux administration and the command line.", ["learn linux tv", "distrotube"]),
    _p("itsupport", "IT support and CompTIA", "Engineering", "A+, Network+ and Security+ exam prep.", ["professor messer", "powercert", "certbros"]),
    _p("anatomy", "Anatomy", "Health and medicine", "The human body, clearly drawn.", ["kenhub", "ninja nerd"]),
    _p("medicine", "Medicine", "Health and medicine", "Clinical medicine and medical school topics.", ["osmosis", "armando hasudungan", "medcram"]),
    _p("nursing", "Nursing", "Health and medicine", "Nursing school lessons and exam prep.", ["registered nurse", "simple nursing"]),
    _p("wellness", "Health and wellness", "Health and medicine", "Evidence-based health advice from doctors.", ["doctor mike", "kati morton"]),
    _p("nutrition", "Nutrition", "Health and medicine", "What the research says about food.", ["nutritionfacts", "thomas delauer"]),
    _p("fitness", "Fitness", "Health and medicine", "Strength training, mobility and yoga.", ["jeff nippard", "athlean-x", "yoga with adriene"]),
    _p("biology", "Biology", "Health and medicine", "Cells, genetics and life science.", ["amoeba sisters", "khan academy medicine"]),
    _p("publichealth", "Public health", "Health and medicine", "Global health, disease and prevention.", ["world health organization"]),
    _p("physics", "Physics", "Math and science", "From classical mechanics to space-time.", ["pbs space time", "sixty symbols", "fermilab", "physics girl"]),
    _p("chemistry", "Chemistry", "Math and science", "Reactions, organic chemistry and lab work.", ["nilered", "organic chemistry tutor"]),
    _p("astronomy", "Astronomy", "Math and science", "Planets, stars and the universe.", ["universe today"]),
    _p("statistics", "Statistics", "Math and science", "Probability, tests and regression.", ["zedstatistics", "jbstatistics", "statquest"]),
    _p("calculus", "Calculus and algebra", "Math and science", "Calculus, algebra and linear algebra.", ["bri the math guy", "blackpenredpen", "trefor bazett"]),
    _p("discrete", "Discrete maths and proofs", "Math and science", "Logic, graphs and proof writing.", ["trevtutor"]),
    _p("sciencechannels", "Science explainers (more)", "Math and science", "Big ideas in science, animated.", ["kurzgesagt", "scishow"]),
    _p("datascience", "Data science", "Math and science", "Projects, pandas and the data career path.", ["ken jee", "data professor"]),
    _p("history", "History", "Humanities", "Wars, empires and how the world got here.", ["oversimplified", "historia civilis"]),
    _p("philosophy", "Philosophy", "Humanities", "Big questions and the thinkers behind them.", ["philosophy tube", "school of life"]),
    _p("geography", "Geography", "Humanities", "Countries, maps and how places work.", ["geography now", "wendover"]),
    _p("religion", "Religion and culture", "Humanities", "World religions and how they shaped history.", ["religion for breakfast"]),
    _p("linguistics", "Linguistics", "Humanities", "How languages work and change.", ["langfocus"]),
    _p("arthistory", "Art history", "Humanities", "Artists, movements and museum tours.", ["smarthistory", "art assignment"]),
    _p("law", "Law", "Humanities", "Legal cases and how the law works.", ["legal eagle"]),
    _p("talks", "Talks and ideas", "Humanities", "Short talks from people with ideas worth sharing.", ["ted-ed", "tedx talks"]),
    _p("english", "English", "Languages", "Grammar, vocabulary and speaking.", ["english with lucy", "engvid", "bbc learning english", "rachel's english"]),
    _p("ielts", "IELTS and exam prep", "Languages", "IELTS tips, practice and band 7+ strategies.", ["ielts liz", "e2 ielts", "ielts advantage"]),
    _p("spanish", "Spanish", "Languages", "Spanish from first words to fluency.", ["spanishpod101", "spanishdict"]),
    _p("french", "French", "Languages", "French lessons for every level.", ["frenchpod101", "french with alexa"]),
    _p("german", "German", "Languages", "German grammar and speaking practice.", ["anja"]),
    _p("arabic", "Arabic", "Languages", "Modern Standard Arabic and dialects.", ["arabicpod101"]),
    _p("japanese", "Japanese", "Languages", "Japanese for beginners and beyond.", ["japanesepod101", "japanese ammo"]),
    _p("chinese", "Chinese", "Languages", "Mandarin lessons and listening practice.", ["chineseclass101"]),
    _p("korean", "Korean", "Languages", "Korean from the alphabet upward.", ["talk to me in korean", "koreanclass101"]),
    _p("urduhindi", "Urdu and Hindi", "Languages", "Urdu and Hindi lessons.", ["urdupod101", "hindipod101"]),
    _p("italianportuguese", "Italian and Portuguese", "Languages", "Two more languages to start today.", ["italianpod101", "portuguesepod101"]),
    _p("productivity", "Productivity", "Careers and skills", "Work smarter, plan better, avoid burnout.", ["jeff su", "matt d'avella"]),
    _p("studyskills", "Study skills", "Careers and skills", "How to learn faster and study well.", ["thomas frank", "ali abdaal"]),
    _p("career", "Careers and job search", "Careers and skills", "CVs, interviews and getting hired.", ["careervidz"]),
    _p("welding", "Welding", "Trades and hands-on", "Techniques for MIG, TIG and stick.", ["welding tips and tricks", "weld.com"]),
    _p("electrician", "Electrician", "Trades and hands-on", "Wiring, code and electrical work.", ["electrician u"]),
    _p("plumbing", "Plumbing", "Trades and hands-on", "Pipes, fixtures and plumbing repair.", ["roger wakefield"]),
    _p("woodworking", "Woodworking", "Trades and hands-on", "Furniture, joinery and shop skills.", ["steve ramsey", "matthias wandel"]),
    _p("machining", "Machining and CNC", "Trades and hands-on", "Lathes, mills and CNC work.", ["abom79", "nyc cnc", "titans of cnc"]),
    _p("homerepair", "Home repair and construction", "Trades and hands-on", "Fix, renovate and build your home.", ["this old house", "home renovision"]),
    _p("gardening", "Gardening and farming", "Trades and hands-on", "Growing food and plants.", ["epic gardening"]),
    _p("cooking", "Cooking", "Trades and hands-on", "Technique, recipes and kitchen science.", ["bon app", "babish", "pro home cooks", "adam ragusea", "kenji"]),
    _p("aviation", "Aviation", "Trades and hands-on", "Pilot training and how planes fly.", ["pilot institute", "captain joe"]),
    _p("drones", "Drones", "Trades and hands-on", "Building and flying drones.", ["joshua bardwell"]),
    _p("climate", "Climate and environment", "Trades and hands-on", "Climate science and what we can do.", ["climate adam", "our changing climate"]),
    _p("creators", "YouTube and creators", "Media and creators", "Growing a channel and making better videos.", ["vidiq", "think media"]),
    _p("socialmedia", "Social media", "Media and creators", "Content and growth on social platforms.", ["garyvee"]),
    _p("mobile", "Mobile app development", "More tech", "Flutter, Android and iOS apps.", ["flutter", "android developers", "coding with mitch", "swiftful thinking", "sean allen"]),
    _p("dataeng", "Data engineering", "More tech", "Pipelines, warehouses and big data.", ["seattle data guy", "datatalksclub", "databricks"]),
    _p("testing", "Software testing and QA", "More tech", "Test automation, Selenium and Playwright.", ["test automation university", "rahul shetty"]),
    _p("lowcode", "Low-code and Mendix", "More tech", "Build apps with Mendix and OutSystems.", ["mendix", "outsystems"]),
    _p("powerbi", "Power BI and Tableau", "More tech", "Dashboards and reporting tools.", ["tableau", "pragmatic works", "reza dorrani"]),
    _p("salesforce", "Salesforce", "More tech", "Admin, development and certification.", ["salesforce"]),
    _p("rust", "Rust and systems languages", "More tech", "Rust, ownership and low-level code.", ["let's get rusty", "jon gjengset"]),
    _p("quantum", "Quantum computing", "More tech", "Qubits, circuits and Qiskit.", ["qiskit"]),
    _p("forensics", "Digital forensics", "More tech", "Investigating devices and incidents.", ["13cubed"]),
    _p("wordpress", "WordPress and no-code", "More tech", "Websites without writing much code.", ["wpcrafter"]),
    _p("github", "Git and GitHub", "More tech", "Version control and open-source workflow.", ["github"]),
    _p("javascript", "JavaScript and TypeScript", "More tech", "Modern JavaScript, TypeScript and React.", ["javascript mastery", "jack herrington", "matt pocock"]),
    _p("science", "Science explainers", "Math and science", "Veritasium, Crash Course, minutephysics.", ["veritasium", "crash course", "crashcourse", "minutephysics", "neso academy"]),
    _p("archive", "Internet Archive lectures", "Open archives", "Public-domain and openly licensed lectures from the Internet Archive.", [], "https://archive.org", platform="archive"),
    _p("peertube", "PeerTube educators", "Open archives", "Independent educators on open video servers.", [], platform="peertube"),
]

# Outbound only: these sites do not allow their videos to be played elsewhere.
LINKS = [
    {"name": "Coursera (audit for free)", "url": "https://www.coursera.org/courses?query=free", "note": "Needs a free account, cannot be played here"},
    {"name": "edX (audit tracks)", "url": "https://www.edx.org/search?tab=course", "note": "Needs a free account, cannot be played here"},
    {"name": "MIT OpenCourseWare", "url": "https://ocw.mit.edu/search/", "note": "Notes, assignments and exams that go with the lectures"},
]

_BY_SLUG = {p["slug"]: p for p in PROVIDERS}


def provider(slug: str) -> dict | None:
    return _BY_SLUG.get(slug)


def _where(p: dict) -> tuple[str, list[str]]:
    if p["platform"]:
        return "platform = ?", [p["platform"]]
    return "(" + " OR ".join("lower(channel) LIKE ?" for _ in p["match"]) + ")", [f"%{m}%" for m in p["match"]]


import time as _time

_TTL = 900  # seconds; the catalog only changes when a new pack or ingest lands
_cache: dict = {}


def _cached(key, build):
    stamp = (catalog.conn_id(), catalog.count())  # a different database or a changed catalog drops the cache
    hit = _cache.get(key)
    if hit and hit[2] == stamp and _time.time() - hit[0] < _TTL:
        return hit[1]
    val = build()
    _cache[key] = (_time.time(), val, stamp)
    return val


def counts() -> dict[str, int]:
    """Videos of 10 minutes or more per provider. One grouped query over the table, then the provider names are
    matched in Python: 137 separate LIKE searches over every video were what made the first page slow."""
    def build():
        with catalog.conn() as c:
            groups = [(ch or "", pl or "", n) for ch, pl, n in c.execute(
                "SELECT lower(channel), platform, COUNT(*) FROM videos WHERE duration >= 600 GROUP BY lower(channel), platform")]
        out = {}
        for p in PROVIDERS:
            if p["platform"]:
                out[p["slug"]] = sum(n for _, pl, n in groups if pl == p["platform"])
            else:
                words = [m.lower() for m in p["match"]]
                out[p["slug"]] = sum(n for ch, _, n in groups if any(w in ch for w in words))
        return out
    return _cached("counts", build)


def listing(slug: str, q: str = "", limit: int = 60) -> list[VideoResult]:
    if not q.strip():  # the plain shelf never changes between catalog updates, so keep it
        return _cached(("listing", slug, limit), lambda: _listing(slug, q, limit))
    return _listing(slug, q, limit)


def _listing(slug: str, q: str = "", limit: int = 60) -> list[VideoResult]:
    p = _BY_SLUG[slug]
    w, args = _where(p)
    with catalog.conn() as c:
        rows = [dict(r) for r in c.execute(
            f"SELECT * FROM videos WHERE {w} AND duration >= 600 ORDER BY course DESC, duration DESC LIMIT {800 if q.strip() else max(limit * 10, 120)}", args)]
    toks = relevance.core_tokens(q) if q.strip() else []
    out = []
    for d in rows:
        if toks and not relevance.is_relevant(toks, f"{d['title']} {d['channel']} {d['topics']}"):
            continue
        if p["platform"] and not relevance.is_english(d["title"]):  # open platforms are mixed-language: keep the shelf readable
            continue
        out.append(VideoResult(
            video_id=d["video_id"], title=d["title"], channel=d["channel"], duration=d["duration"],
            thumbnail=d["thumbnail"], published=d["published"], segment=Segment(start=0, end=0, from_transcript=False),
            level=relevance.classify_level(d["title"], d["channel"], d["duration"]), course=bool(d["course"]), free_course=True,
        ))
        if len(out) >= limit:
            break
    return out




def rows(per_row: int = 12, category: str = "", offset: int = 0, limit: int = 0) -> list[dict]:
    """Shelves, one per provider that has videos, like a streaming home screen.
    Only the requested slice is built (each shelf is cached), so a page of 8 shelves stays quick
    however many providers there are. limit=0 means every shelf."""
    n = counts()
    live = [p for p in PROVIDERS if n[p["slug"]] > 0 and (not category or category == "All" or p["category"] == category)]
    part = live[offset:offset + limit] if limit else live[offset:]
    return [{"slug": p["slug"], "name": p["name"], "category": p["category"], "blurb": p["blurb"], "site": p["site"],
             "count": n[p["slug"]], "videos": listing(p["slug"], "", per_row)} for p in part]


def shelf_total(category: str = "") -> int:
    n = counts()
    return sum(1 for p in PROVIDERS if n[p["slug"]] > 0 and (not category or category == "All" or p["category"] == category))


def search_all(q: str, limit: int = 48) -> list[VideoResult]:
    """Lectures and courses on a topic from anywhere in the catalog (long videos only)."""
    res = []
    for d in catalog.search(q, limit=200):
        if d["duration"] and d["duration"] < 900 and not d["course"]:
            continue
        res.append(d)
    from .pipeline import _from_catalog
    return _from_catalog(res[:limit])

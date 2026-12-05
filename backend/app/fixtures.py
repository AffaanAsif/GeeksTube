"""Sample data so the whole site works before any API keys are added (DEMO mode).

Everything here is invented. The video ids start with "demo-" and the site shows a notice
instead of a player for them.
"""

from .models import Evidence, Segment, VideoResult
from .search_index import BM25

SEED_QUERIES = [
    "permission denied with sudo -u other user",
    "docker container exits immediately",
    "git rebase keeps conflicting on the same file",
    "ssh key rejected permission denied publickey",
    "cron job never runs",
    "port already in use address already in use",
    "python venv pip install externally-managed-environment",
    "bash script works manually but not in cron",
]


def _ev(src: str, community: str, votes: int, snippet: str) -> Evidence:
    return Evidence(source=src, community=community, votes=votes, snippet=snippet, url="https://example.com/demo-thread")


def _v(**kw) -> VideoResult:
    kw.setdefault("duration", 600)
    kw.setdefault("thumbnail", "")
    return VideoResult(**kw)


DEMO_VIDEOS: list[tuple[VideoResult, str]] = [
    (
        _v(
            video_id="demo-dir-exec",
            title="Why directory execute permission blocks your file",
            channel="Sample Channel A",
            duration=1260,
            segment=Segment(start=200, end=485, from_transcript=True),
            threads=8, upvotes=312, worked=41, sources={"reddit": 5, "stackexchange": 3},
            level="Beginner", verdict="solves",
            outcomes=["Explain why a readable file can still be denied", "Check every directory in a path with namei -l"],
            bridge="The earlier part of this lecture covers rwx bits on files. You can skip it.",
            evidence=[
                _ev("reddit", "r/linuxquestions", 126, "Said this segment fixed a permission denied on a file they could list."),
                _ev("stackexchange", "Unix and Linux", 88, "Answer points to this segment and says the parent directory mode is the usual cause."),
                _ev("reddit", "r/bash", 54, "Watch from 3:20 and it clicks."),
            ],
        ),
        "permission denied sudo user file directory execute chmod ls namei access linux",
    ),
    (
        _v(
            video_id="demo-real-eff",
            title="Real vs effective user IDs, explained with sudo",
            channel="Sample University OCW",
            duration=3900,
            segment=Segment(start=760, end=1015, from_transcript=True),
            threads=4, upvotes=167, worked=19, sources={"reddit": 3, "hackernews": 1},
            level="Intermediate", verdict="partial",
            outcomes=["Tell which user the kernel checks against", "Predict what changes after sudo or setuid"],
            bridge="Assumes you know what a process is. That is covered earlier in the same lecture.",
            evidence=[
                _ev("reddit", "r/linux4noobs", 71, "Recommended for anyone confused about why sudo -u behaves differently."),
                _ev("hackernews", "Hacker News", 44, "Called the clearest short explanation of the two user IDs."),
            ],
        ),
        "sudo user uid euid setuid permission denied process kernel linux",
    ),
    (
        _v(
            video_id="demo-namei",
            title="Debugging path permissions with namei and ls",
            channel="Sample Channel B",
            duration=520,
            segment=Segment(start=70, end=330, from_transcript=True),
            threads=4, upvotes=140, worked=22, sources={"stackexchange": 4},
            level="Beginner", verdict="solves",
            outcomes=["Walk a path and see where access stops", "Read the mode column of each directory"],
            bridge="No earlier context needed. The video starts from a failing command.",
            evidence=[
                _ev("stackexchange", "Server Fault", 97, "Accepted answer uses this video to show how to find the blocking directory."),
                _ev("stackexchange", "Unix and Linux", 43, "Points to the namei section as the quickest check."),
            ],
        ),
        "permission denied path namei ls directory debug linux file access",
    ),
    (
        _v(
            video_id="demo-docker-exit",
            title="Why your Docker container exits immediately",
            channel="Sample Channel C",
            duration=910,
            segment=Segment(start=130, end=470, from_transcript=True),
            threads=9, upvotes=402, worked=64, sources={"reddit": 6, "stackexchange": 3},
            level="Beginner", verdict="solves",
            outcomes=["Find out why a container stops right after start", "Keep a container running with a foreground process"],
            bridge="You should know how to run docker run. Nothing else is needed.",
            evidence=[
                _ev("reddit", "r/docker", 188, "Said the foreground process explanation fixed their exit code 0 problem."),
                _ev("stackexchange", "Stack Overflow", 120, "Accepted answer links the segment about PID 1."),
            ],
        ),
        "docker container exits immediately exit code run foreground process pid",
    ),
    (
        _v(
            video_id="demo-git-rebase",
            title="Git rebase conflicts, step by step",
            channel="Sample Channel D",
            duration=1100,
            segment=Segment(start=310, end=640, from_transcript=True),
            threads=6, upvotes=233, worked=37, sources={"reddit": 4, "stackexchange": 2},
            level="Intermediate", verdict="solves",
            outcomes=["Resolve a repeating rebase conflict", "Use rerere to stop solving the same conflict twice"],
            bridge="Assumes you know basic git commit and branch commands.",
            evidence=[
                _ev("reddit", "r/git", 96, "Recommended the rerere part for conflicts that come back on every commit."),
                _ev("stackexchange", "Stack Overflow", 77, "Answer links the segment and summarises the steps."),
            ],
        ),
        "git rebase conflict conflicting same file merge rerere resolve",
    ),
    (
        _v(
            video_id="demo-ssh-key",
            title="SSH key rejected: the permissions you forgot",
            channel="Sample Channel E",
            duration=480,
            segment=Segment(start=45, end=300, from_transcript=True),
            threads=5, upvotes=151, worked=29, sources={"reddit": 3, "stackexchange": 2},
            level="Beginner", verdict="solves",
            outcomes=["Fix permission modes on .ssh and key files", "Read the verbose ssh -v output"],
            bridge="No earlier context needed.",
            evidence=[
                _ev("reddit", "r/sysadmin", 65, "Said chmod 600 on the key and 700 on .ssh fixed publickey errors."),
                _ev("stackexchange", "Ask Ubuntu", 52, "Accepted answer links this segment."),
            ],
        ),
        "ssh key rejected permission denied publickey chmod authorized_keys",
    ),
    (
        _v(
            video_id="demo-cron",
            title="Why your cron job never runs, and how to find out",
            channel="Sample Channel F",
            duration=745,
            segment=Segment(start=90, end=425, from_transcript=True),
            threads=5, upvotes=129, worked=51, sources={"reddit": 3, "stackexchange": 2},
            level="Beginner", verdict="solves",
            outcomes=["Check cron logs to see why a job failed", "Fix the PATH problem inside cron"],
            bridge="No earlier context needed.",
            evidence=[
                _ev("reddit", "r/linuxadmin", 61, "Said the PATH section explained why the script worked by hand only."),
                _ev("stackexchange", "Unix and Linux", 48, "Answer links the log-checking segment."),
            ],
        ),
        "cron job never runs script works manually path bash environment",
    ),
    (
        _v(
            video_id="demo-port",
            title="Fix \"address already in use\" in 5 minutes",
            channel="Sample Channel G",
            duration=340,
            segment=Segment(start=30, end=300, from_transcript=True),
            threads=4, upvotes=118, worked=33, sources={"reddit": 2, "stackexchange": 2},
            level="Beginner", verdict="solves",
            outcomes=["Find which process holds a port", "Stop it safely and restart your server"],
            bridge="No earlier context needed.",
            evidence=[
                _ev("reddit", "r/learnprogramming", 55, "Recommended lsof and kill steps."),
                _ev("stackexchange", "Stack Overflow", 40, "Accepted answer links the lsof segment."),
            ],
        ),
        "port already in use address bind lsof kill server error",
    ),
]


def search_demo(query: str, limit: int = 8) -> list[VideoResult]:
    docs = [kw for _, kw in DEMO_VIDEOS]
    scores = BM25(docs).scores(query)
    scores = [sc + 0.4 * (v.threads ** 0.5) * (1 if sc > 0 else 0) for (v, _), sc in zip(DEMO_VIDEOS, scores)]
    ranked = sorted(zip(DEMO_VIDEOS, scores), key=lambda x: (x[1], x[0][0].threads), reverse=True)
    out = []
    for (v, _), sc in ranked[:limit]:
        if sc <= 0:  # no keyword in common: not a match
            continue
        item = v.model_copy(deep=True)
        item.score = round(sc, 3)
        out.append(item)
    return out


def demo_gaps(query: str) -> list[str]:
    q = query.lower()
    if "sudo" in q or "permission" in q:
        return ["Directory execute permission", "Real vs effective user"]
    if "docker" in q:
        return ["Container main process", "Exit codes"]
    if "git" in q:
        return ["Rebase vs merge", "Conflict resolution"]
    return ["Core concept behind the error"]

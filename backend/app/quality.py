"""One number for "how good is this video", used to pick the best ones for the catalog and the home feed.

It only uses facts that do not need a person to judge: views (log scale, so a 10M-view video does not
drown a 200k-view gem), the like ratio, whether it is a full course, and a small penalty for very short
clips that rarely teach a whole topic. Videos from platforms that report no views get a middle score.
"""

import math

NO_VIEWS = 3.0  # PeerTube / Internet Archive: no view count, so they sit in the middle
LIKE_CAP = 0.06  # a like ratio of 6 % or more is as good as it gets


def score(views: int, likes: int, duration: int, course: bool, free_course: bool) -> float:
    views, likes = max(int(views or 0), 0), max(int(likes or 0), 0)
    base = math.log10(views + 1) if views else NO_VIEWS
    like = min(likes / views, LIKE_CAP) / LIKE_CAP * 1.5 if views and likes else 0.0
    bonus = (0.8 if course else 0.0) + (0.5 if free_course else 0.0)
    short = -0.4 if 0 < duration < 480 else 0.0
    return round(base + like + bonus + short, 3)

"""Channels known for free, high-quality teaching. They get a small ranking boost and a badge.

The list is deliberately short and easy to extend: add a lowercase fragment of the channel name.
"""

FREE_EDU = (
    "freecodecamp", "mit opencourseware", "mit csail", "cs50", "harvard", "stanford", "khan academy",
    "3blue1brown", "computerphile", "numberphile", "crashcourse", "the organic chemistry tutor",
    "statquest", "andrej karpathy", "sentdex", "corey schafer", "traversy media", "the net ninja",
    "programming with mosh", "the cherno", "abdul bari", "neso academy", "gate smashers",
    "networkchuck", "john hammond", "ippsec", "liveoverflow", "tech with tim", "fireship",
    "mit 6.", "caltech", "berkeley", "carnegie mellon", "yale", "princeton", "oxford", "cambridge",
)
BOOST = 0.7


def is_free_course(channel: str) -> bool:
    name = (channel or "").lower()
    return any(k in name for k in FREE_EDU)

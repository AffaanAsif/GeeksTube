import type { VideoResult } from "@/lib/types";

const PLATFORM_LABEL = { peertube: "PeerTube", archive: "Internet Archive", youtube: "YouTube" } as const;

export function LevelBadges({ v }: { v: VideoResult }) {
  const lvl = (v.level || "").toLowerCase();
  const other = v.platform && v.platform !== "youtube" ? PLATFORM_LABEL[v.platform] : null;
  if (!v.course && !lvl && !v.free_course && !other) return null;
  return (
    <div className="badges">
      {other && <span className="badge-level platform">{other}</span>}
      {v.course && <span className="badge-level course">Full course</span>}
      {["beginner", "intermediate", "advanced"].includes(lvl) && <span className={`badge-level ${lvl}`}>{lvl}</span>}
      {v.free_course && <span className="verdict free">Free course channel</span>}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import VideoCard from "@/components/VideoCard";
import { getHistory, type HistoryItem } from "@/lib/store";

export default function HistoryPage() {
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  useEffect(() => setItems(getHistory()), []);

  if (items && items.length === 0) {
    return (
      <div className="empty">
        <h2>Nothing watched yet</h2>
        <p>Segments you play show up here, saved only in this browser.</p>
      </div>
    );
  }
  return (
    <>
      <div className="section-head"><h2>Watch history</h2><span>Stored in this browser only</span></div>
      <div className="grid">
        {(items ?? []).map((h) => (
          <VideoCard key={h.video.video_id} v={h.video} q={h.query} />
        ))}
      </div>
    </>
  );
}

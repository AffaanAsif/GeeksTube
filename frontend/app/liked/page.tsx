"use client";

import { useEffect, useState } from "react";
import VideoCard from "@/components/VideoCard";
import { getLiked } from "@/lib/store";
import type { VideoResult } from "@/lib/types";

export default function LikedPage() {
  const [items, setItems] = useState<VideoResult[] | null>(null);
  useEffect(() => setItems(getLiked()), []);
  if (items && items.length === 0) {
    return <div className="empty"><h2>No liked videos</h2><p>Use Like on a watch page. Stored in this browser only.</p></div>;
  }
  return (
    <>
      <div className="section-head"><h2>Liked videos</h2><span>Stored in this browser only</span></div>
      <div className="grid">{(items ?? []).map((v) => <VideoCard key={v.video_id} v={v} q="" />)}</div>
    </>
  );
}

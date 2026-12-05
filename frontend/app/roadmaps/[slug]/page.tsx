"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { RoadmapView } from "@/components/RoadmapView";
import { getRoadmap } from "@/lib/api";
import type { Roadmap } from "@/lib/types";

export default function RoadmapPage() {
  const { slug } = useParams<{ slug: string }>();
  const [road, setRoad] = useState<Roadmap | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getRoadmap(slug).then(setRoad).catch((e: Error) => setError(e.message));
  }, [slug]);

  if (error) return <div className="empty"><h2>Roadmap not found</h2><p><Link href="/roadmaps">All roadmaps</Link></p></div>;
  if (!road) return <p className="sub">Loading…</p>;
  return <RoadmapView road={road} storageKey={slug} />;
}

import { ImageResponse } from "next/og";
import { apiServer } from "@/lib/server";
import type { Roadmap } from "@/lib/types";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "GeeksTube developer roadmap";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const r = await apiServer<Roadmap>(`/api/roadmaps/${encodeURIComponent(slug)}`, 3600, 6000);
  const title = r?.title ?? "Developer roadmap";
  const steps = r?.steps?.length ?? 0;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#0f0f0f", color: "#f1f1f1" }}>
        <div style={{ display: "flex", fontSize: 36, color: "#a78bfa" }}>{">_ GeeksTube roadmap"}</div>
        <div style={{ display: "flex", fontSize: title.length > 40 ? 64 : 80, fontWeight: 700, lineHeight: 1.1 }}>{title.slice(0, 80)}</div>
        <div style={{ display: "flex", fontSize: 30, color: "#aaaaaa" }}>{steps ? `${steps} steps, free videos and a final project` : "Free videos and a final project"}</div>
      </div>
    ),
    size,
  );
}

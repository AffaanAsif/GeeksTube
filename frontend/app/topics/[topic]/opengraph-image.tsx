import { ImageResponse } from "next/og";
import { topicBySlug } from "@/lib/topics";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "GeeksTube free course guide";

export default async function Image({ params }: { params: Promise<{ topic: string }> }) {
  const t = topicBySlug((await params).topic);
  const name = t?.name ?? "Learn";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#0f0f0f", color: "#f1f1f1" }}>
        <div style={{ display: "flex", fontSize: 36, color: "#a78bfa" }}>{">_ GeeksTube"}</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 30, color: "#aaaaaa" }}>Free courses and videos</div>
          <div style={{ display: "flex", fontSize: 84, fontWeight: 700, lineHeight: 1.05, marginTop: 12 }}>{`Learn ${name}`}</div>
        </div>
        <div style={{ display: "flex", fontSize: 30, color: "#aaaaaa" }}>geekstube.tech/topics</div>
      </div>
    ),
    size,
  );
}

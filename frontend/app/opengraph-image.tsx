import { ImageResponse } from "next/og";

export const alt = "GeeksTube: free programming courses, videos and roadmaps";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#0b0b12", color: "#fff" }}>
        <div style={{ fontSize: 40, color: "#a78bfa", display: "flex" }}>{">_ GeeksTube"}</div>
        <div style={{ fontSize: 76, fontWeight: 700, marginTop: 24, lineHeight: 1.1, display: "flex" }}>Learn tech without the noise</div>
        <div style={{ fontSize: 34, color: "#9ca3af", marginTop: 28, display: "flex" }}>Free programming videos, courses and roadmaps, picked by developers.</div>
      </div>
    ),
    size,
  );
}

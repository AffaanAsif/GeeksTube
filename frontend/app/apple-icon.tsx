import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#111" }}>
        <svg width="120" height="120" viewBox="0 0 512 512" fill="none" stroke="#fff" strokeWidth="48" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="144,144 288,256 144,368" />
          <line x1="320" y1="384" x2="416" y2="384" />
        </svg>
      </div>
    ),
    size,
  );
}

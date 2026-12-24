import { ImageResponse } from "next/og";
import { CONCEPTS } from "@/lib/labconcepts";
import { LAB_INDEX, START } from "@/lib/labdata";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "A step-by-step code lesson on GeeksTube";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const row = LAB_INDEX.find((r) => r[1] === slug);
  const title = row ? CONCEPTS[row[0] - 1].title : START.find((s) => s[0] === slug)?.[1] ?? "Visual Lab";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#0f0f0f", color: "#f1f1f1" }}>
        <div style={{ display: "flex", fontSize: 34, color: "#aaaaaa" }}>{">_ GeeksTube Visual Lab"}</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: title.length > 30 ? 68 : 92, fontWeight: 700, lineHeight: 1.05, letterSpacing: -3 }}>{title}</div>
          {row ? <div style={{ display: "flex", fontSize: 32, color: "#aaaaaa", marginTop: 24, lineHeight: 1.35 }}>{row[2].slice(0, 130)}</div> : null}
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 30 }}>
          <div style={{ display: "flex" }}>{row ? `Watch it run in ${row[3]} steps` : "Watch it run, line by line"}</div>
          <div style={{ display: "flex", background: "#f1f1f1", color: "#0f0f0f", borderRadius: 999, padding: "14px 36px", fontWeight: 700 }}>Execute</div>
        </div>
      </div>
    ),
    size,
  );
}

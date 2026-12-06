export default function Loading() {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: 20, padding: 24 }}>
      {Array.from({ length: 12 }).map((_, i) => (
        <div key={i} style={{ aspectRatio: "16/9", borderRadius: 12, background: "#1f1f22" }} />
      ))}
    </div>
  );
}

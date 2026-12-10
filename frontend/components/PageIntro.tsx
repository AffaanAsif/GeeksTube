import Link from "next/link";

// Shown in the first HTML of pages whose lists load in the browser. Visitors see it for a moment while the
// list loads; search engines and AI crawlers read it as the page's heading and summary.
export default function PageIntro({ title, text, links }: { title: string; text: string; links?: [string, string][] }) {
  return (
    <div className="section-head" style={{ flexDirection: "column", alignItems: "flex-start", gap: 8 }}>
      <h1>{title}</h1>
      <p className="sub">{text}</p>
      {links && (
        <p className="sub small">
          {links.map(([label, href], i) => (
            <span key={href}>{i > 0 && " · "}<Link href={href}>{label}</Link></span>
          ))}
        </p>
      )}
    </div>
  );
}

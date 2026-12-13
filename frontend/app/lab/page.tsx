import type { Metadata } from "next";
import LabHome from "@/components/lab/LabHome";
import "../lab.css";

// Flip to true to open the Visual Lab to everyone.
const LIVE = false;

const DESC = "Step through code one line at a time and watch the picture change: linked lists, sorting, gradient descent and unit tests, in Python, C++, Rust and JavaScript.";

export const metadata: Metadata = LIVE
  ? { title: "Visual Lab: watch code run", description: DESC, alternates: { canonical: "/lab" } }
  : { title: "Visual Lab: coming soon", robots: { index: false, follow: false } };

export default function LabPage() {
  if (LIVE) return <div className="lab"><LabHome /></div>;
  return (
    <div className="lab-soon">
      <style>{`
        .lab-soon { min-height: calc(100vh - 200px); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; text-align: center; padding: 24px; }
        .lab-soon svg { width: 72px; height: 72px; color: var(--accent); animation: labsoon 2.4s ease-in-out infinite; }
        .lab-soon h1 { margin: 0; font-size: 40px; letter-spacing: -0.02em; }
        .lab-soon p { margin: 0; max-width: 420px; line-height: 1.6; color: var(--text-2); font-size: 15px; }
        .lab-soon .tag { padding: 6px 14px; border-radius: 999px; background: var(--bg-chip); font-size: 13px; color: var(--accent); }
        @keyframes labsoon { 0%, 100% { transform: translateY(0); opacity: 0.85; } 50% { transform: translateY(-8px); opacity: 1; } }
        @media (prefers-reduced-motion: reduce) { .lab-soon svg { animation: none; } }
      `}</style>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3M8 14h8" /></svg>
      <span className="tag">Visual Lab</span>
      <h1>Coming soon</h1>
      <p>Code you can watch run, line by line, in Python, C++, Rust and JavaScript. We are still building it.</p>
    </div>
  );
}

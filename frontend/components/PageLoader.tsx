"use client";

// Small black-and-white loading animation, one per kind of page. Server-safe (no hooks).
export type LoaderKind = "roadmaps" | "courses" | "shorts" | "solve" | "lab" | "progress" | "repos" | "categories" | "liked" | "history" | "playlists" | "watch" | "settings" | "terminal" | "default";

const LABEL: Record<LoaderKind, string> = {
  roadmaps: "Drawing the route", courses: "Opening the library", shorts: "Loading shorts", solve: "Setting the problem",
  lab: "Warming up the lab", progress: "Counting your progress", repos: "Fetching repos", categories: "Sorting topics",
  liked: "Finding what you liked", history: "Rewinding", playlists: "Lining them up", watch: "Getting ready",
  settings: "Loading settings", terminal: "Starting the terminal", default: "Loading",
};

function Art({ kind }: { kind: LoaderKind }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (kind) {
    case "roadmaps":
      return (<svg viewBox="0 0 120 80" {...common}><path className="pl-draw" pathLength={1} d="M10 62 C40 62 30 18 60 18 S 80 62 110 22" /><circle className="pl-pop p1" cx="10" cy="62" r="5" fill="currentColor" /><circle className="pl-pop p2" cx="60" cy="18" r="5" fill="currentColor" /><circle className="pl-pop p3" cx="110" cy="22" r="5" fill="currentColor" /></svg>);
    case "courses":
      return (<svg viewBox="0 0 120 80" {...common}><path d="M60 14 C45 8 22 8 10 14 V64 C22 58 45 58 60 64 C75 58 98 58 110 64 V14 C98 8 75 8 60 14 Z" /><path d="M60 14 V64" /><path className="pl-page" d="M60 14 C72 10 92 10 104 16 V60 C92 54 72 54 60 60" style={{ transformOrigin: "60px 40px" }} /></svg>);
    case "shorts":
      return (<svg viewBox="0 0 120 80" {...common}><rect x="42" y="6" width="36" height="68" rx="8" /><g className="pl-scroll"><rect x="48" y="14" width="24" height="16" rx="3" /><rect x="48" y="36" width="24" height="16" rx="3" /><rect x="48" y="58" width="24" height="16" rx="3" /></g></svg>);
    case "solve":
      return (<svg viewBox="0 0 120 80" {...common}><path className="pl-br l" d="M44 14 C30 14 36 40 22 40 C36 40 30 66 44 66" /><path className="pl-br r" d="M76 14 C90 14 84 40 98 40 C84 40 90 66 76 66" /><circle className="pl-dot d1" cx="52" cy="40" r="3" fill="currentColor" /><circle className="pl-dot d2" cx="60" cy="40" r="3" fill="currentColor" /><circle className="pl-dot d3" cx="68" cy="40" r="3" fill="currentColor" /></svg>);
    case "lab":
      return (<svg viewBox="0 0 120 80" {...common}>{[0, 1, 2, 3, 4].map((i) => (<rect key={i} className={"pl-bar b" + i} x={16 + i * 20} y={20} width={12} height={50} rx={3} fill="currentColor" stroke="none" style={{ transformOrigin: `${22 + i * 20}px 70px` }} />))}</svg>);
    case "progress":
      return (<svg viewBox="0 0 120 80" {...common}><path d="M12 70 H108" />{[0, 1, 2, 3].map((i) => (<rect key={i} className={"pl-grow g" + i} x={20 + i * 22} y={20} width={14} height={50} rx={3} fill="currentColor" stroke="none" style={{ transformOrigin: `${27 + i * 22}px 70px` }} />))}</svg>);
    case "repos":
      return (<svg viewBox="0 0 120 80" {...common}><path className="pl-draw" pathLength={1} d="M30 12 V68 M30 40 C30 22 60 40 80 20" /><circle className="pl-pop p1" cx="30" cy="12" r="6" fill="currentColor" /><circle className="pl-pop p2" cx="30" cy="68" r="6" fill="currentColor" /><circle className="pl-pop p3" cx="82" cy="20" r="6" fill="currentColor" /></svg>);
    case "categories":
      return (<svg viewBox="0 0 120 80" {...common}>{[0, 1, 2, 3].map((i) => (<rect key={i} className={"pl-tile t" + i} x={34 + (i % 2) * 28} y={10 + Math.floor(i / 2) * 28} width={22} height={22} rx={5} fill="currentColor" stroke="none" />))}</svg>);
    case "liked":
      return (<svg viewBox="0 0 120 80" {...common}><path className="pl-beat" style={{ transformOrigin: "60px 42px" }} d="M60 68 C20 44 28 12 48 14 C56 15 60 22 60 22 C60 22 64 15 72 14 C92 12 100 44 60 68 Z" /></svg>);
    case "history":
      return (<svg viewBox="0 0 120 80" {...common}><circle cx="60" cy="40" r="28" /><path className="pl-hand" style={{ transformOrigin: "60px 40px" }} d="M60 40 V22" /><path className="pl-hand slow" style={{ transformOrigin: "60px 40px" }} d="M60 40 L72 46" /></svg>);
    case "playlists":
      return (<svg viewBox="0 0 120 80" {...common}>{[0, 1, 2, 3].map((i) => (<path key={i} className={"pl-line n" + i} d={`M20 ${16 + i * 16} H${i === 3 ? 60 : 100}`} />))}<path className="pl-play" d="M82 52 L100 62 L82 72 Z" fill="currentColor" /></svg>);
    case "watch":
      return (<svg viewBox="0 0 120 80" {...common}><circle className="pl-ring" cx="60" cy="40" r="30" pathLength={1} /><path d="M52 28 L74 40 L52 52 Z" fill="currentColor" /></svg>);
    case "settings":
      return (<svg viewBox="0 0 120 80" {...common}>{[0, 1, 2].map((i) => (<g key={i}><path d={`M16 ${18 + i * 22} H104`} /><circle className={"pl-knob k" + i} cx={30} cy={18 + i * 22} r={7} fill="currentColor" /></g>))}</svg>);
    case "terminal":
      return (<svg viewBox="0 0 120 80" {...common}><rect x="12" y="10" width="96" height="60" rx="8" /><path d="M26 32 L38 42 L26 52" /><path className="pl-cursor" d="M48 52 H66" /></svg>);
    default:
      return (<svg viewBox="0 0 120 80" {...common}><polyline className="pl-draw" pathLength={1} points="40,20 62,40 40,60" /><line className="pl-cursor" x1="70" y1="60" x2="92" y2="60" /></svg>);
  }
}

export default function PageLoader({ kind = "default" }: { kind?: LoaderKind }) {
  return (
    <div className="pl" role="status" aria-live="polite">
      <div className={"pl-art pl-" + kind}><Art kind={kind} /></div>
      <p>{LABEL[kind]}</p>
    </div>
  );
}

type P = { className?: string };
const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export const HomeIcon = ({ className }: P) => (
  <svg {...base} className={className}><path d="M3 11l9-8 9 8" /><path d="M5 10v10h5v-6h4v6h5V10" /></svg>
);
export const FlameIcon = ({ className }: P) => (
  <svg {...base} className={className}><path d="M12 3c1 3-2 4-2 7a3 3 0 006 0c0-1-.5-2-1-3 3 1 5 4 5 7a8 8 0 01-16 0c0-4 3-6 5-9 1 1 2 1 3-2z" /></svg>
);
export const HistoryIcon = ({ className }: P) => (
  <svg {...base} className={className}><path d="M3 12a9 9 0 109-9 9 9 0 00-7 3.5" /><path d="M3 4v4h4" /><path d="M12 8v5l3 2" /></svg>
);
export const BookmarkIcon = ({ className }: P) => (
  <svg {...base} className={className}><path d="M6 4h12v17l-6-4-6 4z" /></svg>
);
export const SearchIcon = ({ className }: P) => (
  <svg {...base} className={className}><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
);
export const MenuIcon = ({ className }: P) => (
  <svg {...base} className={className}><path d="M4 6h16M4 12h16M4 18h16" /></svg>
);
export const CheckIcon = ({ className }: P) => (
  <svg {...base} className={className}><path d="M5 12l5 5 9-10" /></svg>
);
export const ReplayIcon = ({ className }: P) => (
  <svg {...base} className={className}><path d="M4 12a8 8 0 108-8" /><path d="M4 4v5h5" /></svg>
);
export const InfoIcon = ({ className }: P) => (
  <svg {...base} className={className}><circle cx="12" cy="12" r="9" /><path d="M12 11v6" /><path d="M12 7.5v.01" /></svg>
);
export const HeartIcon = ({ className }: P) => (
  <svg {...base} className={className}><path d="M12 20s-8-5-8-11a4.5 4.5 0 018-2.5A4.5 4.5 0 0120 9c0 6-8 11-8 11z" /></svg>
);
export const ClockIcon = ({ className }: P) => (
  <svg {...base} className={className}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
);
export const GridIcon = ({ className }: P) => (
  <svg {...base} className={className}><rect x="4" y="4" width="7" height="7" rx="1" /><rect x="13" y="4" width="7" height="7" rx="1" /><rect x="4" y="13" width="7" height="7" rx="1" /><rect x="13" y="13" width="7" height="7" rx="1" /></svg>
);
export const ListIcon = ({ className }: P) => (
  <svg {...base} className={className}><path d="M4 6h12M4 12h12M4 18h8" /><path d="M18 14l4 3-4 3z" /></svg>
);
export const GearIcon = ({ className }: P) => (
  <svg {...base} className={className}><circle cx="12" cy="12" r="3" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" /></svg>
);
export const HourglassIcon = ({ className }: P) => (
  <svg {...base} className={className}><path d="M6 3h12M6 21h12" /><path d="M7 3c0 5 5 6 5 9s-5 4-5 9" /><path d="M17 3c0 5-5 6-5 9s5 4 5 9" /></svg>
);

export function TargetIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M9 6.8v10.4a.8.8 0 0 0 1.2.7l8.4-5.2a.8.8 0 0 0 0-1.4l-8.4-5.2A.8.8 0 0 0 9 6.8z" />
    </svg>
  );
}
export const RouteIcon = ({ className }: P) => (
  <svg {...base} className={className}><circle cx="6" cy="18" r="2.5" /><circle cx="18" cy="6" r="2.5" /><path d="M8.5 18H15a3 3 0 000-6H9a3 3 0 010-6h6.5" /></svg>
);
export const FlameBigIcon = ({ className }: P) => (
  <svg {...base} className={className}><path d="M12 3c1 3-3 5-3 9a4 4 0 008 0c0-2-1-3-1-5 2 1 4 3 4 6a8 8 0 01-16 0c0-5 5-6 8-10z" /></svg>
);
export const QuizIcon = ({ className }: P) => (
  <svg {...base} className={className}><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 015 .5c0 1.6-2.5 2-2.5 3.5M12 17h.01" /></svg>
);
export const CapIcon = ({ className }: P) => (
  <svg {...base} className={className}><path d="M2 9l10-5 10 5-10 5z" /><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5" /></svg>
);
export const BoltIcon = ({ className }: P) => (
  <svg {...base} className={className}><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>
);
export const WrenchIcon = ({ className }: P) => (
  <svg {...base} className={className}><path d="M14.5 6.5a4 4 0 005 5L21 13l-8 8-4-4 8-8z" /><path d="M3 21l6-6" /></svg>
);
export const TerminalIcon = ({ className }: P) => (
  <svg {...base} className={className}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 9l3 3-3 3" /><path d="M13 15h4" /></svg>
);
export const NotesIcon = ({ className }: P) => (
  <svg {...base} className={className}><path d="M6 3h9l4 4v14H6z" /><path d="M15 3v4h4" /><path d="M9 12h7M9 16h5" /></svg>
);

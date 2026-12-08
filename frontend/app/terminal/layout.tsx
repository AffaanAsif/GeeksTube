import type { Metadata } from "next";

export const metadata: Metadata = { title: "Practice terminal | GeeksTube", robots: { index: false } };

export default function TerminalLayout({ children }: { children: React.ReactNode }) {
  return children;
}

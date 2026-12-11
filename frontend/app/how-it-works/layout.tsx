import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "How GeeksTube works",
  description: "How GeeksTube finds videos for a problem you describe: it reads public threads, matches transcripts and shows the evidence behind each result.",
  alternates: { canonical: "/how-it-works" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

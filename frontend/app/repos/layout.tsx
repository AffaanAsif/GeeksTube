import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Best GitHub repos for learning tech",
  description: "Hand-picked GitHub repositories for learning to code: books, courses, project ideas, cheat sheets and copy-paste templates, with licenses shown.",
  alternates: { canonical: "/repos" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

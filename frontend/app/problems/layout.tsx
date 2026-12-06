import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Solve a coding problem",
  description: "Describe the problem you are stuck on and get videos and answers from the community that solve it.",
  alternates: { canonical: "/problems" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

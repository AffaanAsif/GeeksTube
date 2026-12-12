import type { Metadata } from "next";
import { Suspense } from "react";
import PageIntro from "@/components/PageIntro";

export const metadata: Metadata = {
  title: "Fix a coding error with a video",
  description: "Paste a coding error or describe the bug you are stuck on, and get videos and community answers that fix it. Free, for any language.",
  alternates: { canonical: "/problems" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<PageIntro title="Solve a coding problem" text="Describe the problem you are stuck on and get videos and community answers that solve it." links={[["Free courses", "/courses"], ["Roadmaps", "/roadmaps"]]} />}>
      {children}
    </Suspense>
  );
}

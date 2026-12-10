import type { Metadata } from "next";
import { Suspense } from "react";
import PageIntro from "@/components/PageIntro";

export const metadata: Metadata = {
  title: "Solve a coding problem",
  description: "Describe the problem you are stuck on and get videos and answers from the community that solve it.",
  alternates: { canonical: "/problems" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<PageIntro title="Solve a coding problem" text="Describe the problem you are stuck on and get videos and community answers that solve it." links={[["Free courses", "/courses"], ["Roadmaps", "/roadmaps"]]} />}>
      {children}
    </Suspense>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import PageIntro from "@/components/PageIntro";

export const metadata: Metadata = {
  title: "Browse programming topics",
  description: "Explore videos by topic: AI, Python, web development, security, Linux, hardware, games and more.",
  alternates: { canonical: "/categories" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<PageIntro title="Programming topics" text="Explore free videos and courses by topic: AI, Python, web development, security, Linux, hardware, games and more." links={[["Learn guides", "/learn"], ["Free courses", "/courses"], ["Roadmaps", "/roadmaps"]]} />}>
      {children}
    </Suspense>
  );
}

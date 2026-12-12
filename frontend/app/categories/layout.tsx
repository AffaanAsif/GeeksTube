import type { Metadata } from "next";
import { Suspense } from "react";
import PageIntro from "@/components/PageIntro";

export const metadata: Metadata = {
  title: "Free programming videos by topic",
  description: "Free programming videos by topic: Python, JavaScript, web development, AI and machine learning, cybersecurity, Linux, C++, Rust and more, recommended by developers.",
  alternates: { canonical: "/categories" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<PageIntro title="Programming topics" text="Explore free videos and courses by topic: AI, Python, web development, security, Linux, hardware, games and more." links={[["All videos", "/browse"], ["Free courses", "/courses"], ["Roadmaps", "/roadmaps"]]} />}>
      {children}
    </Suspense>
  );
}

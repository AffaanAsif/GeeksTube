import type { Metadata } from "next";
import { Suspense } from "react";
import PageIntro from "@/components/PageIntro";

export const metadata: Metadata = {
  title: "Free full programming courses, beginner first",
  description: "Browse free full-length programming courses and lectures from known channels, grouped by provider and topic, with beginner courses listed first.",
  alternates: { canonical: "/courses" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<PageIntro title="Free programming courses" text="Full free courses from trusted channels, grouped by provider and topic and ordered beginner-first, so you can follow one from start to finish." links={[["Roadmaps", "/roadmaps"], ["Learn by topic", "/learn"], ["All videos", "/browse"]]} />}>
      {children}
    </Suspense>
  );
}

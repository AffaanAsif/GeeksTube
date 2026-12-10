import type { Metadata } from "next";
import { Suspense } from "react";
import PageIntro from "@/components/PageIntro";

export const metadata: Metadata = {
  title: "Free programming courses",
  description: "Full free programming courses from trusted channels, grouped by provider and topic, with beginner-first ordering.",
  alternates: { canonical: "/courses" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<PageIntro title="Free programming courses" text="Full free courses from trusted channels, grouped by provider and topic and ordered beginner-first, so you can follow one from start to finish." links={[["Roadmaps", "/roadmaps"], ["Learn by topic", "/learn"], ["All videos", "/browse"]]} />}>
      {children}
    </Suspense>
  );
}

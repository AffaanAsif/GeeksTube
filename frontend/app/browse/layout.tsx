import type { Metadata } from "next";
import { Suspense } from "react";
import PageIntro from "@/components/PageIntro";

export const metadata: Metadata = {
  title: "Browse all videos",
  description: "Browse and filter the full GeeksTube library of programming videos by topic, length and level.",
  alternates: { canonical: "/browse" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<PageIntro title="Browse all videos" text="Browse and filter the GeeksTube library of programming videos by topic, length and level." links={[["Free courses", "/courses"], ["Topics", "/categories"], ["Roadmaps", "/roadmaps"]]} />}>
      {children}
    </Suspense>
  );
}

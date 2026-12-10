import type { Metadata } from "next";
import { Suspense } from "react";
import PageIntro from "@/components/PageIntro";

export const metadata: Metadata = {
  title: "Programming quizzes",
  description: "Test what you learned with short quizzes on programming topics, at beginner to advanced level.",
  alternates: { canonical: "/quiz" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<PageIntro title="Programming quizzes" text="Test what you learned with short quizzes on programming topics, from beginner to advanced." links={[["Roadmaps", "/roadmaps"], ["Learn by topic", "/learn"]]} />}>
      {children}
    </Suspense>
  );
}

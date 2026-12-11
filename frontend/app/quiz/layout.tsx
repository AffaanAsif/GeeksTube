import type { Metadata } from "next";
import { Suspense } from "react";
import PageIntro from "@/components/PageIntro";

export const metadata: Metadata = {
  title: "Free programming quizzes on any topic",
  description: "Type any programming topic and get a short quiz at beginner, intermediate or advanced level. Questions are written by AI and wrong answers come explained.",
  alternates: { canonical: "/quiz" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<PageIntro title="Programming quizzes" text="Test what you learned with short quizzes on programming topics, from beginner to advanced." links={[["Roadmaps", "/roadmaps"], ["Learn by topic", "/learn"]]} />}>
      {children}
    </Suspense>
  );
}

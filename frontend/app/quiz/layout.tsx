import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Programming quizzes",
  description: "Test what you learned with short quizzes on programming topics, at beginner to advanced level.",
  alternates: { canonical: "/quiz" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

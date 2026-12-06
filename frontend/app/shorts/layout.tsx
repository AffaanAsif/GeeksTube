import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tech shorts",
  description: "Quick, useful tech and coding shorts picked for what they teach.",
  alternates: { canonical: "/shorts" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

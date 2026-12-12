import type { Metadata } from "next";
import { Suspense } from "react";
import PageIntro from "@/components/PageIntro";

export const metadata: Metadata = {
  title: "Short coding tutorials and tech shorts",
  description: "Short coding tutorials and tech shorts under a minute or two: quick programming tips, tools and explanations, picked for what they teach.",
  alternates: { canonical: "/shorts" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<PageIntro title="Tech shorts" text="Quick, useful tech and coding shorts picked for what they teach." links={[["Free courses", "/courses"], ["All videos", "/browse"]]} />}>
      {children}
    </Suspense>
  );
}

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "How GeeksTube works",
  description: "How GeeksTube picks free programming videos: views, likes, community recommendations and course quality.",
  alternates: { canonical: "/how-it-works" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

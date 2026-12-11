import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Account",
  description: "Sign in to keep your GeeksTube progress, notes and playlists across devices.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/account" },
};

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return children;
}

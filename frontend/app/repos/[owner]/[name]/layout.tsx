import type { Metadata } from "next";

type Props = { params: Promise<{ owner: string; name: string }>; children: React.ReactNode };

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const { owner, name } = await params;
  const path = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
  return {
    title: `${owner}/${name}: GitHub repo for learning`,
    description: `${owner}/${name} is a GitHub repository picked by GeeksTube for learning to code, with its license, stars and why it is worth your time.`,
    alternates: { canonical: path },
    robots: { index: false, follow: true },
  };
}

export default function Layout({ children }: Pick<Props, "children">) {
  return children;
}
